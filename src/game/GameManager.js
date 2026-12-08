import * as THREE from 'three';
import { Engine } from '../core/Engine.js';
import { EventBus } from '../core/EventBus.js';
import { InputManager } from '../core/InputManager.js';
import { AudioManager } from '../core/AudioManager.js';
import { TrackBuilder } from './TrackBuilder.js';
import { CarModel, CAR_LIVERIES } from './CarModel.js';
import { CarPhysics } from './CarPhysics.js';
import { AIRacer } from './AIRacer.js';
import { VFXManager } from './VFXManager.js';
import { CameraController } from './CameraController.js';
import { HUD } from '../ui/HUD.js';

/**
 * Top-level game coordinator managing race state machine,
 * player + AI entities, collisions, countdown, and UI synchronization.
 */
export class GameManager {
  /**
   * @param {HTMLElement} container
   */
  constructor(container) {
    this.eventBus = new EventBus();
    this.engine = new Engine(container);
    this.input = new InputManager(this.eventBus);
    this.audio = new AudioManager();

    this.track = new TrackBuilder(this.engine.scene);
    this.track.build();

    this.vfx = new VFXManager(this.engine.scene);
    this.cameraCtrl = new CameraController(this.engine.camera);
    this.hud = new HUD(this.track);

    /** @type {'MENU'|'COUNTDOWN'|'RACING'|'PAUSED'|'FINISHED'} */
    this.state = 'MENU';
    this.totalLaps = 3;
    this.selectedLivery = CAR_LIVERIES[0];

    this.raceTime = 0;
    this.lapStartTime = 0;
    this.bestLapTime = Infinity;
    this.topSpeedKmh = 0;
    this.countdownTimer = 0;
    this.lastCountdownBeat = -1;

    // Create Player & 3 AI Cars
    this.playerModel = new CarModel(this.selectedLivery.primary, this.selectedLivery.accent);
    this.engine.scene.add(this.playerModel.root);
    this.playerPhysics = new CarPhysics(this.track, this.playerModel, {
      isPlayer: true,
      name: 'Player',
      maxSpeed: 58,
      acceleration: 34,
    });

    this.playerPhysics.onCollision = (intensity, pos) => {
      this.audio.playCollision(intensity);
      this.vfx.emitSparks(pos);
    };

    this.playerPhysics.onLapComplete = (completedLap) => {
      const lapDuration = this.raceTime - this.lapStartTime;
      this.lapStartTime = this.raceTime;
      if (lapDuration < this.bestLapTime && lapDuration > 3) {
        this.bestLapTime = lapDuration;
      }

      if (completedLap >= this.totalLaps) {
        this._finishRace();
      } else {
        this.audio.playLapChime(false);
      }
    };

    /** @type {AIRacer[]} */
    this.aiRacers = [];
    this._createAIRacers();

    this.allCars = [this.playerPhysics, ...this.aiRacers.map((a) => a.physics)];

    this._bindEvents();
    this.enterMenu();

    this.engine.start(
      (dt) => this._fixedUpdate(dt),
      (dt) => this._render(dt)
    );
  }

  _createAIRacers() {
    const aiConfigs = [
      { livery: CAR_LIVERIES[1], laneBias: -2.6, skill: 0.94 },
      { livery: CAR_LIVERIES[2], laneBias: 2.6, skill: 0.90 },
      { livery: CAR_LIVERIES[3], laneBias: 0.0, skill: 0.87 },
    ];

    aiConfigs.forEach((cfg, idx) => {
      const model = new CarModel(cfg.livery.primary, cfg.livery.accent);
      this.engine.scene.add(model.root);
      const physics = new CarPhysics(this.track, model, {
        isPlayer: false,
        name: `AI-${idx + 1}`,
        maxSpeed: 55,
        acceleration: 31,
      });
      physics.onCollision = (_intensity, pos) => this.vfx.emitSparks(pos);
      this.aiRacers.push(new AIRacer(physics, { laneBias: cfg.laneBias, baseSkill: cfg.skill }));
    });
  }

