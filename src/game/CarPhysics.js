import * as THREE from 'three';

/**
 * Arcade-sim hybrid 3D vehicle physics controller.
 * Supports acceleration, braking, reverse, speed-sensitive steering,
 * controlled drifting, nitro boost, barrier reflection, and lap tracking.
 */
export class CarPhysics {
  /**
   * @param {import('./TrackBuilder.js').TrackBuilder} track
   * @param {import('./CarModel.js').CarModel} model
   * @param {object} [options]
   */
  constructor(track, model, options = {}) {
    this.track = track;
    this.model = model;
    this.isPlayer = options.isPlayer ?? false;
    this.name = options.name ?? 'Racer';

    // Tuning parameters
    this.maxSpeed = options.maxSpeed ?? 56; // ~201 km/h display
    this.nitroMaxSpeed = 74;                // ~266 km/h display
    this.acceleration = options.acceleration ?? 32;
    this.brakeForce = 48;
    this.reverseMaxSpeed = 18;

    // State
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.heading = 0; // Radians, 0 = -Z forward
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.steerAngle = 0;
    this.driftIntensity = 0;
    this.driftScore = 0;

    // Nitro
    this.nitro = 100;
    this.isNitroActive = false;

    // Track & Lap tracking
    this.sampleIndex = 0;
    this.lap = 1;
    this.maxProgressIndex = 0;
    this.passedHalfway = false;
    this.totalProgress = 0;
    this.finished = false;
    this.finishTime = 0;
    this.wrongWay = false;

    this.onCollision = null;
    this.onLapComplete = null;
    this._collisionCooldown = 0;
  }

  /**
   * Place car at a specific track sample index and lateral offset.
   * @param {number} sampleIdx
   * @param {number} lateralOffset
   */
  resetToTrack(sampleIdx, lateralOffset = 0) {
    const N = this.track.sampleCount;
    const idx = ((sampleIdx % N) + N) % N;
    const s = this.track.samples[idx];

    this.position.copy(s.pos).addScaledVector(s.right, lateralOffset);
    this.position.y += 0.05;
    this.velocity.set(0, 0, 0);
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.steerAngle = 0;
    this.driftIntensity = 0;

    // Heading: car local forward is -Z, so atan2(-tangent.x, -tangent.z)
    this.heading = Math.atan2(-s.tangent.x, -s.tangent.z);
    this.sampleIndex = idx;
    this.maxProgressIndex = idx;
    this.passedHalfway = false;
    this.wrongWay = false;

    this._syncModelTransform(0, 0, false, 1 / 60);
  }

