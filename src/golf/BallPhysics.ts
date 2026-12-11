import * as THREE from 'three';
import { Course, LieType } from '../course/Course';
import { ClubSpec } from './Clubs';

export interface WindState {
  speed: number; // m/s (0 - 9)
  angleRad: number; // 0 = +Z, PI = -Z
}

export class BallPhysics {
  public readonly mesh: THREE.Mesh;
  public readonly velocity = new THREE.Vector3();
  public isMoving = false;
  public inHole = false;

  private readonly ballRadius = 0.22;
  private readonly gravity = 20.5;
  private readonly maxTrailPoints = 60;
  private readonly trailPositions: Float32Array;
  private trailCount = 0;
  private readonly trailLine: THREE.Line;

  private spinY = 0;
  private curveX = 0;
  private aimYaw = 0;

  constructor(scene: THREE.Scene) {
    const geo = new THREE.SphereGeometry(this.ballRadius, 16, 16);
    const mat = new THREE.MeshToonMaterial({ color: 0xffffff });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true;
    scene.add(this.mesh);

    this.trailPositions = new Float32Array(this.maxTrailPoints * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.trailPositions, 3)
    );
    trailGeo.setDrawRange(0, 0);

    const trailMat = new THREE.LineBasicMaterial({
      color: 0xa3ff4f,
      transparent: true,
      opacity: 0.85,
    });
    this.trailLine = new THREE.Line(trailGeo, trailMat);
    this.trailLine.frustumCulled = false;
    scene.add(this.trailLine);
  }

  public reset(pos: THREE.Vector3): void {
    this.mesh.position.copy(pos);
    this.mesh.position.y += this.ballRadius;
    this.velocity.set(0, 0, 0);
    this.isMoving = false;
    this.inHole = false;
    this.clearTrail();
  }

  public launch(
    aimAngleRad: number,
    club: ClubSpec,
    powerRatio: number,
    accuracyOffset: number,
    isPangya: boolean,
    lie: LieType,
    spinY = 0,
    curveX = 0,
    skillBoost = false
  ): void {
    this.spinY = spinY;
    this.curveX = curveX;
    this.aimYaw = aimAngleRad;

    const trailMat = this.trailLine.material as THREE.LineBasicMaterial;
    trailMat.color.setHex(skillBoost ? 0xff7b00 : 0xa3ff4f);

    const liePenalty =
      lie === 'rough' ? 0.85 : lie === 'bunker' ? 0.65 : 1.0;
    const pangyaBonus = isPangya ? 1.06 : 1.0;
    const skillMult = skillBoost ? 1.2 : 1.0;

    const speed = club.maxSpeed * powerRatio * liePenalty * pangyaBonus * skillMult;
    const pitchRad = THREE.MathUtils.degToRad(club.launchAngleDeg);
    const yaw = aimAngleRad + accuracyOffset * 0.18;

    const horizSpeed = speed * Math.cos(pitchRad);
    const vertSpeed = speed * Math.sin(pitchRad);

    this.velocity.set(
      Math.sin(yaw) * horizSpeed,
      vertSpeed,
      -Math.cos(yaw) * horizSpeed
    );

    this.isMoving = true;
    this.inHole = false;
    this.clearTrail();
  }

  public update(
    dt: number,
    course: Course,
    wind: WindState
  ): 'idle' | 'moving' | 'stopped' | 'hole' | 'ob' {
    if (!this.isMoving) return 'idle';

    const clampedDt = Math.min(dt, 0.05);
    const pos = this.mesh.position;

    const groundY = course.getHeightAt(pos.x, pos.z) + this.ballRadius;
    const isAirborne = pos.y > groundY + 0.08 || this.velocity.y > 0.4;

    if (isAirborne) {
      this.velocity.y -= this.gravity * clampedDt;
      const windX = Math.sin(wind.angleRad) * wind.speed * 0.25;
      const windZ = -Math.cos(wind.angleRad) * wind.speed * 0.25;
      this.velocity.x += windX * clampedDt;
      this.velocity.z += windZ * clampedDt;

      // Magnus Curve
      const rightX = Math.cos(this.aimYaw);
      const rightZ = Math.sin(this.aimYaw);
      this.velocity.x += rightX * this.curveX * 8.0 * clampedDt;
      this.velocity.z += rightZ * this.curveX * 8.0 * clampedDt;

      this.velocity.multiplyScalar(1 - 0.12 * clampedDt);
    }

    pos.addScaledVector(this.velocity, clampedDt);

    // Out-of-bounds / water safety check even while airborne
    if (pos.y < -2.2 || Math.abs(pos.x) > 75 || pos.z > 25 || pos.z < -295) {
      this.velocity.set(0, 0, 0);
      this.isMoving = false;
      return 'ob';
    }

    const newGroundY = course.getHeightAt(pos.x, pos.z) + this.ballRadius;
    const lie = course.getLieAt(pos.x, pos.z);

    // Ground collision & rolling
    if (pos.y <= newGroundY || (!isAirborne && pos.y <= newGroundY + 0.35)) {
      pos.y = newGroundY;

      if (this.velocity.y < -2.2) {
        const bounce = lie === 'bunker' ? 0.12 : lie === 'green' ? 0.32 : 0.38;
        this.velocity.y = -this.velocity.y * bounce;
        this.velocity.x *= 0.72;
        this.velocity.z *= 0.72;
      } else {
        this.velocity.y = 0;
        // Strong, natural rolling friction so the ball stops cleanly in ~1.5 - 3s
        const baseFriction =
          lie === 'bunker'
            ? 18.0
            : lie === 'rough'
              ? 12.0
              : lie === 'green'
                ? 5.0
                : 7.5;
        const friction = Math.max(2.8, baseFriction - this.spinY * 1.5);
        const speed = Math.hypot(this.velocity.x, this.velocity.z);
        const drop = friction * clampedDt;

        if (speed <= drop || speed < 0.45) {
          this.velocity.set(0, 0, 0);
          this.isMoving = false;
          if (lie === 'ob') return 'ob';
          return 'stopped';
        }

        const scale = (speed - drop) / speed;
        this.velocity.x *= scale;
        this.velocity.z *= scale;
      }
    }

    // Check hole-in
    const distToHole = Math.hypot(
      pos.x - course.holePosition.x,
      pos.z - course.holePosition.z
    );
    if (distToHole <= course.holeRadius && pos.y <= newGroundY + 0.6) {
      const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      if (horizSpeed < 14) {
        this.isMoving = false;
        this.inHole = true;
        this.velocity.set(0, 0, 0);
        pos.set(course.holePosition.x, newGroundY - 0.15, course.holePosition.z);
        return 'hole';
      }
    }

    if (lie === 'ob' && pos.y <= newGroundY + 0.15) {
      this.velocity.set(0, 0, 0);
      this.isMoving = false;
      return 'ob';
    }

    this.updateTrail();
    return 'moving';
  }

  private clearTrail(): void {
    this.trailCount = 0;
    this.trailLine.geometry.setDrawRange(0, 0);
  }

  private updateTrail(): void {
    const pos = this.mesh.position;
    if (this.trailCount < this.maxTrailPoints) {
      const idx = this.trailCount * 3;
      this.trailPositions[idx] = pos.x;
      this.trailPositions[idx + 1] = pos.y;
      this.trailPositions[idx + 2] = pos.z;
      this.trailCount++;
    } else {
      this.trailPositions.copyWithin(0, 3);
      const idx = (this.maxTrailPoints - 1) * 3;
      this.trailPositions[idx] = pos.x;
      this.trailPositions[idx + 1] = pos.y;
      this.trailPositions[idx + 2] = pos.z;
    }
    const attr = this.trailLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    attr.needsUpdate = true;
    this.trailLine.geometry.setDrawRange(0, this.trailCount);
  }
}