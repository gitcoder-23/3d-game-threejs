import * as THREE from 'three';
import type { CarPhysics } from './CarPhysics';

export interface AIRacer {
  readonly physics: CarPhysics;
  baseSkill: number;
  laneBias: number;
  update: (dt: number, playerProgress: number) => void;
}

/**
 * Functional AI opponent controller with spline lookahead, corner braking,
 * and dynamic rubber-banding.
 */
export function createAIRacer(
  physics: CarPhysics,
  options: { laneBias?: number; baseSkill?: number } = {}
): AIRacer {
  let laneBias = options.laneBias ?? 0;
  let baseSkill = options.baseSkill ?? 0.92;
  let laneTimer = Math.random() * 5;

  const update = (dt: number, playerProgress: number): void => {
    const track = physics.track;
    const N = track.sampleCount;

    laneTimer += dt;
    const dynamicLane = laneBias + Math.sin(laneTimer * 0.55) * 1.6;

    const lookaheadSteps = 10 + Math.floor(Math.max(0, physics.forwardSpeed) * 0.22);
    const targetIdx = (physics.sampleIndex + lookaheadSteps) % N;
    const targetSample = track.samples[targetIdx];

    const targetPos = targetSample.pos
      .clone()
      .addScaledVector(targetSample.right, THREE.MathUtils.clamp(dynamicLane, -4.8, 4.8));

    const toTarget = targetPos.sub(physics.position);
    const desiredHeading = Math.atan2(-toTarget.x, -toTarget.z);
    let angleDiff = desiredHeading - physics.heading;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    const steer = THREE.MathUtils.clamp(angleDiff * 2.2, -1, 1);

    const farSample = track.samples[(physics.sampleIndex + 24) % N];
    const dot = targetSample.tangent.dot(farSample.tangent);
    const sharpTurn = dot < 0.88;

    const progressDiff = playerProgress - physics.totalProgress;
    const rubberBand = THREE.MathUtils.clamp(progressDiff * 0.25, -0.05, 0.14);
    const targetThrottle =
      sharpTurn && physics.forwardSpeed > 34
        ? 0.45
        : THREE.MathUtils.clamp(baseSkill + rubberBand, 0.72, 1.05);

    const shouldBrake = sharpTurn && physics.forwardSpeed > 44 ? 0.6 : 0;
    const useNitro = !sharpTurn && progressDiff > 0.07 && physics.nitro > 55;

    physics.update(dt, {
      throttle: targetThrottle,
      brake: shouldBrake,
      steer,
      drift: Math.abs(angleDiff) > 0.55 && physics.forwardSpeed > 28,
      nitro: useNitro,
    });
  };

  return {
    physics,
    get baseSkill() {
      return baseSkill;
    },
    set baseSkill(v: number) {
      baseSkill = v;
    },
    get laneBias() {
      return laneBias;
    },
    set laneBias(v: number) {
      laneBias = v;
    },
    update,
  };
}
