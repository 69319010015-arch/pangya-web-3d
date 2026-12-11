import * as THREE from 'three';
import { createToonGradient } from '../course/Course';

export type GolferAnimState = 'idle' | 'backswing' | 'downswing' | 'followthrough';
export type CharacterId = 'HANA' | 'NURI' | 'ARIN';

export class Golfer {
  public readonly group = new THREE.Group();
  public readonly caddyGroup = new THREE.Group();
  private readonly torso: THREE.Group;
  private readonly armsPivot: THREE.Group;
  private readonly headGroup: THREE.Group;
  private readonly hairMat: THREE.MeshToonMaterial;
  private readonly dressMat: THREE.MeshToonMaterial;
  private readonly shoeMat: THREE.MeshToonMaterial;
  private animState: GolferAnimState = 'idle';
  private animTime = 0;
  private currentSwingAngle = 0;

  constructor() {
    const gradient = createToonGradient();
    const toon = (color: number) =>
      new THREE.MeshToonMaterial({ color, gradientMap: gradient });

    const skinMat = toon(0xffe0cc);
    this.dressMat = toon(0xffffff);
    this.hairMat = toon(0xc4a1ff);
    const bowMat = toon(0xfff5f8);
    this.shoeMat = toon(0x7c8cff);
    const dressMat = this.dressMat;
    const hairMat = this.hairMat;
    const shoeMat = this.shoeMat;

    // Legs
    const legGeo = new THREE.CylinderGeometry(0.095, 0.08, 0.82, 8);
    const leftLeg = new THREE.Mesh(legGeo, skinMat);
    leftLeg.position.set(-0.15, 0.44, 0);
    leftLeg.castShadow = true;
    this.group.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, skinMat);
    rightLeg.position.set(0.15, 0.44, 0);
    rightLeg.castShadow = true;
    this.group.add(rightLeg);

    // Shoes
    const shoeGeo = new THREE.BoxGeometry(0.16, 0.11, 0.26);
    const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
    leftShoe.position.set(-0.15, 0.06, 0.04);
    this.group.add(leftShoe);

    const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
    rightShoe.position.set(0.15, 0.06, 0.04);
    this.group.add(rightShoe);

