import * as THREE from 'three';
import type { BiomeTheme, StageConfig, TrackSample } from '../types/game';

export interface Track {
  readonly roadWidth: number;
  readonly halfWidth: number;
  readonly barrierOffset: number;
  readonly sampleCount: number;
  readonly samples: TrackSample[];
  buildStage: (stage: StageConfig, biome: BiomeTheme) => void;
  setStartLights: (state: 'off' | 'red' | 'green') => void;
  updateEnvironment: (dt: number) => void;
  getClosestSample: (
    pos: THREE.Vector3,
    hintIndex?: number
  ) => { index: number; sample: TrackSample; dist: number; lateral: number };
}

/**
 * Generates 7 distinct circuit control-point layouts for variety across the 14 stages.
 */
function getVariantControlPoints(variant: number): THREE.Vector3[] {
  const base = [
    new THREE.Vector3(0, 0.1, 0),
    new THREE.Vector3(0, 0.1, -95),
    new THREE.Vector3(32, 1.4, -165),
    new THREE.Vector3(110, 3.8, -185),
    new THREE.Vector3(188, 4.4, -140),
    new THREE.Vector3(205, 2.2, -52),
    new THREE.Vector3(150, 0.8, 8),
    new THREE.Vector3(186, 0.6, 88),
    new THREE.Vector3(142, 1.2, 165),
    new THREE.Vector3(52, 1.6, 174),
    new THREE.Vector3(-42, 0.6, 128),
    new THREE.Vector3(-76, 0.2, 54),
    new THREE.Vector3(-35, 0.1, 44),
  ];

  const scaleX = 1 + (variant % 3) * 0.08;
  const scaleZ = 1 + ((variant + 1) % 3) * 0.08;
  const mirrorX = variant % 2 === 1 ? -1 : 1;

  return base.map((p, idx) => {
    if (idx === 0 || idx === 1) return p.clone();
    const waveY = Math.sin(idx * 0.9 + variant) * 1.4;
    return new THREE.Vector3(p.x * scaleX * mirrorX, Math.max(0.1, p.y + waveY), p.z * scaleZ);
  });
}

function createAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b1f27';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 22 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(18, 0, 10, 512);
  ctx.fillRect(484, 0, 10, 512);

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

function createCurbTexture(primary: string, secondary: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = secondary;
  ctx.fillRect(0, 64, 128, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 140);
  return tex;
}

/**
 * Functional procedural 3D circuit & multi-biome scenery builder.
 */
