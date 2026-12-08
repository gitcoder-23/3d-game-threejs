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

/**
 * Pure DataTexture asphalt generator (works identically on iOS, Android, and Web without HTMLCanvas).
 */
function createAsphaltDataTexture(): THREE.DataTexture {
  const w = 64;
  const h = 64;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const isEdge = x <= 2 || x >= w - 3;
      const isCenter = x >= 31 && x <= 32 && y % 16 < 8;
      if (isEdge || isCenter) {
        data[idx] = 235;
        data[idx + 1] = 240;
        data[idx + 2] = 248;
        data[idx + 3] = 255;
      } else {
        const grain = 26 + ((x * 13 + y * 29) % 16);
        data[idx] = grain;
        data[idx + 1] = grain + 3;
        data[idx + 2] = grain + 8;
        data[idx + 3] = 255;
      }
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 55);
  tex.needsUpdate = true;
  return tex;
}

function createCurbDataTexture(c1Hex: number, c2Hex: number): THREE.DataTexture {
  const w = 4;
  const h = 4;
  const data = new Uint8Array(w * h * 4);
  const c1 = new THREE.Color(c1Hex);
  const c2 = new THREE.Color(c2Hex);
  for (let y = 0; y < h; y++) {
    const col = y < 2 ? c1 : c2;
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      data[idx] = Math.round(col.r * 255);
      data[idx + 1] = Math.round(col.g * 255);
      data[idx + 2] = Math.round(col.b * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 140);
  tex.needsUpdate = true;
  return tex;
}

function createWaterDataTexture(): THREE.DataTexture {
  const w = 32;
  const h = 32;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const ripple = (x + y * 2) % 7 === 0;
      data[idx] = ripple ? 186 : 14;
      data[idx + 1] = ripple ? 230 : 165;
      data[idx + 2] = ripple ? 253 : 233;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 22);
  tex.needsUpdate = true;
  return tex;
}

