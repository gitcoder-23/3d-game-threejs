import * as THREE from 'three';

/**
 * Procedural 3D race circuit builder.
 * Generates a smooth closed CatmullRom spline track with elevation, curbs,
 * guardrails, start/finish gantry, instanced scenery, and fast spatial lookup.
 */
export class TrackBuilder {
  /**
   * @param {THREE.Scene} scene
   */
  constructor(scene) {
    this.scene = scene;
    this.roadWidth = 16;
    this.halfWidth = this.roadWidth / 2;
    this.barrierOffset = this.halfWidth + 2.6;
    this.sampleCount = 480;

    /** @type {THREE.CatmullRomCurve3} */
    this.curve = null;
    /** @type {Array<{pos: THREE.Vector3, tangent: THREE.Vector3, right: THREE.Vector3, t: number}>} */
    this.samples = [];
    this.totalLength = 0;

    /** @type {THREE.Mesh[]} */
    this.startLights = [];
  }

  /**
   * Build the entire circuit and environment.
   */
  build() {
    // Thrilling Grand Prix circuit control points (X, Y, Z)
    const controlPoints = [
      new THREE.Vector3(0, 0.1, 0),          // Start/Finish straight
      new THREE.Vector3(0, 0.1, -95),        // Fast straight into Turn 1
      new THREE.Vector3(28, 1.2, -165),      // Sweeping right-hander
      new THREE.Vector3(105, 3.5, -185),     // Uphill backstretch
      new THREE.Vector3(185, 4.5, -145),     // High-speed apex
      new THREE.Vector3(205, 2.5, -55),      // Downhill braking zone
      new THREE.Vector3(150, 0.8, 5),        // Technical S-curve entry
      new THREE.Vector3(185, 0.5, 85),       // S-curve exit
      new THREE.Vector3(145, 1.0, 165),      // Hairpin entry
      new THREE.Vector3(55, 1.5, 175),       // Hairpin apex
      new THREE.Vector3(-40, 0.6, 130),      // Sweeping left
      new THREE.Vector3(-75, 0.2, 55),       // Final corner entry
      new THREE.Vector3(-35, 0.1, 45),       // Chicane to straight
    ];

    this.curve = new THREE.CatmullRomCurve3(controlPoints, true, 'catmullrom', 0.45);
    this.totalLength = this.curve.getLength();

    // Pre-sample spline for O(1) / local-window physics & AI queries
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < this.sampleCount; i++) {
      const t = i / this.sampleCount;
      const pos = this.curve.getPointAt(t);
      const tangent = this.curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
      this.samples.push({ pos, tangent, right, t });
    }

