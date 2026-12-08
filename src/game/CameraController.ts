import * as THREE from 'three';
import type { CameraMode } from '../types/game';
import type { CarPhysics } from './CarPhysics';

export interface CameraController {
  mode: CameraMode;
  cycleRaceMode: () => CameraMode;
  snapTo: (target: CarPhysics) => void;
  update: (dt: number, target: CarPhysics) => void;
}

/**
 * Functional spring-damped camera controller for Chase, Hood, and Menu Showcase modes.
 */
export function createCameraController(camera: THREE.PerspectiveCamera): CameraController {
  let mode: CameraMode = 'CHASE';
  let showcaseAngle = 0;
  const currentPos = new THREE.Vector3();
  const currentLookAt = new THREE.Vector3();
  let initialized = false;

  const updateFov = (targetFov: number, dt: number): void => {
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, 7 * dt);
      camera.updateProjectionMatrix();
    }
  };

  const snapTo = (target: CarPhysics): void => {
    const forward = new THREE.Vector3(-Math.sin(target.heading), 0, -Math.cos(target.heading));
    currentPos
      .copy(target.position)
      .addScaledVector(forward, -8.5)
      .add(new THREE.Vector3(0, 3.8, 0));
    currentLookAt.copy(target.position).addScaledVector(forward, 10);
    camera.position.copy(currentPos);
    camera.lookAt(currentLookAt);
    initialized = true;
  };

  const cycleRaceMode = (): CameraMode => {
    mode = mode === 'CHASE' ? 'HOOD' : 'CHASE';
    return mode;
  };

  const update = (dt: number, target: CarPhysics): void => {
    if (!initialized) snapTo(target);

    const forward = new THREE.Vector3(-Math.sin(target.heading), 0, -Math.cos(target.heading));

    if (mode === 'SHOWCASE') {
      showcaseAngle += dt * 0.38;
      const radius = 6.4;
      const desiredPos = new THREE.Vector3(
        target.position.x + Math.cos(showcaseAngle) * radius,
        target.position.y + 2.25,
        target.position.z + Math.sin(showcaseAngle) * radius
      );
      currentPos.lerp(desiredPos, Math.min(1, 6 * dt));
      currentLookAt.lerp(
        new THREE.Vector3(target.position.x, target.position.y + 0.72, target.position.z),
        Math.min(1, 8 * dt)
      );
      camera.position.copy(currentPos);
      camera.lookAt(currentLookAt);
      updateFov(52, dt);
      return;
    }

    if (mode === 'HOOD') {
      const desiredPos = target.position.clone().addScaledVector(forward, 0.35);
      desiredPos.y += 1.48;
      const desiredLook = target.position.clone().addScaledVector(forward, 25);
      desiredLook.y += 1.1;

      currentPos.lerp(desiredPos, Math.min(1, 24 * dt));
      currentLookAt.lerp(desiredLook, Math.min(1, 24 * dt));
      camera.position.copy(currentPos);
      camera.lookAt(currentLookAt);

      const targetFov =
        68 + Math.min(14, Math.abs(target.forwardSpeed) * 0.18) + (target.isNitroActive ? 8 : 0);
      updateFov(targetFov, dt);
      return;
    }

    const speedRatio = Math.min(1.2, Math.abs(target.forwardSpeed) / target.maxSpeed);
    const distBack = 7.8 + speedRatio * 1.4 + (target.isNitroActive ? 0.9 : 0);
    const height = 3.35 + speedRatio * 0.35;

    const desiredPos = target.position.clone().addScaledVector(forward, -distBack);
    desiredPos.y += height;

    if (target.isNitroActive) {
      desiredPos.x += (Math.random() - 0.5) * 0.08;
      desiredPos.y += (Math.random() - 0.5) * 0.06;
    }

    const desiredLook = target.position.clone().addScaledVector(forward, 11);
    desiredLook.y += 1.0;

    currentPos.lerp(desiredPos, Math.min(1, 8.5 * dt));
    currentLookAt.lerp(desiredLook, Math.min(1, 12 * dt));

    camera.position.copy(currentPos);
    camera.lookAt(currentLookAt);

    const targetFov = 60 + speedRatio * 11 + (target.isNitroActive ? 8 : 0);
    updateFov(targetFov, dt);
  };

  return {
    get mode() {
      return mode;
    },
    set mode(v: CameraMode) {
      mode = v;
    },
    cycleRaceMode,
    snapTo,
    update,
  };
}
