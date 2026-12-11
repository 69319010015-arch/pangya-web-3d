import * as THREE from 'three';
import './style.css';
import { Course, LieType } from './course/Course';
import { BallPhysics, WindState } from './golf/BallPhysics';
import { CLUBS, ClubSpec } from './golf/Clubs';
import { HudController } from './ui/HudController';
import { Golfer } from './character/Golfer';

const app = document.getElementById('app')!;

// Scene & Sky (Warm pastel anime sky)
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9be2ff);
scene.fog = new THREE.Fog(0xffe5ec, 170, 380);

// Camera
const camera = new THREE.PerspectiveCamera(
  52,
  window.innerWidth / window.innerHeight,
  0.1,
  700
);

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

// Lighting (Bright Anime Sun)
const hemiLight = new THREE.HemisphereLight(0xe6f8ff, 0x3b7a57, 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff5e0, 1.45);
sunLight.position.set(60, 110, 40);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 360;
const d = 140;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
scene.add(sunLight);

// Course, Ball & Golfer
const course = new Course();
scene.add(course.group);

const ball = new BallPhysics(scene);
ball.reset(course.teePosition);

const golfer = new Golfer();
scene.add(golfer.group);
scene.add(golfer.caddyGroup);

// Aiming beam
const aimGeo = new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(0, 0, 0),
  new THREE.Vector3(0, 0, -40),
]);
const aimLine = new THREE.Line(
  aimGeo,
  new THREE.LineBasicMaterial({ color: 0xbeff50, transparent: true, opacity: 0.85 })
);
scene.add(aimLine);

// Game State
let stroke = 1;
let aimAngleRad = 0;
let currentClub: ClubSpec = CLUBS[0];
let lastSafePos = course.teePosition.clone();
const wind: WindState = {
  speed: 3.2,
  angleRad: Math.PI * 0.25,
};

function randomizeWind(): void {
  wind.speed = Math.round((Math.random() * 7 + 1) * 10) / 10;
  wind.angleRad = Math.random() * Math.PI * 2;
}

function positionGolferToBall(): void {
  const bPos = ball.mesh.position;
  const sideOffset = 0.85;
  golfer.group.position.set(
    bPos.x - Math.cos(aimAngleRad) * sideOffset,
    course.getHeightAt(bPos.x, bPos.z),
    bPos.z - Math.sin(aimAngleRad) * sideOffset
  );
  golfer.group.rotation.y = -aimAngleRad + Math.PI / 2;

  // Position Papel caddy to the right of the ball
  const caddyRight = 2.1;
  const cx = bPos.x + Math.cos(aimAngleRad) * caddyRight;
  const cz = bPos.z + Math.sin(aimAngleRad) * caddyRight - 1.2;
  golfer.caddyGroup.position.set(cx, course.getHeightAt(cx, cz), cz);
  golfer.caddyGroup.rotation.y = -aimAngleRad - 0.35;
}

function autoSelectClub(distToPin: number, lie: LieType): ClubSpec {
  if (lie === 'green') return CLUBS[4]; // PT
  if (distToPin <= 105) return CLUBS[3]; // PW
  if (distToPin <= 165) return CLUBS[2]; // 5I
  if (distToPin <= 205) return CLUBS[1]; // 3W
  return CLUBS[0]; // 1W
}

function aimTowardHole(): void {
  const dx = course.holePosition.x - ball.mesh.position.x;
  const dz = course.holePosition.z - ball.mesh.position.z;
  // Forward direction in BallPhysics is (sin(yaw), -cos(yaw))
  aimAngleRad = Math.atan2(dx, -dz);
}

// HUD
const hudContainer = document.createElement('div');
app.appendChild(hudContainer);
const hud = new HudController(hudContainer);

function refreshAutoClub(): void {
  const bPos = ball.mesh.position;
  const distToPin = Math.hypot(
    bPos.x - course.holePosition.x,
    bPos.z - course.holePosition.z
  );
  const lie = course.getLieAt(bPos.x, bPos.z);
  currentClub = autoSelectClub(distToPin, lie);
  hud.setAutoClub(currentClub);
}

aimTowardHole();
positionGolferToBall();
refreshAutoClub();

function resetGame(): void {
  stroke = 1;
  ball.reset(course.teePosition);
  randomizeWind();
  aimTowardHole();
  hud.hideResults();
  hud.resetSkills();
  hud.setLocked(false);
  hud.setCaddyVisible(true, wind.speed);
  aimLine.visible = true;
  golfer.setAnimState('idle');
  positionGolferToBall();
  refreshAutoClub();
}