    this._buildGround();
    this._buildRoadRibbon();
    this._buildCurbsAndBarriers();
    this._buildStartFinishGantry();
    this._buildScenery();
  }

  /**
   * Create procedural asphalt texture with racing lines.
   * @returns {THREE.CanvasTexture}
   */
  _createAsphaltTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    // Base dark asphalt
    ctx.fillStyle = '#1e222b';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle aggregate grain
    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const shade = 24 + Math.floor(Math.random() * 24);
      ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 8})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Crisp white edge lines
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(18, 0, 10, 512);
    ctx.fillRect(484, 0, 10, 512);

    // Subtle dashed center line
    ctx.fillStyle = 'rgba(248, 250, 252, 0.55)';
    for (let y = 16; y < 512; y += 64) {
      ctx.fillRect(252, y, 8, 32);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 55);
    tex.anisotropy = 8;
    return tex;
  }

  /**
   * Create red & white alternating curb texture.
   * @returns {THREE.CanvasTexture}
   */
  _createCurbTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 64, 128, 64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 140);
    return tex;
  }

  _buildGround() {
    // Rich dark-emerald stylized ground plane
    const groundGeo = new THREE.PlaneGeometry(1400, 1400);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x13261f,
      roughness: 0.95,
      metalness: 0.05,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.15;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Subtle grid/terrain rings for depth perception
    const gridHelper = new THREE.GridHelper(1000, 50, 0x1e3a30, 0x183027);
    gridHelper.position.y = -0.1;
    this.scene.add(gridHelper);
  }

  _buildRoadRibbon() {
    const N = this.sampleCount;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= N; i++) {
      const s = this.samples[i % N];
      const leftPt = s.pos.clone().addScaledVector(s.right, -this.halfWidth);
      const rightPt = s.pos.clone().addScaledVector(s.right, this.halfWidth);

      positions.push(leftPt.x, leftPt.y, leftPt.z);
      positions.push(rightPt.x, rightPt.y, rightPt.z);

      normals.push(0, 1, 0, 0, 1, 0);

      const v = i / N;
      uvs.push(0, v, 1, v);
    }

    for (let i = 0; i < N; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: this._createAsphaltTexture(),
      roughness: 0.72,
      metalness: 0.12,
    });

    const roadMesh = new THREE.Mesh(geo, mat);
    roadMesh.receiveShadow = true;
    this.scene.add(roadMesh);
  }

  _buildCurbsAndBarriers() {
    const N = this.sampleCount;
    const curbTex = this._createCurbTexture();
    const curbMat = new THREE.MeshStandardMaterial({
      map: curbTex,
      roughness: 0.6,
      metalness: 0.1,
    });

    const railMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.35,
      metalness: 0.75,
    });

    // Build left and right curbs + raised metallic guardrails
    for (const side of [-1, 1]) {
      const curbPositions = [];
      const curbUvs = [];
      const curbIndices = [];

      const railPositions = [];
      const railIndices = [];

      const innerOffset = side * this.halfWidth;
      const outerOffset = side * (this.halfWidth + 1.35);
      const railOffset = side * this.barrierOffset;

      for (let i = 0; i <= N; i++) {
        const s = this.samples[i % N];
        const pIn = s.pos.clone().addScaledVector(s.right, innerOffset);
        const pOut = s.pos.clone().addScaledVector(s.right, outerOffset);
        pIn.y += 0.03;
        pOut.y += 0.08;

        if (side === -1) {
          curbPositions.push(pOut.x, pOut.y, pOut.z, pIn.x, pIn.y, pIn.z);
        } else {
          curbPositions.push(pIn.x, pIn.y, pIn.z, pOut.x, pOut.y, pOut.z);
        }

        const v = i / N;
        curbUvs.push(0, v, 1, v);

        // Guardrail ribbon (vertical wall)
        const rBot = s.pos.clone().addScaledVector(s.right, railOffset);
        const rTop = rBot.clone();
        rBot.y += 0.15;
        rTop.y += 1.05;
        if (side === -1) {
          railPositions.push(rBot.x, rBot.y, rBot.z, rTop.x, rTop.y, rTop.z);
        } else {
          railPositions.push(rTop.x, rTop.y, rTop.z, rBot.x, rBot.y, rBot.z);
        }
      }

      for (let i = 0; i < N; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        curbIndices.push(a, b, c, b, d, c);
        railIndices.push(a, b, c, b, d, c);
      }

      const curbGeo = new THREE.BufferGeometry();
      curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPositions, 3));
      curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUvs, 2));
      curbGeo.setIndex(curbIndices);
      curbGeo.computeVertexNormals();
      const curbMesh = new THREE.Mesh(curbGeo, curbMat);
      curbMesh.receiveShadow = true;
      this.scene.add(curbMesh);

      const railGeo = new THREE.BufferGeometry();
      railGeo.setAttribute('position', new THREE.Float32BufferAttribute(railPositions, 3));
      railGeo.setIndex(railIndices);
      railGeo.computeVertexNormals();
      const railMesh = new THREE.Mesh(railGeo, new THREE.MeshStandardMaterial({
        ...railMat,
        side: THREE.DoubleSide,
      }));
      railMesh.castShadow = true;
      railMesh.receiveShadow = true;
      this.scene.add(railMesh);
    }

    // Instanced barrier posts & trackside light poles
    const postCount = 120;
    const postGeo = new THREE.BoxGeometry(0.25, 1.15, 0.25);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 });
    const postInst = new THREE.InstancedMesh(postGeo, postMat, postCount * 2);
    const dummy = new THREE.Object3D();

    let idx = 0;
    for (let i = 0; i < postCount; i++) {
      const s = this.samples[Math.floor((i / postCount) * N)];
      for (const side of [-1, 1]) {
        const p = s.pos.clone().addScaledVector(s.right, side * (this.barrierOffset + 0.15));
        dummy.position.set(p.x, p.y + 0.55, p.z);
        dummy.lookAt(p.x + s.tangent.x, p.y + 0.55, p.z + s.tangent.z);
        dummy.updateMatrix();
        postInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    this.scene.add(postInst);
  }

  _buildStartFinishGantry() {
    const startSample = this.samples[0];
    const gantryGroup = new THREE.Group();
    gantryGroup.position.copy(startSample.pos);
    const lookTarget = startSample.pos.clone().add(startSample.tangent);
    gantryGroup.lookAt(lookTarget);

    // Checkered line on road
    const checkerCanvas = document.createElement('canvas');
    checkerCanvas.width = 256;
    checkerCanvas.height = 64;
    const ctx = checkerCanvas.getContext('2d');
    const sq = 16;
    for (let y = 0; y < 64; y += sq) {
      for (let x = 0; x < 256; x += sq) {
        ctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#ffffff' : '#0f172a';
        ctx.fillRect(x, y, sq, sq);
      }
    }
    const checkerTex = new THREE.CanvasTexture(checkerCanvas);
    const lineGeo = new THREE.PlaneGeometry(this.roadWidth, 3.2);
    const lineMat = new THREE.MeshStandardMaterial({ map: checkerTex, roughness: 0.5 });
    const lineMesh = new THREE.Mesh(lineGeo, lineMat);
    lineMesh.rotation.x = -Math.PI / 2;
    lineMesh.position.y = 0.04;
    lineMesh.receiveShadow = true;
    gantryGroup.add(lineMesh);

    // Pillars
    const pillarGeo = new THREE.BoxGeometry(1.1, 8.5, 1.1);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(side * (this.halfWidth + 1.8), 4.25, 0);
      pillar.castShadow = true;
      gantryGroup.add(pillar);
    }

    // Overhead beam
    const beamGeo = new THREE.BoxGeometry(this.roadWidth + 4.8, 1.8, 1.4);
    const beamMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.3 });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, 8.2, 0);
    beam.castShadow = true;
    gantryGroup.add(beam);

    // Neon accent strip
    const stripGeo = new THREE.BoxGeometry(this.roadWidth + 4.2, 0.2, 1.45);
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.2,
    });
    const strip = new THREE.Mesh(stripGeo, stripMat);
    strip.position.set(0, 9.0, 0);
    gantryGroup.add(strip);

    // 3 Race Countdown Lights
    const lightGeo = new THREE.SphereGeometry(0.42, 16, 16);
    for (let i = -1; i <= 1; i++) {
      const lMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        emissive: 0x000000,
        emissiveIntensity: 1.5,
      });
      const lightMesh = new THREE.Mesh(lightGeo, lMat);
      lightMesh.position.set(i * 1.8, 7.9, 0.75);
      gantryGroup.add(lightMesh);
      this.startLights.push(lightMesh);
    }

    this.scene.add(gantryGroup);
  }

  /**
   * Update overhead start lights during countdown.
   * @param {'off'|'red'|'green'} state
   */
  setStartLights(state) {
    for (const light of this.startLights) {
      const mat = /** @type {THREE.MeshStandardMaterial} */ (light.material);
      if (state === 'red') {
        mat.color.setHex(0xef4444);
        mat.emissive.setHex(0xef4444);
        mat.emissiveIntensity = 3.0;
      } else if (state === 'green') {
        mat.color.setHex(0x22c55e);
        mat.emissive.setHex(0x22c55e);
        mat.emissiveIntensity = 3.5;
      } else {
        mat.color.setHex(0x334155);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }
  }

  _buildScenery() {
    const dummy = new THREE.Object3D();

    // 1. Instanced Pine Trees scattered safely outside the track
    const treePositions = [];
    for (let i = 0; i < 320; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 35 + Math.random() * 340;
      const x = Math.cos(angle) * radius + 55;
      const z = Math.sin(angle) * radius;
      const p = new THREE.Vector3(x, 0, z);
      const nearest = this.getClosestSample(p);
      if (nearest.dist > this.barrierOffset + 7) {
        treePositions.push({ x, z, scale: 0.75 + Math.random() * 1.1 });
      }
    }

    const trunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 2.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.9 });
    const leavesGeo = new THREE.ConeGeometry(2.4, 7.5, 7);
    const leavesMat = new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.85 });

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const leavesInst = new THREE.InstancedMesh(leavesGeo, leavesMat, treePositions.length);
    trunkInst.castShadow = true;
    leavesInst.castShadow = true;

    treePositions.forEach((t, i) => {
      dummy.position.set(t.x, 1.1 * t.scale, t.z);
      dummy.scale.setScalar(t.scale);
      dummy.rotation.y = Math.random() * Math.PI;
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, 5.2 * t.scale, t.z);
      dummy.updateMatrix();
      leavesInst.setMatrixAt(i, dummy.matrix);
    });
    this.scene.add(trunkInst);
    this.scene.add(leavesInst);

    // 2. Stylized Distant Mountains around perimeter
    const mtnGeo = new THREE.ConeGeometry(42, 68, 6);
    const mtnMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.95,
      flatShading: true,
    });
    const mtnCount = 28;
    const mtnInst = new THREE.InstancedMesh(mtnGeo, mtnMat, mtnCount);
    for (let i = 0; i < mtnCount; i++) {
      const a = (i / mtnCount) * Math.PI * 2;
      const r = 370 + (i % 3) * 45;
      const sx = 1.0 + (i % 4) * 0.35;
      const sy = 0.8 + ((i * 7) % 5) * 0.25;
      dummy.position.set(Math.cos(a) * r + 50, 26 * sy, Math.sin(a) * r);
      dummy.scale.set(sx, sy, sx);
      dummy.rotation.y = i * 0.7;
      dummy.updateMatrix();
      mtnInst.setMatrixAt(i, dummy.matrix);
    }
    this.scene.add(mtnInst);

    // 3. Grandstand near Start/Finish straight
    const standGroup = new THREE.Group();
    const s0 = this.samples[18];
    const standPos = s0.pos.clone().addScaledVector(s0.right, -(this.barrierOffset + 10));
    standGroup.position.copy(standPos);
    standGroup.lookAt(s0.pos);

    const tierMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });
    for (let t = 0; t < 4; t++) {
      const tier = new THREE.Mesh(new THREE.BoxGeometry(36, 1.4, 2.6), tierMat);
      tier.position.set(0, 0.7 + t * 1.4, -t * 2.2);
      tier.castShadow = true;
      tier.receiveShadow = true;
      standGroup.add(tier);
    }
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(38, 0.6, 11),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.4 })
    );
    roof.position.set(0, 8.5, -3.5);
    roof.castShadow = true;
    standGroup.add(roof);
    this.scene.add(standGroup);

    // 4. Trackside Floodlight Poles with glowing heads
    const poleCount = 24;
    const poleGeo = new THREE.CylinderGeometry(0.16, 0.22, 9, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.3 });
    const bulbGeo = new THREE.BoxGeometry(1.4, 0.35, 0.6);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 2.0,
    });

    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, poleCount);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, poleCount);
    for (let i = 0; i < poleCount; i++) {
      const s = this.samples[Math.floor((i / poleCount) * this.sampleCount)];
      const side = i % 2 === 0 ? 1 : -1;
      const p = s.pos.clone().addScaledVector(s.right, side * (this.barrierOffset + 1.6));
      dummy.position.set(p.x, p.y + 4.5, p.z);
      dummy.scale.setScalar(1);
      dummy.lookAt(s.pos.x, p.y + 4.5, s.pos.z);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x, p.y + 9.0, p.z);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(i, dummy.matrix);
    }
    this.scene.add(poleInst);
    this.scene.add(bulbInst);
  }

  /**
   * Find closest track sample to a world position.
   * Uses optional hint index for O(1) fast tracking during race.
   * @param {THREE.Vector3} pos
   * @param {number} [hintIndex=-1]
   * @returns {{index: number, sample: any, dist: number, lateral: number}}
   */
  getClosestSample(pos, hintIndex = -1) {
    const N = this.sampleCount;
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex >= 0) {
      const windowSize = 24;
      for (let offset = -windowSize; offset <= windowSize; offset++) {
        const idx = (hintIndex + offset + N) % N;
        const s = this.samples[idx];
        const dx = pos.x - s.pos.x;
        const dz = pos.z - s.pos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
      // Fallback to global search if car teleported or jumped far
      if (bestDistSq < 900) {
        const sample = this.samples[bestIdx];
        const dx = pos.x - sample.pos.x;
        const dz = pos.z - sample.pos.z;
        const lateral = dx * sample.right.x + dz * sample.right.z;
        return { index: bestIdx, sample, dist: Math.sqrt(bestDistSq), lateral };
      }
    }

    for (let i = 0; i < N; i++) {
      const s = this.samples[i];
      const dx = pos.x - s.pos.x;
      const dz = pos.z - s.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }

    const sample = this.samples[bestIdx];
    const dx = pos.x - sample.pos.x;
    const dz = pos.z - sample.pos.z;
    const lateral = dx * sample.right.x + dz * sample.right.z;
    return { index: bestIdx, sample, dist: Math.sqrt(bestDistSq), lateral };
  }
}