export function createTrack(scene: THREE.Scene): Track {
  const roadWidth = 16;
  const halfWidth = roadWidth / 2;
  const barrierOffset = halfWidth + 2.6;
  const sampleCount = 480;

  let samples: TrackSample[] = [];
  let startLights: THREE.Mesh[] = [];
  let stageGroup = new THREE.Group();
  scene.add(stageGroup);

  const asphaltTex = createAsphaltTexture();

  // Animated River Water Texture
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 256;
  waterCanvas.height = 256;
  const wCtx = waterCanvas.getContext('2d')!;
  wCtx.fillStyle = '#0284c7';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    wCtx.fillStyle = i % 2 === 0 ? 'rgba(186, 230, 253, 0.35)' : 'rgba(14, 165, 233, 0.45)';
    wCtx.fillRect(Math.random() * 230, Math.random() * 256, 10 + Math.random() * 24, 3);
  }
  const waterTex = new THREE.CanvasTexture(waterCanvas);
  waterTex.wrapS = THREE.RepeatWrapping;
  waterTex.wrapT = THREE.RepeatWrapping;
  waterTex.repeat.set(2, 22);

  let cloudMesh: THREE.InstancedMesh | null = null;
  let cloudOffset = 0;

  const getClosestSample = (
    pos: THREE.Vector3,
    hintIndex = -1
  ): { index: number; sample: TrackSample; dist: number; lateral: number } => {
    const N = sampleCount;
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex >= 0 && samples.length === N) {
      const windowSize = 24;
      for (let offset = -windowSize; offset <= windowSize; offset++) {
        const idx = (hintIndex + offset + N) % N;
        const s = samples[idx];
        const dx = pos.x - s.pos.x;
        const dz = pos.z - s.pos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
      if (bestDistSq < 900) {
        const sample = samples[bestIdx];
        const dx = pos.x - sample.pos.x;
        const dz = pos.z - sample.pos.z;
        const lateral = dx * sample.right.x + dz * sample.right.z;
        return { index: bestIdx, sample, dist: Math.sqrt(bestDistSq), lateral };
      }
    }

    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const dx = pos.x - s.pos.x;
      const dz = pos.z - s.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }

    const sample = samples[bestIdx];
    const dx = pos.x - sample.pos.x;
    const dz = pos.z - sample.pos.z;
    const lateral = dx * sample.right.x + dz * sample.right.z;
    return { index: bestIdx, sample, dist: Math.sqrt(bestDistSq), lateral };
  };

  const setStartLights = (state: 'off' | 'red' | 'green'): void => {
    for (const light of startLights) {
      const mat = light.material as THREE.MeshStandardMaterial;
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
  };

  const buildStage = (stage: StageConfig, biome: BiomeTheme): void => {
    // Clear previous stage objects
    scene.remove(stageGroup);
    stageGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) {
        (obj as THREE.Mesh).geometry.dispose();
      }
    });
    stageGroup = new THREE.Group();
    scene.add(stageGroup);
    samples = [];
    startLights = [];

    const controlPoints = getVariantControlPoints(stage.trackVariant);
    const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'catmullrom', 0.45);
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < sampleCount; i++) {
      const t = i / sampleCount;
      const pos = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
      samples.push({ pos, tangent, right, t });
    }

    // 1. Ground & Grid
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1500, 1500),
      new THREE.MeshStandardMaterial({
        color: biome.groundColor,
        roughness: biome.scenery === 'coastal' ? 0.25 : 0.92,
        metalness: biome.scenery === 'coastal' ? 0.35 : 0.05,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.15;
    ground.receiveShadow = true;
    stageGroup.add(ground);

    const grid = new THREE.GridHelper(1100, 54, biome.gridColor1, biome.gridColor2);
    grid.position.y = -0.1;
    stageGroup.add(grid);

    // 2. Road Ribbon
    const N = sampleCount;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= N; i++) {
      const s = samples[i % N];
      const leftPt = s.pos.clone().addScaledVector(s.right, -halfWidth);
      const rightPt = s.pos.clone().addScaledVector(s.right, halfWidth);
      positions.push(leftPt.x, leftPt.y, leftPt.z, rightPt.x, rightPt.y, rightPt.z);
      normals.push(0, 1, 0, 0, 1, 0);
      const v = i / N;
      uvs.push(0, v, 1, v);
    }
    for (let i = 0; i < N; i++) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();

    const roadMesh = new THREE.Mesh(
      roadGeo,
      new THREE.MeshStandardMaterial({
        map: asphaltTex,
        roughness: biome.id === 'tokyo' ? 0.35 : 0.72,
        metalness: biome.id === 'tokyo' ? 0.3 : 0.12,
      })
    );
    roadMesh.receiveShadow = true;
    stageGroup.add(roadMesh);

    // 3. Curbs & Guardrails
    const curbMat = new THREE.MeshStandardMaterial({
      map: createCurbTexture(biome.curbPrimary, biome.curbSecondary),
      roughness: 0.6,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.35,
      metalness: 0.75,
      side: THREE.DoubleSide,
    });

    for (const side of [-1, 1]) {
      const cPos: number[] = [];
      const cUvs: number[] = [];
      const cIdx: number[] = [];
      const rPos: number[] = [];
      const rIdx: number[] = [];

      const innerOffset = side * halfWidth;
      const outerOffset = side * (halfWidth + 1.35);
      const railOffset = side * barrierOffset;

      for (let i = 0; i <= N; i++) {
        const s = samples[i % N];
        const pIn = s.pos.clone().addScaledVector(s.right, innerOffset);
        const pOut = s.pos.clone().addScaledVector(s.right, outerOffset);
        pIn.y += 0.03;
        pOut.y += 0.08;
        if (side === -1) cPos.push(pOut.x, pOut.y, pOut.z, pIn.x, pIn.y, pIn.z);
        else cPos.push(pIn.x, pIn.y, pIn.z, pOut.x, pOut.y, pOut.z);
        cUvs.push(0, i / N, 1, i / N);

        const rBot = s.pos.clone().addScaledVector(s.right, railOffset);
        const rTop = rBot.clone();
        rBot.y += 0.15;
        rTop.y += 1.05;
        if (side === -1) rPos.push(rBot.x, rBot.y, rBot.z, rTop.x, rTop.y, rTop.z);
        else rPos.push(rTop.x, rTop.y, rTop.z, rBot.x, rBot.y, rBot.z);
      }

      for (let i = 0; i < N; i++) {
        const a = i * 2;
        cIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        rIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }

      const curbGeo = new THREE.BufferGeometry();
      curbGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
      curbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cUvs, 2));
      curbGeo.setIndex(cIdx);
      curbGeo.computeVertexNormals();
      const curbMesh = new THREE.Mesh(curbGeo, curbMat);
      curbMesh.receiveShadow = true;
      stageGroup.add(curbMesh);

      const railGeo = new THREE.BufferGeometry();
      railGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
      railGeo.setIndex(rIdx);
      railGeo.computeVertexNormals();
      const railMesh = new THREE.Mesh(railGeo, railMat);
      railMesh.castShadow = true;
      stageGroup.add(railMesh);
    }

    // 4. Start/Finish Gantry
    const startSample = samples[0];
    const gantryGroup = new THREE.Group();
    gantryGroup.position.copy(startSample.pos);
    gantryGroup.lookAt(startSample.pos.clone().add(startSample.tangent));

    const checkerCanvas = document.createElement('canvas');
    checkerCanvas.width = 256;
    checkerCanvas.height = 64;
    const ctx = checkerCanvas.getContext('2d')!;
    for (let y = 0; y < 64; y += 16) {
      for (let x = 0; x < 256; x += 16) {
        ctx.fillStyle = (x / 16 + y / 16) % 2 === 0 ? '#ffffff' : '#0f172a';
        ctx.fillRect(x, y, 16, 16);
      }
    }
    const lineMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(roadWidth, 3.2),
      new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(checkerCanvas), roughness: 0.5 })
    );
    lineMesh.rotation.x = -Math.PI / 2;
    lineMesh.position.y = 0.04;
    gantryGroup.add(lineMesh);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.5, 1.1), pillarMat);
      p.position.set(side * (halfWidth + 1.8), 4.25, 0);
      p.castShadow = true;
      gantryGroup.add(p);
    }

    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(roadWidth + 4.8, 1.8, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.3 })
    );
    beam.position.set(0, 8.2, 0);
    gantryGroup.add(beam);

    const neonStrip = new THREE.Mesh(
      new THREE.BoxGeometry(roadWidth + 4.2, 0.22, 1.45),
      new THREE.MeshStandardMaterial({
        color: biome.accentNeon,
        emissive: biome.accentNeon,
        emissiveIntensity: 2.5,
      })
    );
    neonStrip.position.set(0, 9.0, 0);
    gantryGroup.add(neonStrip);

    const lightGeo = new THREE.SphereGeometry(0.42, 16, 16);
    for (let i = -1; i <= 1; i++) {
      const lMesh = new THREE.Mesh(
        lightGeo,
        new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x000000 })
      );
      lMesh.position.set(i * 1.8, 7.9, 0.75);
      gantryGroup.add(lMesh);
      startLights.push(lMesh);
    }
    stageGroup.add(gantryGroup);

    // 5. Biome-Specific Scenery + Living River Stream + Sky Clouds
    buildBiomeScenery(biome);
    buildRiverStream(biome);
    buildSkyClouds();
  };

  const buildRiverStream = (biome: BiomeTheme): void => {
    const riverPoints = [
      new THREE.Vector3(-320, -0.04, -120),
      new THREE.Vector3(-120, -0.04, -60),
      new THREE.Vector3(60, -0.04, -30),
      new THREE.Vector3(240, -0.04, 25),
      new THREE.Vector3(380, -0.04, 110),
    ];
    const riverCurve = new THREE.CatmullRomCurve3(riverPoints);
    const segs = 100;
    const riverWidth = 18;
    const rPos: number[] = [];
    const rUvs: number[] = [];
    const rIdx: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = riverCurve.getPointAt(t);
      const tan = riverCurve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      const leftPt = p.clone().addScaledVector(right, -riverWidth * 0.5);
      const rightPt = p.clone().addScaledVector(right, riverWidth * 0.5);
      rPos.push(leftPt.x, leftPt.y, leftPt.z, rightPt.x, rightPt.y, rightPt.z);
      rUvs.push(0, t, 1, t);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      rIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }

    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUvs, 2));
    rGeo.setIndex(rIdx);
    rGeo.computeVertexNormals();

    const riverColor = biome.id === 'volcano' ? 0xf97316 : biome.id === 'glacier' ? 0x7dd3fc : 0x0ea5e9;
    const riverMesh = new THREE.Mesh(
      rGeo,
      new THREE.MeshStandardMaterial({
        map: waterTex,
        color: riverColor,
        emissive: biome.id === 'volcano' ? 0xea580c : 0x0369a1,
        emissiveIntensity: biome.id === 'volcano' ? 1.2 : 0.25,
        roughness: 0.15,
        metalness: 0.65,
      })
    );
    stageGroup.add(riverMesh);
  };

  const buildSkyClouds = (): void => {
    const cloudCount = 34;
    const cGeo = new THREE.SphereGeometry(12, 8, 6);
    const cMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.42,
    });
    cloudMesh = new THREE.InstancedMesh(cGeo, cMat, cloudCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < cloudCount; i++) {
      const a = (i / cloudCount) * Math.PI * 2;
      const r = 140 + (i % 4) * 55;
      dummy.position.set(Math.cos(a) * r + 40, 56 + (i % 3) * 14, Math.sin(a) * r);
      dummy.scale.set(1.8 + (i % 3) * 0.6, 0.55, 1.1);
      dummy.rotation.y = a;
      dummy.updateMatrix();
      cloudMesh.setMatrixAt(i, dummy.matrix);
    }
    stageGroup.add(cloudMesh);
  };

  const updateEnvironment = (dt: number): void => {
    // Scroll river stream texture for continuous flowing water effect
    waterTex.offset.y -= dt * 0.35;
    if (cloudMesh) {
      cloudOffset += dt * 0.012;
      cloudMesh.rotation.y = cloudOffset;
    }
  };

  const buildBiomeScenery = (biome: BiomeTheme): void => {
    const dummy = new THREE.Object3D();
    const safePositions: Array<{ x: number; z: number; scale: number }> = [];

    for (let i = 0; i < 320; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 32 + Math.random() * 320;
      const x = Math.cos(angle) * radius + 45;
      const z = Math.sin(angle) * radius;
      const nearest = getClosestSample(new THREE.Vector3(x, 0, z));
      if (nearest.dist > barrierOffset + 8) {
        safePositions.push({ x, z, scale: 0.8 + Math.random() * 1.3 });
      }
    }

    if (biome.scenery === 'skyscrapers' || biome.scenery === 'arena') {
      // Neon Metropolis / Cyber Pillars
      const count = Math.min(180, safePositions.length);
      const bGeo = new THREE.BoxGeometry(8, 28, 8);
      const bMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.6,
        roughness: 0.3,
      });
      const bInst = new THREE.InstancedMesh(bGeo, bMat, count);

      const trimGeo = new THREE.BoxGeometry(8.2, 1.2, 8.2);
      const trimMat = new THREE.MeshStandardMaterial({
        color: biome.accentNeon,
        emissive: biome.accentNeon,
        emissiveIntensity: 2.2,
      });
      const trimInst = new THREE.InstancedMesh(trimGeo, trimMat, count);

      for (let i = 0; i < count; i++) {
        const p = safePositions[i];
        const h = 0.6 + (i % 5) * 0.45;
        dummy.position.set(p.x, 14 * h, p.z);
        dummy.scale.set(p.scale * 0.8, h, p.scale * 0.8);
        dummy.rotation.y = (i % 4) * (Math.PI / 2);
        dummy.updateMatrix();
        bInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, 26 * h, p.z);
        dummy.scale.set(p.scale * 0.8, 1, p.scale * 0.8);
        dummy.updateMatrix();
        trimInst.setMatrixAt(i, dummy.matrix);
      }
      stageGroup.add(bInst, trimInst);
    } else if (biome.scenery === 'mesas' || biome.scenery === 'magma') {
      // Desert Mesas or Volcanic Basalt Spires + Glowing Magma
      const count = Math.min(160, safePositions.length);
      const rockGeo = new THREE.CylinderGeometry(3.5, 6.5, 16, 6);
      const rockMat = new THREE.MeshStandardMaterial({
        color: biome.scenery === 'mesas' ? 0x9a3412 : 0x292524,
        roughness: 0.92,
        flatShading: true,
      });
      const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, count);
      for (let i = 0; i < count; i++) {
        const p = safePositions[i];
        const h = 0.5 + (i % 4) * 0.55;
        dummy.position.set(p.x, 7 * h, p.z);
        dummy.scale.set(p.scale, h, p.scale);
        dummy.rotation.y = i * 0.8;
        dummy.updateMatrix();
        rockInst.setMatrixAt(i, dummy.matrix);
      }
      stageGroup.add(rockInst);

      if (biome.scenery === 'magma') {
        const lavaInst = new THREE.InstancedMesh(
          new THREE.CircleGeometry(5, 8),
          new THREE.MeshBasicMaterial({ color: 0xf97316 }),
          45
        );
        for (let i = 0; i < 45 && i < safePositions.length; i++) {
          const p = safePositions[i];
          dummy.position.set(p.x + 8, 0.05, p.z + 8);
          dummy.rotation.set(-Math.PI / 2, 0, 0);
          dummy.scale.setScalar(p.scale);
          dummy.updateMatrix();
          lavaInst.setMatrixAt(i, dummy.matrix);
        }
        stageGroup.add(lavaInst);
      }
    } else {
      // Valley, Glacier, or Coastal Trees
      const count = Math.min(240, safePositions.length);
      const trunkInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.35, 0.5, 2.4, 6),
        new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.9 }),
        count
      );
      const leafColor =
        biome.scenery === 'snowpeaks'
          ? 0xcffafe
          : biome.scenery === 'coastal'
            ? 0x16a34a
            : 0x1b4332;
      const leavesInst = new THREE.InstancedMesh(
        new THREE.ConeGeometry(2.5, 7.6, 7),
        new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.85 }),
        count
      );

      for (let i = 0; i < count; i++) {
        const p = safePositions[i];
        dummy.position.set(p.x, 1.2 * p.scale, p.z);
        dummy.scale.setScalar(p.scale);
        dummy.rotation.set(0, i * 0.5, 0);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, 5.2 * p.scale, p.z);
        dummy.updateMatrix();
        leavesInst.setMatrixAt(i, dummy.matrix);
      }
      stageGroup.add(trunkInst, leavesInst);
    }

    // Distant Perimeter Mountains (All Biomes)
    const mtnColor =
      biome.scenery === 'snowpeaks'
        ? 0xe2e8f0
        : biome.scenery === 'mesas'
          ? 0x7c2d12
          : 0x1e293b;
    const mtnInst = new THREE.InstancedMesh(
      new THREE.ConeGeometry(44, 72, 6),
      new THREE.MeshStandardMaterial({ color: mtnColor, roughness: 0.95, flatShading: true }),
      28
    );
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const r = 375 + (i % 3) * 45;
      const sx = 1.0 + (i % 4) * 0.35;
      const sy = 0.8 + ((i * 7) % 5) * 0.25;
      dummy.position.set(Math.cos(a) * r + 50, 26 * sy, Math.sin(a) * r);
      dummy.scale.set(sx, sy, sx);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.updateMatrix();
      mtnInst.setMatrixAt(i, dummy.matrix);
    }
    stageGroup.add(mtnInst);

    // Trackside Floodlights
    const poleCount = 24;
    const poleInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.16, 0.22, 9, 8),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.3 }),
      poleCount
    );
    const bulbInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.4, 0.35, 0.6),
      new THREE.MeshStandardMaterial({
        color: biome.accentNeon,
        emissive: biome.accentNeon,
        emissiveIntensity: 2.2,
      }),
      poleCount
    );
    for (let i = 0; i < poleCount; i++) {
      const s = samples[Math.floor((i / poleCount) * sampleCount)];
      const side = i % 2 === 0 ? 1 : -1;
      const p = s.pos.clone().addScaledVector(s.right, side * (barrierOffset + 1.6));
      dummy.position.set(p.x, p.y + 4.5, p.z);
      dummy.scale.setScalar(1);
      dummy.lookAt(s.pos.x, p.y + 4.5, s.pos.z);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x, p.y + 9.0, p.z);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(i, dummy.matrix);
    }
    stageGroup.add(poleInst, bulbInst);
  };

  return {
    roadWidth,
    halfWidth,
    barrierOffset,
    sampleCount,
    get samples() {
      return samples;
    },
    buildStage,
    setStartLights,
    updateEnvironment,
    getClosestSample,
  };
}
