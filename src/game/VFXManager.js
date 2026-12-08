import * as THREE from 'three';

/**
 * Pooled 3D particle system using a single InstancedMesh for zero-GC,
 * 60fps-locked tire smoke, nitro flames, collision sparks, and finish confetti.
 */
export class VFXManager {
  /**
   * @param {THREE.Scene} scene
   */
  constructor(scene) {
    this.maxParticles = 280;
    this.particles = [];
    this.cursor = 0;

    const geo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
    });

    this.mesh = new THREE.InstancedMesh(geo, mat, this.maxParticles);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    const defaultColor = new THREE.Color(0xffffff);

    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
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
      this.mesh.setMatrixAt(i, zeroMatrix);
      this.mesh.setColorAt(i, defaultColor);
    }

    scene.add(this.mesh);
    this._dummy = new THREE.Object3D();
  }

  /**
   * Spawn a single pooled particle.
   */
  _spawn(pos, vel, colorHex, scale, maxLife, grow = 0, gravity = 0) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxParticles;

    p.active = true;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.scale = scale;
    p.grow = grow;
    p.gravity = gravity;
    p.color.setHex(colorHex);
  }

  /**
   * Emit tire drift smoke behind rear wheels.
   * @param {import('./CarPhysics.js').CarPhysics} car
   */
  emitDriftSmoke(car) {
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
      this._spawn(pos, vel, 0xdbeafe, 0.65, 0.45, 2.2, -0.5);
    }
  }

  /**
   * Emit twin nitro exhaust flames.
   * @param {import('./CarPhysics.js').CarPhysics} car
   */
  emitNitroFlame(car) {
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
      this._spawn(pos, vel, color, 0.72, 0.16, -2.5, 0);
    }
  }

  /**
   * Emit collision sparks at impact point.
   * @param {THREE.Vector3} origin
   */
  emitSparks(origin) {
    for (let i = 0; i < 14; i++) {
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 14,
        2 + Math.random() * 7,
        (Math.random() - 0.5) * 14
      );
      const color = Math.random() > 0.5 ? 0xfacc15 : 0xf97316;
      this._spawn(origin, vel, color, 0.4, 0.35, -0.6, -18);
    }
  }

  /**
   * Emit celebratory confetti around the car on race finish.
   * @param {THREE.Vector3} origin
   */
  emitConfetti(origin) {
    const colors = [0xef4444, 0x38bdf8, 0xfacc15, 0x22c55e, 0xa855f7];
    for (let i = 0; i < 36; i++) {
      const pos = origin.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 3 + Math.random() * 3, (Math.random() - 0.5) * 6));
      const vel = new THREE.Vector3((Math.random() - 0.5) * 8, 4 + Math.random() * 6, (Math.random() - 0.5) * 8);
      const col = colors[i % colors.length];
      this._spawn(pos, vel, col, 0.55, 1.8, 0, -6.5);
    }
  }

  /**
   * Update all active particles.
   * @param {number} dt
   */
  update(dt) {
    let anyChanged = false;

    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.scale.set(0, 0, 0);
        this._dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }

      p.vel.y += p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.scale = Math.max(0.05, p.scale + p.grow * dt);

      const lifeRatio = p.life / p.maxLife;
      const s = p.scale * lifeRatio;

      this._dummy.position.copy(p.pos);
      this._dummy.rotation.set(p.life * 4, p.life * 3, 0);
      this._dummy.scale.set(s, s, s);
      this._dummy.updateMatrix();

      this.mesh.setMatrixAt(i, this._dummy.matrix);
      this.mesh.setColorAt(i, p.color);
    }

    if (anyChanged) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
  }
}
