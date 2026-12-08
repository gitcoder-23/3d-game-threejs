import * as THREE from 'three';
import type { ControlInputs, TrackSample } from '../types/game';
import type { Track } from './trackBuilder';
import type { CarModel } from './carModel';

export interface CarPhysics {
  readonly isPlayer: boolean;
  readonly name: string;
  readonly track: Track;
  readonly model: CarModel;
  maxSpeed: number;
  acceleration: number;
  nitroRechargeMult: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  heading: number;
  forwardSpeed: number;
  driftIntensity: number;
  driftScore: number;
  nitro: number;
  isNitroActive: boolean;
  sampleIndex: number;
  lap: number;
  totalProgress: number;
  wrongWay: boolean;
  onCollision: ((intensity: number, pos: THREE.Vector3) => void) | null;
  onLapComplete: ((completedLap: number) => void) | null;
  resetToTrack: (sampleIdx: number, lateralOffset?: number) => void;
  update: (dt: number, controls: Omit<ControlInputs, 'gun' | 'bomb'>) => void;
}

export function createCarPhysics(
  track: Track,
  model: CarModel,
  options: { isPlayer?: boolean; name?: string; maxSpeed?: number; acceleration?: number } = {}
): CarPhysics {
  const isPlayer = options.isPlayer ?? false;
  const name = options.name ?? 'Racer';

  let maxSpeed = options.maxSpeed ?? 58;
  const nitroMaxSpeed = 74;
  let acceleration = options.acceleration ?? 34;
  let nitroRechargeMult = 1.0;

  const position = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  let heading = 0;
  let forwardSpeed = 0;
  let lateralSpeed = 0;
  let steerAngle = 0;
  let driftIntensity = 0;
  let driftScore = 0;
  let nitro = 100;
  let isNitroActive = false;
  let sampleIndex = 0;
  let lap = 1;
  let passedHalfway = false;
  let totalProgress = 0;
  let wrongWay = false;
  let collisionCooldown = 0;

  const syncTransform = (
    lateralG: number,
    accelG: number,
    isBraking: boolean,
    dt: number,
    tangent?: THREE.Vector3
  ): void => {
    model.root.position.copy(position);
    model.root.rotation.set(0, heading, 0);
    if (tangent) {
      const fwd = new THREE.Vector3(-Math.sin(heading), 0, -Math.cos(heading));
      model.root.rotation.x = tangent.y * fwd.dot(tangent) * 0.9;
    }
    model.animate(dt, forwardSpeed, steerAngle, lateralG, accelG, isBraking);
  };

  const resetToTrack = (sampleIdx: number, lateralOffset = 0): void => {
    const N = track.sampleCount;
    const idx = ((sampleIdx % N) + N) % N;
    const s: TrackSample = track.samples[idx];
    position.copy(s.pos).addScaledVector(s.right, lateralOffset);
    position.y += 0.05;
    velocity.set(0, 0, 0);
    forwardSpeed = 0;
    lateralSpeed = 0;
    heading = Math.atan2(-s.tangent.x, -s.tangent.z);
    sampleIndex = idx;
    passedHalfway = false;
    wrongWay = false;
    syncTransform(0, 0, false, 1 / 60, s.tangent);
  };

  const update = (dt: number, controls: Omit<ControlInputs, 'gun' | 'bomb'>): void => {
    if (collisionCooldown > 0) collisionCooldown -= dt;

    const fwd = new THREE.Vector3(-Math.sin(heading), 0, -Math.cos(heading));
    const right = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));

    forwardSpeed = velocity.dot(fwd);
    lateralSpeed = velocity.dot(right);

    isNitroActive = controls.nitro && nitro > 1 && controls.throttle > 0.1;
    if (isNitroActive) nitro = Math.max(0, nitro - 28 * dt);
    else nitro = Math.min(100, nitro + (driftIntensity > 0.25 ? 16 : 7) * nitroRechargeMult * dt);

    const nearest = track.getClosestSample(position, sampleIndex);
    const prevIdx = sampleIndex;
    sampleIndex = nearest.index;

    const onCurb = Math.abs(nearest.lateral) > track.halfWidth + 0.5;
    const grip = onCurb ? 0.84 : 1.0;
    const topSpeed = isNitroActive ? nitroMaxSpeed : maxSpeed * grip;

    let accelG = 0;
    const isBraking = controls.brake > 0.1 && forwardSpeed > 0.5;

    if (controls.throttle > 0.05) {
      const boost = isNitroActive ? 1.55 : 1.0;
      const factor = Math.max(0.15, 1 - Math.abs(forwardSpeed) / (topSpeed * 1.15));
      const force = acceleration * boost * controls.throttle * factor;
      forwardSpeed += force * dt;
      accelG = force * 0.25;
    }

    if (controls.brake > 0.05) {
      if (forwardSpeed > 1.0) {
        forwardSpeed -= 48 * controls.brake * dt;
        accelG = -12;
      } else {
        forwardSpeed = Math.max(-18, forwardSpeed - 22 * controls.brake * dt);
      }
    }

    forwardSpeed -= forwardSpeed * (onCurb ? 1.65 : 0.42) * dt;
    forwardSpeed = THREE.MathUtils.clamp(forwardSpeed, -18, topSpeed);

    const speedNorm = Math.min(1, Math.abs(forwardSpeed) / 14);
    const revSign = forwardSpeed >= -0.5 ? 1 : -1;
    const isDrifting = controls.drift && Math.abs(forwardSpeed) > 14 && Math.abs(controls.steer) > 0.1;
    const damp = 1 - Math.min(0.42, Math.abs(forwardSpeed) / 110);
    const yawRate = controls.steer * (isDrifting ? 2.55 : 1.85) * speedNorm * damp * revSign;
    heading += yawRate * dt;

    steerAngle += (controls.steer * 0.42 * damp - steerAngle) * Math.min(1, 14 * dt);
    lateralSpeed -= lateralSpeed * Math.min(1, (isDrifting ? 2.4 : 9.5 * grip) * dt);

    const slip = Math.abs(lateralSpeed) / Math.max(8, Math.abs(forwardSpeed));
    driftIntensity = THREE.MathUtils.clamp(slip * (isDrifting ? 1.8 : 1.1), 0, 1);
    if (driftIntensity > 0.28) driftScore += driftIntensity * 120 * dt;

    const newFwd = new THREE.Vector3(-Math.sin(heading), 0, -Math.cos(heading));
    const newRight = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
    velocity.copy(newFwd).multiplyScalar(forwardSpeed).addScaledVector(newRight, lateralSpeed);
    position.addScaledVector(velocity, dt);

    const maxLat = track.barrierOffset - 1.25;
    const updated = track.getClosestSample(position, sampleIndex);
    sampleIndex = updated.index;
    const s = updated.sample;

    if (Math.abs(updated.lateral) > maxLat) {
      const sign = Math.sign(updated.lateral);
      position.x = s.pos.x + s.right.x * sign * maxLat;
      position.z = s.pos.z + s.right.z * sign * maxLat;
      const outVel = velocity.dot(s.right) * sign;
      if (outVel > 0) {
        velocity.addScaledVector(s.right, -sign * outVel * 1.35);
        velocity.multiplyScalar(0.84);
        if (collisionCooldown <= 0 && outVel > 4) {
          collisionCooldown = 0.25;
          if (state.onCollision) state.onCollision(Math.min(1, outVel / 25), position.clone());
        }
      }
    }

    position.y += (s.pos.y + 0.04 - position.y) * Math.min(1, 20 * dt);
    wrongWay = forwardSpeed > 4 && newFwd.dot(s.tangent) < -0.35;

    const N = track.sampleCount;
    if (sampleIndex > N * 0.4 && sampleIndex < N * 0.7) passedHalfway = true;
    if (prevIdx > N * 0.85 && sampleIndex < N * 0.15 && passedHalfway) {
      passedHalfway = false;
      lap += 1;
      if (state.onLapComplete) state.onLapComplete(lap - 1);
    }
    totalProgress = lap - 1 + sampleIndex / N;

    syncTransform(yawRate * forwardSpeed * 0.14, accelG, isBraking, dt, s.tangent);
  };

  const state: CarPhysics = {
    isPlayer,
    name,
    track,
    model,
    get maxSpeed() {
      return maxSpeed;
    },
    set maxSpeed(v: number) {
      maxSpeed = v;
    },
    get acceleration() {
      return acceleration;
    },
    set acceleration(v: number) {
      acceleration = v;
    },
    get nitroRechargeMult() {
      return nitroRechargeMult;
    },
    set nitroRechargeMult(v: number) {
      nitroRechargeMult = v;
    },
    position,
    velocity,
    get heading() {
      return heading;
    },
    get forwardSpeed() {
      return forwardSpeed;
    },
    get driftIntensity() {
      return driftIntensity;
    },
    get driftScore() {
      return driftScore;
    },
    set driftScore(v: number) {
      driftScore = v;
    },
    get nitro() {
      return nitro;
    },
    set nitro(v: number) {
      nitro = v;
    },
    get isNitroActive() {
      return isNitroActive;
    },
    get sampleIndex() {
      return sampleIndex;
    },
    get lap() {
      return lap;
    },
    set lap(v: number) {
      lap = v;
    },
    get totalProgress() {
      return totalProgress;
    },
    set totalProgress(v: number) {
      totalProgress = v;
    },
    get wrongWay() {
      return wrongWay;
    },
    onCollision: null,
    onLapComplete: null,
    resetToTrack,
    update,
  };

  return state;
}

