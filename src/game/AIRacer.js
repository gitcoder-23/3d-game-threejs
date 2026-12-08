import * as THREE from 'three';

/**
 * Autonomous AI racing opponent using spline lookahead steering,
 * corner speed modulation, and dynamic rubber-banding for close racing.
 */
export class AIRacer {
  /**
   * @param {import('./CarPhysics.js').CarPhysics} physics
   * @param {object} [options]
   */
  constructor(physics, options = {}) {
    this.physics = physics;
    this.laneBias = options.laneBias ?? 0; // -4..4 meters from center
    this.baseSkill = options.baseSkill ?? 0.92;
    this.laneTimer = Math.random() * 5;
  }

  /**
   * Compute AI controls and step physics.
   * @param {number} dt
   * @param {number} playerProgress
   */
  update(dt, playerProgress) {
    const track = this.physics.track;
    const N = track.sampleCount;

    // Periodically shift racing line slightly for organic overtaking
    this.laneTimer += dt;
    const dynamicLane = this.laneBias + Math.sin(this.laneTimer * 0.55) * 1.6;

    // Lookahead point on spline
    const lookaheadSteps = 10 + Math.floor(Math.max(0, this.physics.forwardSpeed) * 0.22);
    const targetIdx = (this.physics.sampleIndex + lookaheadSteps) % N;
    const targetSample = track.samples[targetIdx];

    const targetPos = targetSample.pos
      .clone()
      .addScaledVector(targetSample.right, THREE.MathUtils.clamp(dynamicLane, -4.8, 4.8));

    // Angle to target
    const toTarget = targetPos.sub(this.physics.position);
    const desiredHeading = Math.atan2(-toTarget.x, -toTarget.z);
    let angleDiff = desiredHeading - this.physics.heading;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    const steer = THREE.MathUtils.clamp(angleDiff * 2.2, -1, 1);

    // Corner curvature check for braking
    const farSample = track.samples[(this.physics.sampleIndex + 24) % N];
    const dot = targetSample.tangent.dot(farSample.tangent);
    const sharpTurn = dot < 0.88;

    // Subtle rubber-banding so AI stays competitive without feeling unfair
    const progressDiff = playerProgress - this.physics.totalProgress;
    const rubberBand = THREE.MathUtils.clamp(progressDiff * 0.25, -0.06, 0.12);
    const targetThrottle = sharpTurn && this.physics.forwardSpeed > 34
      ? 0.45
      : THREE.MathUtils.clamp(this.baseSkill + rubberBand, 0.78, 1.0);

    const shouldBrake = sharpTurn && this.physics.forwardSpeed > 44 ? 0.6 : 0;
    const useNitro = !sharpTurn && progressDiff > 0.08 && this.physics.nitro > 60;

    this.physics.update(dt, {
      throttle: targetThrottle,
      brake: shouldBrake,
      steer,
      drift: Math.abs(angleDiff) > 0.55 && this.physics.forwardSpeed > 28,
      nitro: useNitro,
    });
  }
}