hud.onRestart = resetGame;
hud.onCharacterSelect = (id) => {
  golfer.setCharacterTheme(id);
};

hud.onSwingStart = () => {
  golfer.setAnimState('backswing');
};

hud.onSwingComplete = ({ powerRatio, accuracyOffset, isPangya, skillBoost }) => {
  lastSafePos.copy(ball.mesh.position);
  const lie = course.getLieAt(ball.mesh.position.x, ball.mesh.position.z);
  aimLine.visible = false;
  hud.setCaddyVisible(false);

  golfer.setAnimState('downswing');
  window.setTimeout(() => {
    ball.launch(
      aimAngleRad,
      currentClub,
      powerRatio,
      accuracyOffset,
      isPangya,
      lie,
      hud.spinY,
      hud.curveX,
      skillBoost
    );
    golfer.setAnimState('followthrough');
  }, 110);
};

// Input
const keys = new Set<string>();
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space') {
    e.preventDefault();
    if (e.repeat) return;
    if (!ball.isMoving && !ball.inHole) {
      hud.startCharge();
    }
  } else if (e.code === 'KeyR') {
    resetGame();
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'Space') {
    e.preventDefault();
    if (hud.phase === 'charging') {
      hud.releaseSwing();
    }
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Main Loop
const clock = new THREE.Clock();

function animate(): void {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  if (hud.isPaused) {
    renderer.render(scene, camera);
    return;
  }

  // Aiming (A/Left = aim left, D/Right = aim right; Three.js Y-rotation is opposite yaw)
  if (!ball.isMoving && !ball.inHole && hud.phase === 'idle') {
    if (keys.has('KeyA') || keys.has('ArrowLeft')) aimAngleRad -= 1.2 * dt;
    if (keys.has('KeyD') || keys.has('ArrowRight')) aimAngleRad += 1.2 * dt;

    aimLine.position.copy(ball.mesh.position);
    aimLine.position.y += 0.1;
    aimLine.rotation.y = -aimAngleRad;
    positionGolferToBall();
  }

  // Course & Golfer animation
  course.update(dt);
  golfer.update(dt, hud.getPowerProgress());

  // Ball Physics
  const status = ball.update(dt, course, wind);
  if (status === 'stopped') {
    stroke++;
    aimTowardHole();
    hud.setLocked(false);
    hud.setCaddyVisible(true, wind.speed);
    aimLine.visible = true;
    golfer.setAnimState('idle');
    positionGolferToBall();
    refreshAutoClub();
  } else if (status === 'ob') {
    stroke += 2;
    hud.showBanner('OUT OF BOUNDS! (+1)', 1800);
    ball.reset(lastSafePos);
    aimTowardHole();
    hud.setLocked(false);
    hud.setCaddyVisible(true, wind.speed);
    aimLine.visible = true;
    golfer.setAnimState('idle');
    positionGolferToBall();
    refreshAutoClub();
  } else if (status === 'hole') {
    const diff = stroke - course.par;
    const label =
      stroke === 1
        ? 'HOLE IN ONE!'
        : diff <= -2
          ? 'EAGLE!'
          : diff === -1
            ? 'BIRDIE!'
            : diff === 0
              ? 'PAR!'
              : diff === 1
                ? 'BOGEY'
                : `FINISHED (+${diff})`;
    hud.showBanner(label, 1400);
    window.setTimeout(() => {
      hud.showResults(label, stroke, course.par);
    }, 900);
  }

  // Update HUD
  hud.update(dt);
  const distToPin = Math.hypot(
    ball.mesh.position.x - course.holePosition.x,
    ball.mesh.position.z - course.holePosition.z
  );
  const lie = course.getLieAt(ball.mesh.position.x, ball.mesh.position.z);
  hud.updateInfo(stroke, distToPin, lie, wind);

  // Camera Follow
  const camDist = ball.isMoving ? 14 : 6.2;
  const camHeight = ball.isMoving ? 5.8 : 2.6;
  const sideAngle = ball.isMoving ? 0 : -0.32;
  const camYaw = aimAngleRad + sideAngle;

  const targetCamPos = new THREE.Vector3(
    ball.mesh.position.x - Math.sin(camYaw) * camDist,
    ball.mesh.position.y + camHeight,
    ball.mesh.position.z + Math.cos(camYaw) * camDist
  );
  camera.position.lerp(targetCamPos, 1 - Math.exp(-6 * dt));
  camera.lookAt(
    ball.mesh.position.x + Math.sin(aimAngleRad) * 14,
    ball.mesh.position.y + 1.1,
    ball.mesh.position.z - Math.cos(aimAngleRad) * 14
  );

  renderer.render(scene, camera);
}

animate();