export interface AIRacer {
  readonly physics: CarPhysics;
  update: (dt: number, playerProgress: number) => void;
}

export function createAIRacer(
  physics: CarPhysics,
  options: { laneBias?: number; baseSkill?: number } = {}
): AIRacer {
  const laneBias = options.laneBias ?? 0;
  const baseSkill = options.baseSkill ?? 0.92;
  let laneTimer = Math.random() * 5;

  const update = (dt: number, playerProgress: number): void => {
    const track = physics.track;
    const N = track.sampleCount;
    laneTimer += dt;
    const dynamicLane = laneBias + Math.sin(laneTimer * 0.55) * 1.6;
    const lookahead = 10 + Math.floor(Math.max(0, physics.forwardSpeed) * 0.22);
    const targetSample = track.samples[(physics.sampleIndex + lookahead) % N];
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
    const sharpTurn = targetSample.tangent.dot(farSample.tangent) < 0.88;
    const progressDiff = playerProgress - physics.totalProgress;
    const rubberBand = THREE.MathUtils.clamp(progressDiff * 0.25, -0.05, 0.14);

    physics.update(dt, {
      throttle:
        sharpTurn && physics.forwardSpeed > 34
          ? 0.45
          : THREE.MathUtils.clamp(baseSkill + rubberBand, 0.72, 1.05),
      brake: sharpTurn && physics.forwardSpeed > 44 ? 0.6 : 0,
      steer,
      drift: Math.abs(angleDiff) > 0.55 && physics.forwardSpeed > 28,
      nitro: !sharpTurn && progressDiff > 0.07 && physics.nitro > 55,
    });
  };

  return { physics, update };
}
