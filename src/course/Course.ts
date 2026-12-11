import * as THREE from 'three';

export type LieType = 'tee' | 'fairway' | 'rough' | 'bunker' | 'green' | 'ob';

export function createToonGradient(): THREE.DataTexture {
  const colors = new Uint8Array([95, 175, 255]);
  const tex = new THREE.DataTexture(colors, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export class Course {
  public readonly group = new THREE.Group();
  public readonly holePosition = new THREE.Vector3(0, 0, -245);
  public readonly teePosition = new THREE.Vector3(0, 0.16, 0);
  public readonly holeRadius = 0.55;
  public readonly par = 4;

  private readonly gradientMap: THREE.DataTexture;
  private windmillBlades?: THREE.Group;

  constructor() {
    this.gradientMap = createToonGradient();
    this.buildOcean();
    this.buildTerrain();
    this.buildHoleAndFlag();
    this.buildSakuraAndGreenTrees();
    this.buildWindmillAndTown();
    this.buildClouds();
  }

  private toonMat(color: number): THREE.MeshToonMaterial {
    return new THREE.MeshToonMaterial({
      color,
      gradientMap: this.gradientMap,
    });
  }

  private createStripedFairwayTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    const stripes = 16;
    const h = canvas.height / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#6ee85a' : '#4ec946';
      ctx.fillRect(0, i * h, canvas.width, h);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 3);
    return tex;
  }

  public getHeightAt(_x: number, z: number): number {
    if (z > -20 || z < -220) return 0;
    const t = (-z - 20) / 200;
    return Math.sin(t * Math.PI) * 2.2;
  }

  public getLieAt(x: number, z: number): LieType {
    if (Math.abs(x) > 68 || z > 20 || z < -285) {
      return 'ob';
    }

    const distToHole = Math.hypot(x - this.holePosition.x, z - this.holePosition.z);
    if (distToHole <= 18) {
      return 'green';
    }

    const b1 = Math.hypot(x - 16, z - -235);
    const b2 = Math.hypot(x - -18, z - -140);
    if (b1 <= 8 || b2 <= 9) {
      return 'bunker';
    }

    if (Math.hypot(x, z) <= 4.5) {
      return 'tee';
    }

    if (Math.abs(x) <= 22 && z <= 5 && z >= -232) {
      return 'fairway';
    }

    return 'rough';
  }

  public update(dt: number): void {
    if (this.windmillBlades) {
      this.windmillBlades.rotation.z += 0.7 * dt;
    }
  }

  private buildOcean(): void {
    const oceanGeo = new THREE.PlaneGeometry(1400, 1400);
    oceanGeo.rotateX(-Math.PI / 2);
    const ocean = new THREE.Mesh(
      oceanGeo,
      new THREE.MeshToonMaterial({ color: 0x38bdf8, gradientMap: this.gradientMap })
    );
    ocean.position.set(0, -3.5, -200);
    this.group.add(ocean);
  }

  private buildTerrain(): void {
    // Rough base
    const groundGeo = new THREE.PlaneGeometry(160, 340, 40, 80);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i) - 130;
      pos.setZ(i, z);
      pos.setY(i, this.getHeightAt(x, z));
    }
    groundGeo.computeVertexNormals();
    const ground = new THREE.Mesh(groundGeo, this.toonMat(0x3ba84c));
    ground.receiveShadow = true;
    this.group.add(ground);

    // Striped Fairway (like Pangya Mobile!)
    const fwGeo = new THREE.PlaneGeometry(44, 240, 16, 60);
    fwGeo.rotateX(-Math.PI / 2);
    const fwPos = fwGeo.attributes.position;
    for (let i = 0; i < fwPos.count; i++) {
      const x = fwPos.getX(i);
      const z = fwPos.getZ(i) - 115;
      fwPos.setZ(i, z);
      fwPos.setY(i, this.getHeightAt(x, z) + 0.05);
    }
    fwGeo.computeVertexNormals();
    const fairwayMat = new THREE.MeshToonMaterial({
      map: this.createStripedFairwayTexture(),
      gradientMap: this.gradientMap,
    });
    const fairway = new THREE.Mesh(fwGeo, fairwayMat);
    fairway.receiveShadow = true;
    this.group.add(fairway);

    // Green
    const greenGeo = new THREE.CircleGeometry(18, 36);
    greenGeo.rotateX(-Math.PI / 2);
    const green = new THREE.Mesh(greenGeo, this.toonMat(0x8cf779));
    green.position.set(this.holePosition.x, 0.07, this.holePosition.z);
    green.receiveShadow = true;
    this.group.add(green);

    // Bunkers
    this.addBunker(16, -235, 8);
    this.addBunker(-18, -140, 9);
  }

  private addBunker(x: number, z: number, radius: number): void {
    const geo = new THREE.CircleGeometry(radius, 24);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, this.toonMat(0xf4d58d));
    mesh.position.set(x, this.getHeightAt(x, z) + 0.06, z);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  private buildHoleAndFlag(): void {
    const { x, z } = this.holePosition;
    const cupGeo = new THREE.CircleGeometry(this.holeRadius, 20);
    cupGeo.rotateX(-Math.PI / 2);
    const cup = new THREE.Mesh(cupGeo, new THREE.MeshBasicMaterial({ color: 0x111111 }));
    cup.position.set(x, 0.09, z);
    this.group.add(cup);

    const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 6.2, 8);
    const pole = new THREE.Mesh(poleGeo, this.toonMat(0xffffff));
    pole.position.set(x, 3.1, z);
    pole.castShadow = true;
    this.group.add(pole);

    const flagGeo = new THREE.ConeGeometry(1.1, 2.1, 3);
    flagGeo.rotateZ(-Math.PI / 2);
    const flag = new THREE.Mesh(flagGeo, this.toonMat(0xff2e4c));
    flag.position.set(x + 1.0, 5.6, z);
    this.group.add(flag);
  }

  private addRoundTree(x: number, z: number, foliageColor: number, scale = 1): void {
    const y = this.getHeightAt(x, z);
    const tree = new THREE.Group();

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.85, 4.0, 8),
      this.toonMat(0x8d5524)
    );
    trunk.position.y = 2.0;
    trunk.castShadow = true;
    tree.add(trunk);

    const foliageMat = this.toonMat(foliageColor);
    const mainPuff = new THREE.Mesh(new THREE.SphereGeometry(3.8, 12, 10), foliageMat);
    mainPuff.position.y = 6.2;
    mainPuff.scale.y = 0.85;
    mainPuff.castShadow = true;
    tree.add(mainPuff);

    const sidePuff = new THREE.Mesh(new THREE.SphereGeometry(2.6, 10, 8), foliageMat);
    sidePuff.position.set(2.0, 5.2, 0.6);
    tree.add(sidePuff);

    tree.position.set(x, y, z);
    tree.scale.setScalar(scale);
    this.group.add(tree);
  }

  private buildSakuraAndGreenTrees(): void {
    // Pink Sakura trees on the left & background (just like the reference image!)
    const sakuraPositions: [number, number, number][] = [
      [-26, -32, 1.35],
      [-34, -55, 1.15],
      [-30, -98, 1.25],
      [-38, -148, 1.4],
      [-28, -205, 1.2],
      [28, -110, 1.1],
      [34, -175, 1.3],
    ];
    for (const [x, z, s] of sakuraPositions) {
      this.addRoundTree(x, z, 0xff8fab, s);
    }

    // Lush Green trees
    const greenPositions: [number, number, number][] = [
      [26, -42, 1.1],
      [32, -75, 1.25],
      [-32, -175, 1.15],
      [-18, -268, 1.3],
      [18, -265, 1.2],
      [32, -230, 1.25],
    ];
    for (const [x, z, s] of greenPositions) {
      this.addRoundTree(x, z, 0x2a9d4e, s);
    }
  }

  private buildWindmillAndTown(): void {
    // Windmill on left hill (like reference!)
    const wm = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 4.2, 13, 10),
      this.toonMat(0xf4e2c8)
    );
    base.position.y = 6.5;
    base.castShadow = true;
    wm.add(base);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(3.4, 4.2, 10),
      this.toonMat(0xc96444)
    );
    roof.position.y = 15.0;
    wm.add(roof);

    this.windmillBlades = new THREE.Group();
    this.windmillBlades.position.set(0, 11.5, 3.0);
    const bladeGeo = new THREE.BoxGeometry(1.1, 7.5, 0.2);
    const bladeMat = this.toonMat(0xfff3d6);
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(bladeGeo, bladeMat);
      b.rotation.z = (i * Math.PI) / 2;
      b.position.set(
        -Math.sin(b.rotation.z) * 3.8,
        Math.cos(b.rotation.z) * 3.8,
        0
      );
      this.windmillBlades.add(b);
    }
    wm.add(this.windmillBlades);
    wm.position.set(-28, 0, -118);
    wm.rotation.y = 0.25;
    this.group.add(wm);

    // Town / Clock Tower on right background
    const tower = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(8, 18, 8),
      this.toonMat(0xfef3c7)
    );
    body.position.y = 9;
    tower.add(body);

    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(5.6, 8, 4),
      this.toonMat(0x2b6cb0)
    );
    spire.rotation.y = Math.PI / 4;
    spire.position.y = 22;
    tower.add(spire);

    tower.position.set(36, 0, -145);
    this.group.add(tower);
  }

  private buildClouds(): void {
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const cloudPositions: [number, number, number][] = [
      [-55, 44, -140],
      [50, 48, -170],
      [-15, 52, -250],
      [75, 42, -95],
    ];
    for (const [cx, cy, cz] of cloudPositions) {
      const cGroup = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(7 + (i % 2) * 3, 10, 10),
          cloudMat
        );
        puff.position.set((i - 1) * 7, (i % 2) * 2, 0);
        puff.scale.y = 0.6;
        cGroup.add(puff);
      }
      cGroup.position.set(cx, cy, cz);
      this.group.add(cGroup);
    }
  }
}