import * as THREE from 'three';
import type { BiomeTheme, BombSpec, GunSpec, WeatherKind } from '../types/game';
import type { CarPhysics } from './carPhysics';
import type { Track } from './trackBuilder';

// ─── VFX MANAGER ────────────────────────────────────────────────────────────────
export interface VFXManager {
  emitDriftSmoke: (car: CarPhysics) => void;
  emitNitroFlame: (car: CarPhysics) => void;
  emitSparks: (origin: THREE.Vector3) => void;
  emitExplosion: (origin: THREE.Vector3) => void;
  emitConfetti: (origin: THREE.Vector3) => void;
  update: (dt: number) => void;
}

export function createVFXManager(scene: THREE.Scene): VFXManager {
  const maxParticles = 220;
  const particles = Array.from({ length: maxParticles }, () => ({
    active: false,
    life: 0,
    maxLife: 1,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    scale: 1,
    grow: 0,
    gravity: 0,
    color: new THREE.Color(0xffffff),
  }));
  let cursor = 0;

  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.28, 0.28, 0.28),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }),
    maxParticles
  );
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < maxParticles; i++) {
    mesh.setMatrixAt(i, zeroMat);
    mesh.setColorAt(i, new THREE.Color(0xffffff));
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

  return {
    emitDriftSmoke: (car) => {
      const right = new THREE.Vector3(Math.cos(car.heading), 0, -Math.sin(car.heading));
      const back = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
      for (const side of [-0.95, 0.95]) {
        const pos = car.position.clone().addScaledVector(right, side).addScaledVector(back, 1.35);
        pos.y += 0.25;
        spawn(pos, new THREE.Vector3((Math.random() - 0.5) * 2, 1.2, (Math.random() - 0.5) * 2), 0xdbeafe, 0.65, 0.45, 2.0, -0.5);
      }
    },
    emitNitroFlame: (car) => {
      const right = new THREE.Vector3(Math.cos(car.heading), 0, -Math.sin(car.heading));
      const back = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
      for (const side of [-0.42, 0.42]) {
        const pos = car.position.clone().addScaledVector(right, side).addScaledVector(back, 2.25);
        pos.y += 0.34;
        spawn(pos, back.clone().multiplyScalar(12), Math.random() > 0.4 ? 0x38bdf8 : 0xf97316, 0.72, 0.16, -2.5, 0);
      }
    },
    emitSparks: (origin) => {
      for (let i = 0; i < 12; i++) {
        spawn(origin, new THREE.Vector3((Math.random() - 0.5) * 14, 3 + Math.random() * 6, (Math.random() - 0.5) * 14), 0xfacc15, 0.4, 0.35, -0.6, -18);
      }
    },
    emitExplosion: (origin) => {
      const colors = [0xff2200, 0xf97316, 0xfacc15, 0xef4444];
      for (let i = 0; i < 28; i++) {
        spawn(origin, new THREE.Vector3((Math.random() - 0.5) * 22, 4 + Math.random() * 12, (Math.random() - 0.5) * 22), colors[i % colors.length], 0.95, 0.55, 1.5, -14);
      }
    },
    emitConfetti: (origin) => {
      const colors = [0xef4444, 0x38bdf8, 0xfacc15, 0x22c55e, 0xa855f7];
      for (let i = 0; i < 30; i++) {
        const pos = origin.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 3 + Math.random() * 3, (Math.random() - 0.5) * 6));
        spawn(pos, new THREE.Vector3((Math.random() - 0.5) * 8, 5 + Math.random() * 5, (Math.random() - 0.5) * 8), colors[i % colors.length], 0.55, 1.8, 0, -6.5);
      }
    },
    update: (dt) => {
      let changed = false;
      for (let i = 0; i < maxParticles; i++) {
        const p = particles[i];
        if (!p.active) continue;
        changed = true;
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
      if (changed) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}

// ─── WEATHER MANAGER ────────────────────────────────────────────────────────────
const WEATHER_SEQ: WeatherKind[] = ['clear', 'rain', 'snow', 'breeze'];

export function createWeatherManager(scene: THREE.Scene) {
  const count = 320;
  const area = 90;
  const height = 40;
  const particles = Array.from({ length: count }, () => ({
    x: (Math.random() - 0.5) * area,
    y: Math.random() * height,
    z: (Math.random() - 0.5) * area,
    phase: Math.random() * Math.PI * 2,
  }));

  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.14, 0.14, 0.14),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 }),
    count
  );
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);

  let currentWeather: WeatherKind = 'clear';
  let seqIdx = 0;
  let timer = 16;
  let currentBiome: BiomeTheme | null = null;
  const dummy = new THREE.Object3D();

  const applyTint = (): void => {
    const fog = scene.fog as THREE.FogExp2 | null;
    if (!fog || !currentBiome) return;
    if (currentWeather === 'rain') {
      fog.color.setHex(0x0f172a);
      fog.density = currentBiome.fogDensity * 1.45;
    } else if (currentWeather === 'snow') {
      fog.color.setHex(0xcbd5e1);
      fog.density = currentBiome.fogDensity * 1.35;
    } else {
      fog.color.setHex(currentBiome.fogColor);
      fog.density = currentBiome.fogDensity;
    }
  };

  return {
    get currentWeather() {
      return currentWeather;
    },
    setBiome: (biome: BiomeTheme) => {
      currentBiome = biome;
      seqIdx = biome.id === 'glacier' ? 2 : 0;
      currentWeather = WEATHER_SEQ[seqIdx];
      timer = 15;
      applyTint();
    },
    update: (dt: number, anchor: THREE.Vector3, isRacing: boolean) => {
      if (isRacing) {
        timer -= dt;
        if (timer <= 0) {
          seqIdx = (seqIdx + 1) % WEATHER_SEQ.length;
          currentWeather = WEATHER_SEQ[seqIdx];
          timer = 16;
          applyTint();
        }
      }

      for (let i = 0; i < count; i++) {
        const p = particles[i];
        if (currentWeather === 'clear') {
          if (i > 40) {
            dummy.scale.set(0, 0, 0);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
            continue;
          }
          p.phase += dt * 1.5;
          dummy.position.set(anchor.x + p.x, anchor.y + (p.y % 14), anchor.z + p.z);
          dummy.scale.setScalar(0.9);
          mesh.setColorAt(i, new THREE.Color(0xfef08a));
        } else if (currentWeather === 'rain') {
          p.x -= 4 * dt;
          p.y -= 36 * dt;
          if (p.y < -1) p.y = height;
          dummy.position.set(anchor.x + p.x, anchor.y + p.y, anchor.z + p.z);
          dummy.scale.set(0.35, 8.0, 0.35);
          mesh.setColorAt(i, new THREE.Color(0x93c5fd));
        } else if (currentWeather === 'snow') {
          p.phase += dt * 2;
          p.x += Math.sin(p.phase) * 2.5 * dt;
          p.y -= 7.5 * dt;
          if (p.y < -1) p.y = height;
          dummy.position.set(anchor.x + p.x, anchor.y + p.y, anchor.z + p.z);
          dummy.scale.setScalar(1.35);
          mesh.setColorAt(i, new THREE.Color(0xf8fafc));
        } else {
          p.phase += dt * 3;
          p.x += 4.5 * dt;
          p.y -= 4.2 * dt;
          if (p.y < -1) p.y = height * 0.75;
          if (p.x > area * 0.5) p.x = -area * 0.5;
          dummy.position.set(anchor.x + p.x, anchor.y + p.y, anchor.z + p.z);
          dummy.scale.set(1.7, 0.45, 1.2);
          mesh.setColorAt(i, new THREE.Color(0xfbbf24));
        }
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}

// ─── COIN MANAGER ───────────────────────────────────────────────────────────────
export function createCoinManager(scene: THREE.Scene, track: Track, vfx: VFXManager) {
  const coinCount = 28;
  const coins = Array.from({ length: coinCount }, (_, i) => ({
    active: false,
    pos: new THREE.Vector3(),
    phase: (i / coinCount) * Math.PI * 2,
    respawn: 0,
  }));

  const geo = new THREE.CylinderGeometry(0.75, 0.75, 0.18, 16);
  geo.rotateX(Math.PI / 2);
  const mesh = new THREE.InstancedMesh(
    geo,
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.65, metalness: 0.8 }),
    coinCount
  );
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const dummy = new THREE.Object3D();
  let elapsed = 0;

  return {
    spawnOnTrack: () => {
      const N = track.sampleCount;
      if (N === 0) return;
      for (let i = 0; i < coinCount; i++) {
        const sIdx = Math.floor(((i + 1) / (coinCount + 1)) * (N - 14)) + 6;
        const s = track.samples[sIdx % N];
        const lat = Math.sin(i * 1.7) * (track.halfWidth * 0.55);
        coins[i].active = true;
        coins[i].respawn = 0;
        coins[i].pos.copy(s.pos).addScaledVector(s.right, lat);
        coins[i].pos.y += 1.05;
      }
    },
    update: (dt: number, player: CarPhysics, onCollect: (amt: number) => void) => {
      elapsed += dt;
      for (let i = 0; i < coinCount; i++) {
        const c = coins[i];
        if (!c.active) {
          c.respawn -= dt;
          if (c.respawn <= 0) c.active = true;
          else {
            dummy.scale.set(0, 0, 0);
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
            continue;
          }
        }
        const dx = player.position.x - c.pos.x;
        const dz = player.position.z - c.pos.z;
        if (dx * dx + dz * dz < 8.4) {
          c.active = false;
          c.respawn = 18;
          vfx.emitSparks(c.pos);
          onCollect(25);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        dummy.position.set(c.pos.x, c.pos.y + Math.sin(elapsed * 3.4 + c.phase) * 0.28, c.pos.z);
        dummy.rotation.set(0, elapsed * 3.2 + c.phase, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ─── WEAPON MANAGER ─────────────────────────────────────────────────────────────
export function createWeaponManager(scene: THREE.Scene, vfx: VFXManager) {
  const maxProj = 100;
  const pool = Array.from({ length: maxProj }, () => ({
    active: false,
    kind: 'player_gun' as 'player_gun' | 'player_bomb' | 'boss_gun' | 'boss_fire',
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    life: 0,
    damage: 0,
    radius: 2,
    scale: 1,
    color: new THREE.Color(0xffffff),
  }));
  let cursor = 0;

  const mesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.32, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    maxProj
  );
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < maxProj; i++) {
    mesh.setMatrixAt(i, zeroMat);
    mesh.setColorAt(i, new THREE.Color(0xffffff));
  }
  scene.add(mesh);
  const dummy = new THREE.Object3D();

  const spawn = (
    kind: 'player_gun' | 'player_bomb' | 'boss_gun' | 'boss_fire',
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    life: number,
    damage: number,
    radius: number,
    scale: number,
    colorHex: number
  ): void => {
    const p = pool[cursor];
    cursor = (cursor + 1) % maxProj;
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

  return {
    firePlayerGun: (car: CarPhysics, gun: GunSpec) => {
      const fwd = new THREE.Vector3(-Math.sin(car.heading), 0, -Math.cos(car.heading));
      const right = new THREE.Vector3(Math.cos(car.heading), 0, -Math.sin(car.heading));
      const speed = Math.max(60, Math.abs(car.forwardSpeed) + 88);
      const offsets = gun.barrels === 1 ? [0] : gun.barrels === 2 ? [-0.55, 0.55] : [-0.68, 0, 0.68];
      for (const side of offsets) {
        const origin = car.position.clone().addScaledVector(fwd, 2.3).addScaledVector(right, side);
        origin.y += 0.72;
        spawn('player_gun', origin, fwd.clone().multiplyScalar(speed), 1.4, gun.damage, 2.6, gun.scale, gun.color);
      }
    },
    firePlayerBomb: (car: CarPhysics, bomb: BombSpec) => {
      const fwd = new THREE.Vector3(-Math.sin(car.heading), 0, -Math.cos(car.heading));
      const origin = car.position.clone().addScaledVector(fwd, 2.6);
      origin.y += 0.9;
      spawn('player_bomb', origin, fwd.clone().multiplyScalar(Math.max(45, Math.abs(car.forwardSpeed) + 46)), 2.2, bomb.damage, bomb.radius, 1.85, bomb.color);
    },
    fireBossGun: (boss: CarPhysics, target: CarPhysics, stagePower = 1) => {
      const dir = target.position.clone().sub(boss.position);
      dir.y = 0;
      if (dir.lengthSq() < 0.01) return;
      dir.normalize();
      const origin = boss.position.clone().addScaledVector(dir, 2.4);
      origin.y += 1.25;
      spawn('boss_gun', origin, dir.multiplyScalar(78 + stagePower * 0.6), 1.6, Math.round(6 + stagePower * 0.7), 2.2, 0.9, 0xff0033);
    },
    fireBossFireball: (boss: CarPhysics, target: CarPhysics, stagePower = 1) => {
      const dir = target.position.clone().sub(boss.position);
      dir.y = 0;
      if (dir.lengthSq() < 0.01) return;
      dir.normalize();
      const origin = boss.position.clone().addScaledVector(dir, 2.6);
      origin.y += 0.95;
      spawn('boss_fire', origin, dir.multiplyScalar(58 + stagePower * 0.5), 2.2, Math.round(14 + stagePower * 1.1), 2.8, 1.9, 0xf97316);
    },
    clear: () => {
      for (let i = 0; i < maxProj; i++) {
        pool[i].active = false;
        mesh.setMatrixAt(i, zeroMat);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    update: (
      dt: number,
      player: CarPhysics,
      boss: CarPhysics | null,
      onPlayerHit: (dmg: number) => void,
      onBossHit: (dmg: number) => void
    ) => {
      let changed = false;
      for (let i = 0; i < maxProj; i++) {
        const p = pool[i];
        if (!p.active) continue;
        changed = true;
        p.life -= dt;
        if (p.life <= 0) {
          if (p.kind === 'player_bomb') vfx.emitExplosion(p.pos);
          p.active = false;
          mesh.setMatrixAt(i, zeroMat);
          continue;
        }
        p.pos.addScaledVector(p.vel, dt);

        if ((p.kind === 'player_gun' || p.kind === 'player_bomb') && boss) {
          const dx = p.pos.x - boss.position.x;
          const dz = p.pos.z - boss.position.z;
          if (dx * dx + dz * dz < p.radius * p.radius) {
            p.active = false;
            mesh.setMatrixAt(i, zeroMat);
            if (p.kind === 'player_bomb') vfx.emitExplosion(p.pos);
            else vfx.emitSparks(p.pos);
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
            if (p.kind === 'boss_fire') vfx.emitExplosion(p.pos);
            else vfx.emitSparks(p.pos);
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
      if (changed) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}