export function createTrack(scene: THREE.Scene): Track {
  const roadWidth = 16;
  const halfWidth = roadWidth / 2;
  const barrierOffset = halfWidth + 2.6;
  const sampleCount = 420;

  let samples: TrackSample[] = [];
  let startLights: THREE.Mesh[] = [];
  let stageGroup = new THREE.Group();
  scene.add(stageGroup);

  const asphaltTex = createAsphaltDataTexture();
  const waterTex = createWaterDataTexture();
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
      for (let offset = -22; offset <= 22; offset++) {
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
    scene.remove(stageGroup);
    stageGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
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

    // Ground
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1400, 1400),
      new THREE.MeshStandardMaterial({ color: biome.groundColor, roughness: 0.9 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.15;
    stageGroup.add(ground);

    // Road Ribbon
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
      uvs.push(0, i / N, 1, i / N);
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
    stageGroup.add(
      new THREE.Mesh(
        roadGeo,
        new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.72, metalness: 0.12 })
      )
    );

    // Curbs & Barriers
    const curbMat = new THREE.MeshStandardMaterial({
      map: createCurbDataTexture(biome.curbPrimary, biome.curbSecondary),
      roughness: 0.6,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.7,
      roughness: 0.35,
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
      stageGroup.add(new THREE.Mesh(curbGeo, curbMat));

      const railGeo = new THREE.BufferGeometry();
      railGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
      railGeo.setIndex(rIdx);
      railGeo.computeVertexNormals();
      stageGroup.add(new THREE.Mesh(railGeo, railMat));
    }

    // Start/Finish Gantry
    const startSample = samples[0];
    const gantry = new THREE.Group();
    gantry.position.copy(startSample.pos);
    gantry.lookAt(startSample.pos.clone().add(startSample.tangent));

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7 });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.5, 1.1), pillarMat);
      p.position.set(side * (halfWidth + 1.8), 4.25, 0);
      gantry.add(p);
    }
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(roadWidth + 4.8, 1.8, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x0f172a })
    );
    beam.position.set(0, 8.2, 0);
    gantry.add(beam);

    const neon = new THREE.Mesh(
      new THREE.BoxGeometry(roadWidth + 4.2, 0.24, 1.45),
      new THREE.MeshStandardMaterial({
        color: biome.accentNeon,
        emissive: biome.accentNeon,
        emissiveIntensity: 2.4,
      })
    );
    neon.position.set(0, 9.0, 0);
    gantry.add(neon);

    const lightGeo = new THREE.SphereGeometry(0.42, 12, 12);
    for (let i = -1; i <= 1; i++) {
      const lMesh = new THREE.Mesh(lightGeo, new THREE.MeshStandardMaterial({ color: 0x334155 }));
      lMesh.position.set(i * 1.8, 7.9, 0.75);
      gantry.add(lMesh);
      startLights.push(lMesh);
    }
    stageGroup.add(gantry);

    // Scenery + River + Clouds
    buildScenery(biome);
    buildRiverStream(biome);
    buildSkyClouds();
  };

  const buildScenery = (biome: BiomeTheme): void => {
    const dummy = new THREE.Object3D();
    const safePositions: Array<{ x: number; z: number; scale: number }> = [];
    for (let i = 0; i < 240; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 34 + Math.random() * 300;
      const x = Math.cos(angle) * radius + 45;
      const z = Math.sin(angle) * radius;
      if (getClosestSample(new THREE.Vector3(x, 0, z)).dist > barrierOffset + 8) {
        safePositions.push({ x, z, scale: 0.8 + Math.random() * 1.2 });
      }
    }

    if (biome.scenery === 'skyscrapers' || biome.scenery === 'arena') {
      const count = Math.min(140, safePositions.length);
      const bInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(8, 28, 8),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6 }),
        count
      );
      const trimInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(8.2, 1.2, 8.2),
        new THREE.MeshStandardMaterial({
          color: biome.accentNeon,
          emissive: biome.accentNeon,
          emissiveIntensity: 2.2,
        }),
        count
      );
      for (let i = 0; i < count; i++) {
        const p = safePositions[i];
        const h = 0.6 + (i % 5) * 0.45;
        dummy.position.set(p.x, 14 * h, p.z);
        dummy.scale.set(p.scale * 0.8, h, p.scale * 0.8);
        dummy.updateMatrix();
        bInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, 26 * h, p.z);
        dummy.scale.set(p.scale * 0.8, 1, p.scale * 0.8);
        dummy.updateMatrix();
        trimInst.setMatrixAt(i, dummy.matrix);
      }
      stageGroup.add(bInst, trimInst);
    } else if (biome.scenery === 'mesas' || biome.scenery === 'magma') {
      const count = Math.min(130, safePositions.length);
      const rockInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(3.5, 6.5, 16, 6),
        new THREE.MeshStandardMaterial({
          color: biome.scenery === 'mesas' ? 0x9a3412 : 0x292524,
          flatShading: true,
        }),
        count
      );
      for (let i = 0; i < count; i++) {
        const p = safePositions[i];
        const h = 0.5 + (i % 4) * 0.55;
        dummy.position.set(p.x, 7 * h, p.z);
        dummy.scale.set(p.scale, h, p.scale);
        dummy.updateMatrix();
        rockInst.setMatrixAt(i, dummy.matrix);
      }
      stageGroup.add(rockInst);
    } else {
      const count = Math.min(180, safePositions.length);
      const trunkInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.35, 0.5, 2.4, 6),
        new THREE.MeshStandardMaterial({ color: 0x4a3525 }),
        count
      );
      const leafColor =
        biome.scenery === 'snowpeaks' ? 0xcffafe : biome.scenery === 'coastal' ? 0x16a34a : 0x1b4332;
      const leavesInst = new THREE.InstancedMesh(
        new THREE.ConeGeometry(2.5, 7.6, 6),
        new THREE.MeshStandardMaterial({ color: leafColor }),
        count
      );
      for (let i = 0; i < count; i++) {
        const p = safePositions[i];
        dummy.position.set(p.x, 1.2 * p.scale, p.z);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(p.x, 5.2 * p.scale, p.z);
        dummy.updateMatrix();
        leavesInst.setMatrixAt(i, dummy.matrix);
      }
      stageGroup.add(trunkInst, leavesInst);
    }
  };

  const buildRiverStream = (biome: BiomeTheme): void => {
    const riverCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-300, -0.04, -120),
      new THREE.Vector3(-120, -0.04, -60),
      new THREE.Vector3(60, -0.04, -30),
      new THREE.Vector3(240, -0.04, 25),
      new THREE.Vector3(360, -0.04, 110),
    ]);
    const segs = 80;
    const rPos: number[] = [];
    const rUvs: number[] = [];
    const rIdx: number[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = riverCurve.getPointAt(t);
      const tan = riverCurve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      const l = p.clone().addScaledVector(right, -9);
      const r = p.clone().addScaledVector(right, 9);
      rPos.push(l.x, l.y, l.z, r.x, r.y, r.z);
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
    const riverColor = biome.id === 'volcano' ? 0xf97316 : biome.id === 'glacier' ? 0x7dd3fc : 0x0ea5e9;
    stageGroup.add(
      new THREE.Mesh(
        rGeo,
        new THREE.MeshStandardMaterial({
          map: waterTex,
          color: riverColor,
          emissive: biome.id === 'volcano' ? 0xea580c : 0x0369a1,
          emissiveIntensity: biome.id === 'volcano' ? 1.1 : 0.25,
        })
      )
    );
  };

  const buildSkyClouds = (): void => {
    const cloudCount = 26;
    cloudMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(12, 7, 5),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.38 }),
      cloudCount
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < cloudCount; i++) {
      const a = (i / cloudCount) * Math.PI * 2;
      const r = 140 + (i % 4) * 55;
      dummy.position.set(Math.cos(a) * r + 40, 56 + (i % 3) * 14, Math.sin(a) * r);
      dummy.scale.set(1.8 + (i % 3) * 0.6, 0.55, 1.1);
      dummy.updateMatrix();
      cloudMesh.setMatrixAt(i, dummy.matrix);
    }
    stageGroup.add(cloudMesh);
  };

  const updateEnvironment = (dt: number): void => {
    waterTex.offset.y -= dt * 0.35;
    if (cloudMesh) {
      cloudOffset += dt * 0.012;
      cloudMesh.rotation.y = cloudOffset;
    }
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