  _bindEvents() {
    this.eventBus.on('input:camera', () => {
      if (this.state === 'RACING' || this.state === 'COUNTDOWN') {
        this.cameraCtrl.cycleRaceMode();
      }
    });

    this.eventBus.on('input:reset', () => {
      if (this.state === 'RACING') {
        this.playerPhysics.resetToTrack(this.playerPhysics.sampleIndex, 0);
      }
    });

    this.eventBus.on('input:pause', () => {
      if (this.state === 'RACING') this.pauseRace();
      else if (this.state === 'PAUSED') this.resumeRace();
    });

    this.eventBus.on('input:mute', () => {
      const muted = this.audio.toggleMute();
      const label = document.getElementById('mute-label');
      if (label) label.textContent = muted ? 'SFX OFF' : 'SFX ON';
    });
  }

  setLivery(livery) {
    this.selectedLivery = livery;
    this.playerModel.setLivery(livery.primary, livery.accent);
  }

  setTotalLaps(laps) {
    this.totalLaps = laps;
  }

  enterMenu() {
    this.state = 'MENU';
    this.track.setStartLights('off');
    this.hud.setVisible(false);
    this.hud.showCountdown(null);

    document.getElementById('menu-overlay').classList.remove('hidden');
    document.getElementById('pause-overlay').classList.add('hidden');
    document.getElementById('results-overlay').classList.add('hidden');

    this._positionGrid();
    this.cameraCtrl.mode = 'SHOWCASE';
  }

  startRace() {
    this.audio.init();
    this.state = 'COUNTDOWN';
    this.raceTime = 0;
    this.lapStartTime = 0;
    this.bestLapTime = Infinity;
    this.topSpeedKmh = 0;
    this.countdownTimer = 3.2;
    this.lastCountdownBeat = 4;

    this._positionGrid();
    this.cameraCtrl.mode = 'CHASE';
    this.cameraCtrl.snapTo(this.playerPhysics);

    document.getElementById('menu-overlay').classList.add('hidden');
    document.getElementById('pause-overlay').classList.add('hidden');
    document.getElementById('results-overlay').classList.add('hidden');

    this.hud.setVisible(true);
    this.track.setStartLights('red');
  }

  pauseRace() {
    if (this.state !== 'RACING') return;
    this.state = 'PAUSED';
    document.getElementById('pause-overlay').classList.remove('hidden');
    this.audio.update(0, 0, false, false);
  }

  resumeRace() {
    if (this.state !== 'PAUSED') return;
    this.state = 'RACING';
    document.getElementById('pause-overlay').classList.add('hidden');
  }

  _finishRace() {
    this.state = 'FINISHED';
    this.audio.playLapChime(true);
    this.vfx.emitConfetti(this.playerPhysics.position);

    const rank = this._getPlayerRank();
    const titles = ['1ST PLACE! VICTORY', '2ND PLACE! PODIUM', '3RD PLACE! PODIUM', '4TH PLACE'];
    document.getElementById('results-title').textContent = titles[rank - 1] || 'RACE FINISHED';
    document.getElementById('res-total-time').textContent = HUD.formatTime(this.raceTime);
    document.getElementById('res-best-lap').textContent = HUD.formatTime(this.bestLapTime);
    document.getElementById('res-top-speed').textContent = `${Math.round(this.topSpeedKmh)} KM/H`;
    document.getElementById('res-drift-score').textContent = String(Math.round(this.playerPhysics.driftScore));

    document.getElementById('results-overlay').classList.remove('hidden');
  }

  _positionGrid() {
    const N = this.track.sampleCount;
    const gridSlots = [
      { idx: N - 6, lat: -3.2 }, // Player P4
      { idx: N - 6, lat: 3.2 },  // AI 1
      { idx: N - 11, lat: -3.2 }, // AI 2
      { idx: N - 11, lat: 3.2 },  // AI 3
    ];

    this.allCars.forEach((car, i) => {
      car.lap = 1;
      car.nitro = 100;
      car.driftScore = 0;
      car.totalProgress = 0;
      car.resetToTrack(gridSlots[i].idx, gridSlots[i].lat);
    });
  }

  _getPlayerRank() {
    let rank = 1;
    for (const ai of this.aiRacers) {
      if (ai.physics.totalProgress > this.playerPhysics.totalProgress) {
        rank++;
      }
    }
    return rank;
  }

