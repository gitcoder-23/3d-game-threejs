import * as THREE from 'three';
import type { AudioManager } from '../core/AudioManager';
import type { Track } from './TrackBuilder';
import type { CarPhysics } from './CarPhysics';
import type { VFXManager } from './VFXManager';

interface CoinItem {
  active: boolean;
  pos: THREE.Vector3;
  phase: number;
  respawnTimer: number;
}

export interface CoinManager {
  spawnOnTrack: () => void;
  update: (dt: number, player: CarPhysics, onCollect: (amount: number) => void) => void;
}

/**
 * Functional 3D floating & spinning coin manager along the race track.
 * Uses a single InstancedMesh for 60fps performance.
 */
export function createCoinManager(
  scene: THREE.Scene,
  track: Track,
  vfx: VFXManager,
  audio: AudioManager
): CoinManager {
  const coinCount = 32;
  const coins: CoinItem[] = [];

  const geo = new THREE.CylinderGeometry(0.75, 0.75, 0.18, 18);
  geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.65,
    metalness: 0.85,
    roughness: 0.18,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, coinCount);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const dummy = new THREE.Object3D();
  let elapsed = 0;

  for (let i = 0; i < coinCount; i++) {
    coins.push({
      active: false,
      pos: new THREE.Vector3(),
      phase: (i / coinCount) * Math.PI * 2,
      respawnTimer: 0,
    });
  }

  const spawnOnTrack = (): void => {
    const N = track.sampleCount;
    if (N === 0) return;

    for (let i = 0; i < coinCount; i++) {
      // Spread coins evenly around the circuit, skipping very start line
      const sampleIdx = Math.floor(((i + 1) / (coinCount + 1)) * (N - 14)) + 6;
      const s = track.samples[sampleIdx % N];
      const lateral = Math.sin(i * 1.7) * (track.halfWidth * 0.55);

      const c = coins[i];
      c.active = true;
      c.respawnTimer = 0;
      c.pos.copy(s.pos).addScaledVector(s.right, lateral);
      c.pos.y += 1.05;
    }
  };

  const update = (dt: number, player: CarPhysics, onCollect: (amount: number) => void): void => {
    elapsed += dt;
    const pickupRadiusSq = 2.9 * 2.9;

    for (let i = 0; i < coinCount; i++) {
      const c = coins[i];

      if (!c.active) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.active = true;
        } else {
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
      }

      // Check player pickup
      const dx = player.position.x - c.pos.x;
      const dz = player.position.z - c.pos.z;
      if (dx * dx + dz * dz < pickupRadiusSq) {
        c.active = false;
        c.respawnTimer = 18; // Respawn for next lap
        vfx.emitSparks(c.pos);
        audio.playCoinPickup();
        onCollect(25);

        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      // Float & spin animation
      const bobY = Math.sin(elapsed * 3.4 + c.phase) * 0.28;
      dummy.position.set(c.pos.x, c.pos.y + bobY, c.pos.z);
      dummy.rotation.set(0, elapsed * 3.2 + c.phase, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
  };

  return {
    spawnOnTrack,
    update,
  };
}