  /**
   * Step vehicle physics.
   * @param {number} dt
   * @param {{throttle: number, brake: number, steer: number, drift: boolean, nitro: boolean}} controls
   */
  update(dt, controls) {
    if (this._collisionCooldown > 0) this._collisionCooldown -= dt;

    const forwardDir = new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading));
    const rightDir = new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));

    // Decompose current velocity into forward & lateral components
    this.forwardSpeed = this.velocity.dot(forwardDir);
    this.lateralSpeed = this.velocity.dot(rightDir);

    // Nitro handling
    const wantsNitro = controls.nitro && this.nitro > 1 && controls.throttle > 0.1;
    this.isNitroActive = wantsNitro;
    if (this.isNitroActive) {
      this.nitro = Math.max(0, this.nitro - 28 * dt);
    } else {
      const recharge = this.driftIntensity > 0.25 ? 16 : 7;
      this.nitro = Math.min(100, this.nitro + recharge * dt);
    }

    // Track surface query
    const nearest = this.track.getClosestSample(this.position, this.sampleIndex);
    const prevIdx = this.sampleIndex;
    this.sampleIndex = nearest.index;

    const onCurbOrGrass = Math.abs(nearest.lateral) > this.track.halfWidth + 0.5;
    const surfaceGrip = onCurbOrGrass ? 0.82 : 1.0;

    // Longitudinal acceleration
    const topSpeed = this.isNitroActive ? this.nitroMaxSpeed : this.maxSpeed * surfaceGrip;
    let accelG = 0;
    const isBraking = controls.brake > 0.1 && this.forwardSpeed > 0.5;

    if (controls.throttle > 0.05) {
      const boostMult = this.isNitroActive ? 1.55 : 1.0;
      const speedFactor = Math.max(0.15, 1 - Math.abs(this.forwardSpeed) / (topSpeed * 1.15));
      const force = this.acceleration * boostMult * controls.throttle * speedFactor;
      this.forwardSpeed += force * dt;
      accelG = force * 0.25;
    }

    if (controls.brake > 0.05) {
      if (this.forwardSpeed > 1.0) {
        this.forwardSpeed -= this.brakeForce * controls.brake * dt;
        accelG = -this.brakeForce * 0.25;
      } else {
        this.forwardSpeed = Math.max(-this.reverseMaxSpeed, this.forwardSpeed - 22 * controls.brake * dt);
      }
    }

    // Natural rolling resistance + aerodynamic drag
    const drag = onCurbOrGrass ? 1.65 : 0.42;
    this.forwardSpeed -= this.forwardSpeed * drag * dt;
    this.forwardSpeed = THREE.MathUtils.clamp(this.forwardSpeed, -this.reverseMaxSpeed, topSpeed);

    // Steering & Drift
    const speedNorm = Math.min(1, Math.abs(this.forwardSpeed) / 14);
    const reverseSign = this.forwardSpeed >= -0.5 ? 1 : -1;
    const isDrifting = controls.drift && Math.abs(this.forwardSpeed) > 14 && Math.abs(controls.steer) > 0.1;

    const maxSteerRate = isDrifting ? 2.55 : 1.85;
    // Speed-sensitive steering curve so high-speed driving stays smooth
    const highSpeedDamp = 1 - Math.min(0.42, Math.abs(this.forwardSpeed) / 110);
    const yawRate = controls.steer * maxSteerRate * speedNorm * highSpeedDamp * reverseSign;
    this.heading += yawRate * dt;

    // Visual front wheel steer angle
    const targetSteerAngle = controls.steer * 0.42 * highSpeedDamp;
    this.steerAngle += (targetSteerAngle - this.steerAngle) * Math.min(1, 14 * dt);

    // Lateral tire grip (lower during drift -> controlled slide!)
    const lateralGrip = isDrifting ? 2.4 : 9.5 * surfaceGrip;
    this.lateralSpeed -= this.lateralSpeed * Math.min(1, lateralGrip * dt);

    // Compute drift intensity for VFX & Audio
    const slipRatio = Math.abs(this.lateralSpeed) / Math.max(8, Math.abs(this.forwardSpeed));
    this.driftIntensity = THREE.MathUtils.clamp(slipRatio * (isDrifting ? 1.8 : 1.1), 0, 1);
    if (this.driftIntensity > 0.28) {
      this.driftScore += this.driftIntensity * 120 * dt;
    }

    // Reconstruct world velocity from updated heading
    const newForward = new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading));
    const newRight = new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));
    this.velocity.copy(newForward).multiplyScalar(this.forwardSpeed).addScaledVector(newRight, this.lateralSpeed);

    // Integrate position
    this.position.addScaledVector(this.velocity, dt);

    // Barrier containment & collision response
    const maxLat = this.track.barrierOffset - 1.25;
    const updatedNearest = this.track.getClosestSample(this.position, this.sampleIndex);
    this.sampleIndex = updatedNearest.index;
    const s = updatedNearest.sample;

    if (Math.abs(updatedNearest.lateral) > maxLat) {
      const sign = Math.sign(updatedNearest.lateral);
      const clampedLat = sign * maxLat;
      this.position.x = s.pos.x + s.right.x * clampedLat;
      this.position.z = s.pos.z + s.right.z * clampedLat;

      // Reflect outward velocity component
      const outwardVel = this.velocity.dot(s.right) * sign;
      if (outwardVel > 0) {
        this.velocity.addScaledVector(s.right, -sign * outwardVel * 1.35);
        this.velocity.multiplyScalar(0.84);
        if (this._collisionCooldown <= 0 && outwardVel > 4) {
          this._collisionCooldown = 0.25;
          if (this.onCollision) {
            this.onCollision(Math.min(1, outwardVel / 25), this.position.clone());
          }
        }
      }
    }

    // Smoothly snap Y to road elevation
    const targetY = s.pos.y + 0.04;
    this.position.y += (targetY - this.position.y) * Math.min(1, 20 * dt);

    // Wrong-way check
    const trackDot = newForward.dot(s.tangent);
    this.wrongWay = this.forwardSpeed > 4 && trackDot < -0.35;

    // Lap & Progress tracking
    this._updateLapProgress(prevIdx, this.sampleIndex);

    // Sync 3D model
    const lateralG = yawRate * this.forwardSpeed * 0.14;
    this._syncModelTransform(lateralG, accelG, isBraking, dt, s.tangent);
  }

  _updateLapProgress(prevIdx, currIdx) {
    const N = this.track.sampleCount;
    if (currIdx > N * 0.4 && currIdx < N * 0.7) {
      this.passedHalfway = true;
    }

    // Detect crossing start/finish line forward (from ~N-20..N-1 to 0..20)
    if (prevIdx > N * 0.85 && currIdx < N * 0.15 && this.passedHalfway) {
      this.passedHalfway = false;
      this.lap += 1;
      if (this.onLapComplete) {
        this.onLapComplete(this.lap - 1);
      }
    }

    this.totalProgress = (this.lap - 1) + currIdx / N;
  }

  /**
   * @param {number} lateralG
   * @param {number} accelG
   * @param {boolean} isBraking
   * @param {number} dt
   * @param {THREE.Vector3} [trackTangent]
   */
  _syncModelTransform(lateralG, accelG, isBraking, dt, trackTangent) {
    this.model.root.position.copy(this.position);
    this.model.root.rotation.set(0, this.heading, 0);

    // Subtle pitch alignment with road elevation slope
    if (trackTangent) {
      const forwardDir = new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading));
      const slopePitch = trackTangent.y * forwardDir.dot(trackTangent) * 0.9;
      this.model.root.rotation.x = slopePitch;
    }

    this.model.animate(dt, this.forwardSpeed, this.steerAngle, lateralG, accelG, isBraking);
  }
}