  _resolveCarCollisions() {
    const minDist = 2.6;
    const minDistSq = minDist * minDist;

    for (let i = 0; i < this.allCars.length; i++) {
      for (let j = i + 1; j < this.allCars.length; j++) {
        const a = this.allCars[i];
        const b = this.allCars[j];
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const dSq = dx * dx + dz * dz;

        if (dSq > 0.0001 && dSq < minDistSq) {
          const dist = Math.sqrt(dSq);
          const nx = dx / dist;
          const nz = dz / dist;
          const overlap = (minDist - dist) * 0.5;

          a.position.x -= nx * overlap;
          a.position.z -= nz * overlap;
          b.position.x += nx * overlap;
          b.position.z += nz * overlap;

          // Exchange impulse along collision normal
          const relVx = b.velocity.x - a.velocity.x;
          const relVz = b.velocity.z - a.velocity.z;
          const relDot = relVx * nx + relVz * nz;
          if (relDot < 0) {
            const impulse = -relDot * 0.75;
            a.velocity.x -= nx * impulse;
            a.velocity.z -= nz * impulse;
            b.velocity.x += nx * impulse;
            b.velocity.z += nz * impulse;

            if (Math.abs(relDot) > 5 && (a.isPlayer || b.isPlayer)) {
              this.audio.playCollision(Math.min(1, Math.abs(relDot) / 22));
              const mid = new THREE.Vector3(
                (a.position.x + b.position.x) * 0.5,
                a.position.y + 0.5,
                (a.position.z + b.position.z) * 0.5
              );
              this.vfx.emitSparks(mid);
            }
          }
        }
      }
    }
  }

  _fixedUpdate(dt) {
    this.input.update(dt);

    if (this.state === 'MENU' || this.state === 'PAUSED') {
      this.audio.update(0, 0, false, false);
      return;
    }

    if (this.state === 'COUNTDOWN') {
      this.countdownTimer -= dt;
      const ceil = Math.ceil(this.countdownTimer);
      if (ceil !== this.lastCountdownBeat && ceil >= 1 && ceil <= 3) {
        this.lastCountdownBeat = ceil;
        this.hud.showCountdown(String(ceil));
        this.audio.playCountdownBeep(false);
      }

      if (this.countdownTimer <= 0) {
        this.state = 'RACING';
        this.track.setStartLights('green');
        this.hud.showCountdown('GO!');
        this.audio.playCountdownBeep(true);
        setTimeout(() => {
          if (this.state === 'RACING') this.hud.showCountdown(null);
        }, 750);
      }
      this.audio.update(0.15, 0, false, true);
      return;
    }

    if (this.state === 'RACING') {
      this.raceTime += dt;

      this.playerPhysics.update(dt, {
        throttle: this.input.throttle,
        brake: this.input.brake,
        steer: this.input.steer,
        drift: this.input.drift,
        nitro: this.input.nitro,
      });

      for (const ai of this.aiRacers) {
        ai.update(dt, this.playerPhysics.totalProgress);
      }

      this._resolveCarCollisions();

      // Track top speed
      const kmh = Math.abs(this.playerPhysics.forwardSpeed) * 3.6;
      if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;

      // VFX
      for (const car of this.allCars) {
        if (car.driftIntensity > 0.3) {
          this.vfx.emitDriftSmoke(car);
        }
        if (car.isNitroActive) {
          this.vfx.emitNitroFlame(car);
        }
      }

      // Audio
      const speedRatio = Math.abs(this.playerPhysics.forwardSpeed) / this.playerPhysics.maxSpeed;
      this.audio.update(speedRatio, this.playerPhysics.driftIntensity, this.playerPhysics.isNitroActive, true);
    } else if (this.state === 'FINISHED') {
      // Gently coast player car after finish
      this.playerPhysics.update(dt, { throttle: 0, brake: 0.4, steer: 0, drift: false, nitro: false });
      for (const ai of this.aiRacers) {
        ai.update(dt, this.playerPhysics.totalProgress);
      }
      this.audio.update(0, 0, false, false);
    }
  }

  _render(dt) {
    this.vfx.update(dt);
    this.cameraCtrl.update(dt, this.playerPhysics);
    this.engine.updateShadowTarget(this.playerPhysics.position);

    if (this.state === 'RACING' || this.state === 'COUNTDOWN') {
      this.hud.update({
        positionRank: this._getPlayerRank(),
        lap: this.playerPhysics.lap,
        totalLaps: this.totalLaps,
        raceTime: this.raceTime,
        bestLap: this.bestLapTime,
        playerCar: this.playerPhysics,
        allCars: this.allCars,
      });
    }
  }
}
