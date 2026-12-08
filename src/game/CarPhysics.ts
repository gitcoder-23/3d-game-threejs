import * as THREE from 'three';
import type { ControlInputs, TrackSample } from '../types/game';
import type { Track } from './TrackBuilder';
import type { CarModel } from './CarModel';

export interface CarPhysicsOptions {
  isPlayer?: boolean;
  name?: string;
  maxSpeed?: number;
  acceleration?: number;
  nitroRechargeMult?: number;
}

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
  lateralSpeed: number;
  steerAngle: number;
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
  update: (dt: number, controls: ControlInputs) => void;
}

/**
 * Functional arcade-sim vehicle physics controller.
 */
export function createCarPhysics(
  track: Track,
  model: CarModel,
  options: CarPhysicsOptions = {}
): CarPhysics {
  const isPlayer = options.isPlayer ?? false;
  const name = options.name ?? 'Racer';

  let maxSpeed = options.maxSpeed ?? 58;
  const nitroMaxSpeed = 74;
  let acceleration = options.acceleration ?? 34;
  const brakeForce = 48;
  const reverseMaxSpeed = 18;
  let nitroRechargeMult = options.nitroRechargeMult ?? 1.0;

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

  const syncModelTransform = (
    lateralG: number,
    accelG: number,
    isBraking: boolean,
    dt: number,
    trackTangent?: THREE.Vector3
  ): void => {
    model.root.position.copy(position);
    model.root.rotation.set(0, heading, 0);

    if (trackTangent) {
      const forwardDir = new THREE.Vector3(-Math.sin(heading), 0, -Math.cos(heading));
      model.root.rotation.x = trackTangent.y * forwardDir.dot(trackTangent) * 0.9;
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
    steerAngle = 0;
    driftIntensity = 0;

    heading = Math.atan2(-s.tangent.x, -s.tangent.z);
    sampleIndex = idx;
    passedHalfway = false;
    wrongWay = false;

    syncModelTransform(0, 0, false, 1 / 60, s.tangent);
  };

  const updateLapProgress = (prevIdx: number, currIdx: number): void => {
    const N = track.sampleCount;
    if (currIdx > N * 0.4 && currIdx < N * 0.7) {
      passedHalfway = true;
    }
    if (prevIdx > N * 0.85 && currIdx < N * 0.15 && passedHalfway) {
      passedHalfway = false;
      lap += 1;
      if (state.onLapComplete) state.onLapComplete(lap - 1);
    }
    totalProgress = lap - 1 + currIdx / N;
  };

  const update = (dt: number, controls: ControlInputs): void => {
    if (collisionCooldown > 0) collisionCooldown -= dt;

    const forwardDir = new THREE.Vector3(-Math.sin(heading), 0, -Math.cos(heading));
    const rightDir = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));

    forwardSpeed = velocity.dot(forwardDir);
    lateralSpeed = velocity.dot(rightDir);

    isNitroActive = controls.nitro && nitro > 1 && controls.throttle > 0.1;
    if (isNitroActive) {
      nitro = Math.max(0, nitro - 28 * dt);
    } else {
      const baseRecharge = driftIntensity > 0.25 ? 16 : 7;
      nitro = Math.min(100, nitro + baseRecharge * nitroRechargeMult * dt);
    }

    const nearest = track.getClosestSample(position, sampleIndex);
    const prevIdx = sampleIndex;
    sampleIndex = nearest.index;

    const onCurbOrGrass = Math.abs(nearest.lateral) > track.halfWidth + 0.5;
    const surfaceGrip = onCurbOrGrass ? 0.84 : 1.0;

    const topSpeed = isNitroActive ? nitroMaxSpeed : maxSpeed * surfaceGrip;
    let accelG = 0;
    const isBraking = controls.brake > 0.1 && forwardSpeed > 0.5;

    if (controls.throttle > 0.05) {
      const boostMult = isNitroActive ? 1.55 : 1.0;
      const speedFactor = Math.max(0.15, 1 - Math.abs(forwardSpeed) / (topSpeed * 1.15));
      const force = acceleration * boostMult * controls.throttle * speedFactor;
      forwardSpeed += force * dt;
      accelG = force * 0.25;
    }

    if (controls.brake > 0.05) {
      if (forwardSpeed > 1.0) {
        forwardSpeed -= brakeForce * controls.brake * dt;
        accelG = -brakeForce * 0.25;
      } else {
        forwardSpeed = Math.max(-reverseMaxSpeed, forwardSpeed - 22 * controls.brake * dt);
      }
    }

    const drag = onCurbOrGrass ? 1.65 : 0.42;
    forwardSpeed -= forwardSpeed * drag * dt;
    forwardSpeed = THREE.MathUtils.clamp(forwardSpeed, -reverseMaxSpeed, topSpeed);

    const speedNorm = Math.min(1, Math.abs(forwardSpeed) / 14);
    const reverseSign = forwardSpeed >= -0.5 ? 1 : -1;
    const isDrifting = controls.drift && Math.abs(forwardSpeed) > 14 && Math.abs(controls.steer) > 0.1;

    const maxSteerRate = isDrifting ? 2.55 : 1.85;
    const highSpeedDamp = 1 - Math.min(0.42, Math.abs(forwardSpeed) / 110);
    const yawRate = controls.steer * maxSteerRate * speedNorm * highSpeedDamp * reverseSign;
    heading += yawRate * dt;

    const targetSteerAngle = controls.steer * 0.42 * highSpeedDamp;
    steerAngle += (targetSteerAngle - steerAngle) * Math.min(1, 14 * dt);

    const lateralGrip = isDrifting ? 2.4 : 9.5 * surfaceGrip;
    lateralSpeed -= lateralSpeed * Math.min(1, lateralGrip * dt);

    const slipRatio = Math.abs(lateralSpeed) / Math.max(8, Math.abs(forwardSpeed));
    driftIntensity = THREE.MathUtils.clamp(slipRatio * (isDrifting ? 1.8 : 1.1), 0, 1);
    if (driftIntensity > 0.28) {
      driftScore += driftIntensity * 120 * dt;
    }

    const newForward = new THREE.Vector3(-Math.sin(heading), 0, -Math.cos(heading));
    const newRight = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
    velocity.copy(newForward).multiplyScalar(forwardSpeed).addScaledVector(newRight, lateralSpeed);

    position.addScaledVector(velocity, dt);

    const maxLat = track.barrierOffset - 1.25;
    const updatedNearest = track.getClosestSample(position, sampleIndex);
    sampleIndex = updatedNearest.index;
    const s = updatedNearest.sample;

    if (Math.abs(updatedNearest.lateral) > maxLat) {
      const sign = Math.sign(updatedNearest.lateral);
      const clampedLat = sign * maxLat;
      position.x = s.pos.x + s.right.x * clampedLat;
      position.z = s.pos.z + s.right.z * clampedLat;

      const outwardVel = velocity.dot(s.right) * sign;
      if (outwardVel > 0) {
        velocity.addScaledVector(s.right, -sign * outwardVel * 1.35);
        velocity.multiplyScalar(0.84);
        if (collisionCooldown <= 0 && outwardVel > 4) {
          collisionCooldown = 0.25;
          if (state.onCollision) state.onCollision(Math.min(1, outwardVel / 25), position.clone());
        }
      }
    }

    const targetY = s.pos.y + 0.04;
    position.y += (targetY - position.y) * Math.min(1, 20 * dt);

    wrongWay = forwardSpeed > 4 && newForward.dot(s.tangent) < -0.35;
    updateLapProgress(prevIdx, sampleIndex);

    const lateralG = yawRate * forwardSpeed * 0.14;
    syncModelTransform(lateralG, accelG, isBraking, dt, s.tangent);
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
    get lateralSpeed() {
      return lateralSpeed;
    },
    get steerAngle() {
      return steerAngle;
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
