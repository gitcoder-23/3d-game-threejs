import * as THREE from 'three';
import type { BombSpec, GunSpec } from '../types/game';
import type { AudioManager } from '../core/AudioManager';
import type { CarPhysics } from './CarPhysics';
import type { VFXManager } from './VFXManager';

export type ProjectileKind = 'player_gun' | 'player_bomb' | 'boss_gun' | 'boss_fire';

interface Projectile {
  active: boolean;
  kind: ProjectileKind;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  radius: number;
  scale: number;
  color: THREE.Color;
}

export interface WeaponManager {
  firePlayerGun: (car: CarPhysics, gun: GunSpec) => void;
  firePlayerBomb: (car: CarPhysics, bomb: BombSpec) => void;
  fireBossGun: (boss: CarPhysics, target: CarPhysics, stagePower?: number) => void;
  fireBossFireball: (boss: CarPhysics, target: CarPhysics, stagePower?: number) => void;
  clear: () => void;
  update: (
    dt: number,
    player: CarPhysics,
    boss: CarPhysics | null,
    onPlayerHit: (damage: number) => void,
    onBossHit: (damage: number) => void
  ) => void;
}

/**
 * Functional pooled projectile & combat weapon system for Player (Gun + Bomb)
 * and Dracula Boss (Crimson Cannons + Fireballs).
 */
export function createWeaponManager(
  scene: THREE.Scene,
  vfx: VFXManager,
  audio: AudioManager
): WeaponManager {
  const maxProjectiles = 120;
  const pool: Projectile[] = [];
  let cursor = 0;

  const geo = new THREE.SphereGeometry(0.32, 10, 10);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geo, mat, maxProjectiles);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;

  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  const defaultColor = new THREE.Color(0xffffff);

  for (let i = 0; i < maxProjectiles; i++) {
    pool.push({
      active: false,
      kind: 'player_gun',
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      life: 0,
      damage: 0,
      radius: 1.5,
      scale: 1,
      color: new THREE.Color(0xffffff),
    });
    mesh.setMatrixAt(i, zeroMat);
    mesh.setColorAt(i, defaultColor);
  }
  scene.add(mesh);

  const dummy = new THREE.Object3D();

  const spawn = (
    kind: ProjectileKind,
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    life: number,
    damage: number,
    radius: number,
    scale: number,
    colorHex: number
  ): void => {
    const p = pool[cursor];
    cursor = (cursor + 1) % maxProjectiles;

    p.active = true;
    p.kind = kind;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.life = life;
    p.damage = damage;
    p.radius = radius;
    p.scale = scale;
    p.color.setHex(colorHex);
  };

  const firePlayerGun = (car: CarPhysics, gun: GunSpec): void => {
    const forward = new THREE.Vector3(-Math.sin(car.heading), 0, -Math.cos(car.heading));
    const right = new THREE.Vector3(Math.cos(car.heading), 0, -Math.sin(car.heading));
    const speed = Math.max(60, Math.abs(car.forwardSpeed) + 88);

    const offsets =
      gun.barrels === 1 ? [0] : gun.barrels === 2 ? [-0.55, 0.55] : [-0.68, 0, 0.68];

    for (const side of offsets) {
      const origin = car.position
        .clone()
        .addScaledVector(forward, 2.3)
        .addScaledVector(right, side);
      origin.y += 0.72;
      spawn(
        'player_gun',
        origin,
        forward.clone().multiplyScalar(speed),
        1.4,
        gun.damage,
        2.6,
        gun.scale,
        gun.color
      );
    }
    audio.playGunshot(false);
  };

  const firePlayerBomb = (car: CarPhysics, bomb: BombSpec): void => {
    const forward = new THREE.Vector3(-Math.sin(car.heading), 0, -Math.cos(car.heading));
    const origin = car.position.clone().addScaledVector(forward, 2.6);
    origin.y += 0.9;

    const speed = Math.max(45, Math.abs(car.forwardSpeed) + 46);
    spawn(
      'player_bomb',
      origin,
      forward.clone().multiplyScalar(speed),
      2.2,
      bomb.damage,
      bomb.radius,
      1.85,
      bomb.color
    );
    audio.playGunshot(false);
  };

  const fireBossGun = (boss: CarPhysics, target: CarPhysics, stagePower = 1): void => {
    const dir = target.position.clone().sub(boss.position);
    dir.y = 0;
    if (dir.lengthSq() < 0.01) return;
    dir.normalize();

    const origin = boss.position.clone().addScaledVector(dir, 2.4);
    origin.y += 1.25;
    const dmg = Math.round(6 + stagePower * 0.7);
    spawn('boss_gun', origin, dir.multiplyScalar(78 + stagePower * 0.6), 1.6, dmg, 2.2, 0.9, 0xff0033);
    audio.playGunshot(true);
  };

  const fireBossFireball = (boss: CarPhysics, target: CarPhysics, stagePower = 1): void => {
    const dir = target.position.clone().sub(boss.position);
    dir.y = 0;
    if (dir.lengthSq() < 0.01) return;
    dir.normalize();

    const origin = boss.position.clone().addScaledVector(dir, 2.6);
    origin.y += 0.95;
    const dmg = Math.round(14 + stagePower * 1.1);
    spawn('boss_fire', origin, dir.multiplyScalar(58 + stagePower * 0.5), 2.2, dmg, 2.8, 1.9, 0xf97316);
    audio.playGunshot(true);
  };

  const clear = (): void => {
    for (let i = 0; i < maxProjectiles; i++) {
      pool[i].active = false;
      mesh.setMatrixAt(i, zeroMat);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  const update = (
    dt: number,
    player: CarPhysics,
    boss: CarPhysics | null,
    onPlayerHit: (damage: number) => void,
    onBossHit: (damage: number) => void
  ): void => {
    let anyChanged = false;

    for (let i = 0; i < maxProjectiles; i++) {
      const p = pool[i];
      if (!p.active) continue;
      anyChanged = true;

      p.life -= dt;
      if (p.life <= 0) {
        if (p.kind === 'player_bomb') {
          vfx.emitExplosion(p.pos);
          audio.playExplosion();
        }
        p.active = false;
        mesh.setMatrixAt(i, zeroMat);
        continue;
      }

      p.pos.addScaledVector(p.vel, dt);

      // Hit checks
      if ((p.kind === 'player_gun' || p.kind === 'player_bomb') && boss) {
        const dx = p.pos.x - boss.position.x;
        const dz = p.pos.z - boss.position.z;
        if (dx * dx + dz * dz < p.radius * p.radius) {
          p.active = false;
          mesh.setMatrixAt(i, zeroMat);
          if (p.kind === 'player_bomb') {
            vfx.emitExplosion(p.pos);
            audio.playExplosion();
          } else {
            vfx.emitSparks(p.pos);
          }
          onBossHit(p.damage);
          continue;
        }
      }

      if (p.kind === 'boss_gun' || p.kind === 'boss_fire') {
        const dx = p.pos.x - player.position.x;
        const dz = p.pos.z - player.position.z;
        if (dx * dx + dz * dz < p.radius * p.radius) {
          p.active = false;
          mesh.setMatrixAt(i, zeroMat);
          if (p.kind === 'boss_fire') {
            vfx.emitExplosion(p.pos);
            audio.playExplosion();
          } else {
            vfx.emitSparks(p.pos);
          }
          onPlayerHit(p.damage);
          continue;
        }
      }

      dummy.position.copy(p.pos);
      dummy.scale.setScalar(p.scale);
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
    firePlayerGun,
    firePlayerBomb,
    fireBossGun,
    fireBossFireball,
    clear,
    update,
  };
}