    // Torso pivot
    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.85, 0);
    this.group.add(this.torso);

    // Frilly white dress skirt
    const skirt = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 0.44, 14),
      dressMat
    );
    skirt.position.y = 0.06;
    skirt.castShadow = true;
    this.torso.add(skirt);

    // Dress bodice
    const chest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.17, 0.52, 10),
      dressMat
    );
    chest.position.y = 0.42;
    chest.castShadow = true;
    this.torso.add(chest);

    // Head + Long Lavender Hair
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.85, 0);
    this.torso.add(this.headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), skinMat);
    head.castShadow = true;
    this.headGroup.add(head);

    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.65),
      hairMat
    );
    hairTop.rotation.x = -0.25;
    hairTop.position.y = 0.02;
    this.headGroup.add(hairTop);

    // Long flowing back hair
    const backHair = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.72, 10),
      hairMat
    );
    backHair.position.set(0, -0.18, -0.18);
    backHair.rotation.x = -0.25;
    this.headGroup.add(backHair);

    // Cute white bow/puff on top
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), bowMat);
    puff.position.set(0.12, 0.22, 0.06);
    this.headGroup.add(puff);

    // Arms + Club
    this.armsPivot = new THREE.Group();
    this.armsPivot.position.set(0, 0.6, 0.08);
    this.torso.add(this.armsPivot);

    const armGeo = new THREE.CylinderGeometry(0.055, 0.05, 0.52, 8);
    const leftArm = new THREE.Mesh(armGeo, skinMat);
    leftArm.position.set(-0.16, -0.22, 0.12);
    leftArm.rotation.x = -0.45;
    leftArm.rotation.z = -0.25;
    this.armsPivot.add(leftArm);

    const rightArm = new THREE.Mesh(armGeo, skinMat);
    rightArm.position.set(0.16, -0.22, 0.12);
    rightArm.rotation.x = -0.45;
    rightArm.rotation.z = 0.25;
    this.armsPivot.add(rightArm);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.015, 1.05, 6),
      toon(0x334155)
    );
    shaft.position.set(0, -0.82, 0.26);
    shaft.rotation.x = -0.15;
    shaft.castShadow = true;
    this.armsPivot.add(shaft);

    const clubHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.09, 0.24),
      toon(0x475569)
    );
    clubHead.position.set(0.04, -1.32, 0.34);
    clubHead.castShadow = true;
    this.armsPivot.add(clubHead);

    this.buildPapelCaddy(toon);
  }

  private buildPapelCaddy(toon: (c: number) => THREE.MeshToonMaterial): void {
    // Cute cat-eared paper-bag caddy (Papel!)
    const bagMat = toon(0xf6d8c3);
    const earMat = toon(0xf2b5c4);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x3b2f2f });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.44), bagMat);
    body.position.y = 0.41;
    body.castShadow = true;
    this.caddyGroup.add(body);

    const earGeo = new THREE.ConeGeometry(0.13, 0.26, 4);
    const leftEar = new THREE.Mesh(earGeo, earMat);
    leftEar.position.set(-0.2, 0.92, 0);
    leftEar.rotation.y = Math.PI / 4;
    this.caddyGroup.add(leftEar);

    const rightEar = new THREE.Mesh(earGeo, earMat);
    rightEar.position.set(0.2, 0.92, 0);
    rightEar.rotation.y = Math.PI / 4;
    this.caddyGroup.add(rightEar);

    const eyeGeo = new THREE.SphereGeometry(0.04, 8, 8);
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.12, 0.52, 0.22);
    this.caddyGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.12, 0.52, 0.22);
    this.caddyGroup.add(rightEye);
  }

  public setCharacterTheme(id: CharacterId): void {
    if (id === 'HANA') {
      this.hairMat.color.setHex(0xc4a1ff);
      this.dressMat.color.setHex(0xffffff);
      this.shoeMat.color.setHex(0x7c8cff);
    } else if (id === 'NURI') {
      this.hairMat.color.setHex(0x38bdf8);
      this.dressMat.color.setHex(0xe0f2fe);
      this.shoeMat.color.setHex(0x2563eb);
    } else {
      this.hairMat.color.setHex(0xf472b6);
      this.dressMat.color.setHex(0xd1fae5);
      this.shoeMat.color.setHex(0x059669);
    }
  }

  public setAnimState(state: GolferAnimState): void {
    if (this.animState !== state) {
      this.animState = state;
      this.animTime = 0;
    }
  }

  public update(dt: number, powerProgress = 0): void {
    this.animTime += dt;

    // Gentle bounce for Papel caddy
    this.caddyGroup.position.y = Math.abs(Math.sin(this.animTime * 2.5)) * 0.06;

    let targetAngle = 0;
    if (this.animState === 'idle') {
      targetAngle = Math.sin(this.animTime * 2.2) * 0.04;
      this.torso.rotation.x = 0.22;
      this.torso.rotation.y = 0;
    } else if (this.animState === 'backswing') {
      targetAngle = -0.4 - powerProgress * 1.45;
      this.torso.rotation.y = -powerProgress * 0.45;
    } else if (this.animState === 'downswing') {
      targetAngle = 1.65;
      this.torso.rotation.y = 0.55;
    } else if (this.animState === 'followthrough') {
      targetAngle = 1.75;
      this.torso.rotation.y = 0.65;
      if (this.animTime > 1.2) {
        this.setAnimState('idle');
      }
    }

    const lerpSpeed = this.animState === 'downswing' ? 24 : 10;
    this.currentSwingAngle = THREE.MathUtils.lerp(
      this.currentSwingAngle,
      targetAngle,
      1 - Math.exp(-lerpSpeed * dt)
    );
    this.armsPivot.rotation.z = this.currentSwingAngle;
  }
}