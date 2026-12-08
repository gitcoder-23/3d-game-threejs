import * as THREE from 'three';

/**
 * Smooth spring-damped camera controller supporting Chase, Hood, and Menu Showcase modes,
 * with dynamic FOV kick during nitro and high-speed driving.
 */
export class CameraController {
  /**
   * @param {THREE.PerspectiveCamera} camera
   */
  constructor(camera) {
    this.camera = camera;
    /** @type {'CHASE'|'HOOD'|'SHOWCASE'} */
    this.mode = 'CHASE';
    this.showcaseAngle = 0;

    this.currentPos = new THREE.Vector3();
    this.currentLookAt = new THREE.Vector3();
    this.initialized = false;
  }

  /**
   * Cycle between Chase and Hood camera during race.
   * @returns {'CHASE'|'HOOD'}
   */
  cycleRaceMode() {
    this.mode = this.mode === 'CHASE' ? 'HOOD' : 'CHASE';
    return this.mode;
  }

  /**
   * Snap camera immediately (used on race start/reset).
   * @param {import('./CarPhysics.js').CarPhysics} target
   */
  snapTo(target) {
    const forward = new THREE.Vector3(-Math.sin(target.heading), 0, -Math.cos(target.heading));
    this.currentPos.copy(target.position).addScaledVector(forward, -8.5).add(new THREE.Vector3(0, 3.8, 0));
    this.currentLookAt.copy(target.position).addScaledVector(forward, 10);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
    this.initialized = true;
  }

  /**
   * Update camera transform and dynamic FOV.
   * @param {number} dt
   * @param {import('./CarPhysics.js').CarPhysics} target
   */
  update(dt, target) {
    if (!this.initialized) {
      this.snapTo(target);
    }

    const forward = new THREE.Vector3(-Math.sin(target.heading), 0, -Math.cos(target.heading));

    if (this.mode === 'SHOWCASE') {
      this.showcaseAngle += dt * 0.38;
      const radius = 6.6;
      const desiredPos = new THREE.Vector3(
        target.position.x + Math.cos(this.showcaseAngle) * radius,
        target.position.y + 2.35,
        target.position.z + Math.sin(this.showcaseAngle) * radius
      );
      this.currentPos.lerp(desiredPos, Math.min(1, 6 * dt));
      this.currentLookAt.lerp(
        new THREE.Vector3(target.position.x, target.position.y + 0.7, target.position.z),
        Math.min(1, 8 * dt)
      );
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLookAt);
      this._updateFov(52, dt);
      return;
    }

    if (this.mode === 'HOOD') {
      const desiredPos = target.position.clone().addScaledVector(forward, 0.35);
      desiredPos.y += 1.48;
      const desiredLook = target.position.clone().addScaledVector(forward, 25);
      desiredLook.y += 1.1;

      this.currentPos.lerp(desiredPos, Math.min(1, 24 * dt));
      this.currentLookAt.lerp(desiredLook, Math.min(1, 24 * dt));
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLookAt);

      const targetFov = 68 + Math.min(14, Math.abs(target.forwardSpeed) * 0.18) + (target.isNitroActive ? 8 : 0);
      this._updateFov(targetFov, dt);
      return;
    }

    // Default CHASE camera
    const speedRatio = Math.min(1.2, Math.abs(target.forwardSpeed) / target.maxSpeed);
    const distBack = 7.8 + speedRatio * 1.4 + (target.isNitroActive ? 0.9 : 0);
    const height = 3.35 + speedRatio * 0.35;

    const desiredPos = target.position.clone().addScaledVector(forward, -distBack);
    desiredPos.y += height;

    // Subtle speed micro-shake when using nitro
    if (target.isNitroActive) {
      desiredPos.x += (Math.random() - 0.5) * 0.08;
      desiredPos.y += (Math.random() - 0.5) * 0.06;
    }

    const desiredLook = target.position.clone().addScaledVector(forward, 11);
    desiredLook.y += 1.0;

    this.currentPos.lerp(desiredPos, Math.min(1, 8.5 * dt));
    this.currentLookAt.lerp(desiredLook, Math.min(1, 12 * dt));

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);

    const targetFov = 60 + speedRatio * 11 + (target.isNitroActive ? 8 : 0);
    this._updateFov(targetFov, dt);
  }

  _updateFov(targetFov, dt) {
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, 7 * dt);
      this.camera.updateProjectionMatrix();
    }
  }
}
