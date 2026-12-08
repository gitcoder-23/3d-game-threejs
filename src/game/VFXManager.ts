import * as THREE from 'three';
import type { CarPhysics } from './CarPhysics';

interface Particle {
  active: boolean;
  life: number;
  maxLife: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  grow: number;
  gravity: number;
  color: THREE.Color;
}

export interface VFXManager {
  emitDriftSmoke: (car: CarPhysics) => void;
  emitNitroFlame: (car: CarPhysics) => void;
  emitSparks: (origin: THREE.Vector3) => void;
  emitExplosion: (origin: THREE.Vector3) => void;
  emitConfetti: (origin: THREE.Vector3) => void;
  update: (dt: number) => void;
}

/**
 * Functional pooled InstancedMesh particle system for zero-GC 60fps VFX.
 */
export function createVFXManager(scene: THREE.Scene): VFXManager {
  const maxParticles = 280;
  const particles: Particle[] = [];
  let cursor = 0;

  const geo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, maxParticles);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;

  const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  const defaultColor = new THREE.Color(0xffffff);

  for (let i = 0; i < maxParticles; i++) {
    particles.push({
      active: false,
      life: 0,
      maxLife: 1,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      scale: 1,
      grow: 0,
      gravity: 0,
      color: new THREE.Color(0xffffff),
    });
    mesh.setMatrixAt(i, zeroMatrix);
    mesh.setColorAt(i, defaultColor);
  }
  scene.add(mesh);

  const dummy = new THREE.Object3D();

  const spawn = (
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    colorHex: number,
    scale: number,
    maxLife: number,
    grow = 0,
    gravity = 0
  ): void => {
    const p = particles[cursor];
    cursor = (cursor + 1) % maxParticles;

    p.active = true;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.scale = scale;
    p.grow = grow;
    p.gravity = gravity;
    p.color.setHex(colorHex);
  };

  const emitDriftSmoke = (car: CarPhysics): void => {
    const right = new THREE.Vector3(Math.cos(car.heading), 0, -Math.sin(car.heading));
    const back = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));

    for (const side of [-0.95, 0.95]) {
      const pos = car.position
        .clone()
        .addScaledVector(right, side)
        .addScaledVector(back, 1.35);
      pos.y += 0.25;

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 2.2,
        0.8 + Math.random() * 1.4,
        (Math.random() - 0.5) * 2.2
      );
      spawn(pos, vel, 0xdbeafe, 0.65, 0.45, 2.2, -0.5);
    }
  };

  const emitNitroFlame = (car: CarPhysics): void => {
    const right = new THREE.Vector3(Math.cos(car.heading), 0, -Math.sin(car.heading));
    const back = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));

    for (const side of [-0.42, 0.42]) {
      const pos = car.position
        .clone()
        .addScaledVector(right, side)
        .addScaledVector(back, 2.25);
      pos.y += 0.34;

      const vel = back.clone().multiplyScalar(10 + Math.random() * 6);
      vel.x += (Math.random() - 0.5) * 1.5;
      vel.y += (Math.random() - 0.5) * 1.0;

      const color = Math.random() > 0.4 ? 0x38bdf8 : 0xf97316;
      spawn(pos, vel, color, 0.72, 0.16, -2.5, 0);
    }
  };

  const emitSparks = (origin: THREE.Vector3): void => {
    for (let i = 0; i < 14; i++) {
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 14,
        2 + Math.random() * 7,
        (Math.random() - 0.5) * 14
      );
      const color = Math.random() > 0.5 ? 0xfacc15 : 0xf97316;
      spawn(origin, vel, color, 0.4, 0.35, -0.6, -18);
    }
  };

  const emitExplosion = (origin: THREE.Vector3): void => {
    const colors = [0xff2200, 0xf97316, 0xfacc15, 0xef4444];
    for (let i = 0; i < 32; i++) {
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 24,
        4 + Math.random() * 14,
        (Math.random() - 0.5) * 24
      );
      spawn(origin, vel, colors[i % colors.length], 0.95, 0.55, 1.5, -14);
    }
  };

  const emitConfetti = (origin: THREE.Vector3): void => {
    const colors = [0xef4444, 0x38bdf8, 0xfacc15, 0x22c55e, 0xa855f7];
    for (let i = 0; i < 36; i++) {
      const pos = origin
        .clone()
        .add(new THREE.Vector3((Math.random() - 0.5) * 6, 3 + Math.random() * 3, (Math.random() - 0.5) * 6));
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 8,
        4 + Math.random() * 6,
        (Math.random() - 0.5) * 8
      );
      spawn(pos, vel, colors[i % colors.length], 0.55, 1.8, 0, -6.5);
    }
  };

  const update = (dt: number): void => {
    let anyChanged = false;
    for (let i = 0; i < maxParticles; i++) {
      const p = particles[i];
      if (!p.active) continue;
      anyChanged = true;

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      p.vel.y += p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.scale = Math.max(0.05, p.scale + p.grow * dt);

      const s = p.scale * (p.life / p.maxLife);
      dummy.position.copy(p.pos);
      dummy.rotation.set(p.life * 4, p.life * 3, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();

      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, p.color);
    }

    if (anyChanged) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };

  return {
    emitDriftSmoke,
    emitNitroFlame,
    emitSparks,
    emitExplosion,
    emitConfetti,
    update,
  };
}
