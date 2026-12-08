import * as THREE from 'three';
import type { CarLivery, Difficulty, GameState, StageConfig } from '../types/game';
import { BIOMES, CAR_LIVERIES, DIFFICULTY_CONFIG, STAGES } from '../config/stages';
import { createEngine } from '../core/Engine';
import { createEventBus } from '../core/EventBus';
import { createInputManager, type InputManager } from '../core/InputManager';
import { createAudioManager } from '../core/AudioManager';
import { createTrack } from './TrackBuilder';
import { createCarModel } from './CarModel';
import { createCarPhysics, type CarPhysics } from './CarPhysics';
import { createAIRacer, type AIRacer } from './AIRacer';
import { createVFXManager } from './VFXManager';
import { createCameraController } from './CameraController';
import { createHUD, formatTime } from '../ui/HUD';

export interface GameManager {
  readonly input: InputManager;
  readonly eventBus: ReturnType<typeof createEventBus>;
  readonly currentStage: StageConfig;
  readonly difficulty: Difficulty;
  readonly unlockedStageId: number;
  setLivery: (livery: CarLivery) => void;
  setDifficulty: (diff: Difficulty) => void;
  selectStage: (stageId: number) => void;
  startRace: () => void;
  nextStage: () => void;
  pauseRace: () => void;
  resumeRace: () => void;
  enterMenu: () => void;
}

/**
 * Functional top-level game coordinator managing 14 stages, 7 biomes,
 * Boss duels on every even stage, Easy/Normal/Hard modes, and race state.
 */
export function createGameManager(container: HTMLElement): GameManager {
  const eventBus = createEventBus();
  const engine = createEngine(container);
  const input = createInputManager(eventBus);
  const audio = createAudioManager();
  const track = createTrack(engine.scene);
  const vfx = createVFXManager(engine.scene);
  const cameraCtrl = createCameraController(engine.camera);
  const hud = createHUD(track);

  let state: GameState = 'MENU';
  let difficulty: Difficulty = 'normal';
  let currentStageIndex = 0; // 0..13 => Stage 1..14
  let unlockedStageId = 1;
  let selectedLivery: CarLivery = CAR_LIVERIES[0];

  let totalLaps = 2;
  let raceTime = 0;
  let lapStartTime = 0;
  let bestLapTime = Infinity;
  let topSpeedKmh = 0;
  let countdownTimer = 0;
  let lastCountdownBeat = -1;

  // Player Car
  const playerModel = createCarModel(
    selectedLivery.primary,
    selectedLivery.accent,
    selectedLivery.caliper
  );
  engine.scene.add(playerModel.root);

  const playerPhysics = createCarPhysics(track, playerModel, {
    isPlayer: true,
    name: 'Player',
    maxSpeed: 58,
    acceleration: 34,
  });

  playerPhysics.onCollision = (intensity, pos) => {
    audio.playCollision(intensity);
    vfx.emitSparks(pos);
  };

  playerPhysics.onLapComplete = (completedLap) => {
    const lapDuration = raceTime - lapStartTime;
    lapStartTime = raceTime;
    if (lapDuration < bestLapTime && lapDuration > 3) {
      bestLapTime = lapDuration;
    }
    if (completedLap >= totalLaps) {
      finishRace();
    } else {
      audio.playLapChime(false);
    }
  };

  // AI Pool (up to 3 rivals, Boss stages use 1 Boss rival)
  let aiRacers: AIRacer[] = [];
  let allCars: CarPhysics[] = [playerPhysics];

  const clearAI = (): void => {
    for (const ai of aiRacers) {
      engine.scene.remove(ai.physics.model.root);
    }
    aiRacers = [];
    allCars = [playerPhysics];
  };

  const spawnOpponents = (stage: StageConfig): void => {
    clearAI();
    const diffCfg = DIFFICULTY_CONFIG[difficulty];

    if (stage.isBoss) {
      // 1v1 BOSS DUEL
      const bossModel = createCarModel(
        stage.bossColor ?? 0x111827,
        stage.bossAccent ?? 0xf43f5e,
        0xfacc15
      );
      bossModel.setBossGlow(true, stage.bossAccent ?? 0xf43f5e);
      engine.scene.add(bossModel.root);

      const bossPhysics = createCarPhysics(track, bossModel, {
        isPlayer: false,
        name: stage.bossName ?? 'BOSS',
        maxSpeed: 57 * diffCfg.aiSpeedMult,
        acceleration: 33 * diffCfg.aiSpeedMult,
      });
      bossPhysics.onCollision = (_i, pos) => vfx.emitSparks(pos);

      const bossAI = createAIRacer(bossPhysics, {
        laneBias: 0,
        baseSkill: stage.aiSkillBase * diffCfg.aiSpeedMult,
      });
      aiRacers.push(bossAI);
    } else {
      // 4-car Grand Prix (3 AI rivals)
      const aiLiveries = CAR_LIVERIES.filter((l) => l.id !== selectedLivery.id);
      const laneBiases = [-2.6, 2.6, 0];
      const skillOffsets = [0.02, -0.02, -0.05];

      for (let i = 0; i < 3; i++) {
        const liv = aiLiveries[i % aiLiveries.length];
        const model = createCarModel(liv.primary, liv.accent, liv.caliper);
        engine.scene.add(model.root);

        const physics = createCarPhysics(track, model, {
          isPlayer: false,
          name: `Rival ${i + 1}`,
          maxSpeed: 55 * diffCfg.aiSpeedMult,
          acceleration: 31 * diffCfg.aiSpeedMult,
        });
        physics.onCollision = (_i, pos) => vfx.emitSparks(pos);

        aiRacers.push(
          createAIRacer(physics, {
            laneBias: laneBiases[i],
            baseSkill: (stage.aiSkillBase + skillOffsets[i]) * diffCfg.aiSpeedMult,
          })
        );
      }
    }

    allCars = [playerPhysics, ...aiRacers.map((a) => a.physics)];
  };

  const positionGrid = (): void => {
    const N = track.sampleCount;
    const gridSlots = [
      { idx: N - 6, lat: -3.2 },
      { idx: N - 6, lat: 3.2 },
      { idx: N - 11, lat: -3.2 },
      { idx: N - 11, lat: 3.2 },
    ];

    allCars.forEach((car, i) => {
      car.lap = 1;
      car.nitro = 100;
      car.driftScore = 0;
      car.totalProgress = 0;
      const slot = gridSlots[i] ?? { idx: N - 12, lat: 0 };
      car.resetToTrack(slot.idx, slot.lat);
    });
  };

  const loadStageEnvironment = (stageIndex: number): void => {
    currentStageIndex = Math.max(0, Math.min(STAGES.length - 1, stageIndex));
    const stage = STAGES[currentStageIndex];
    const biome = BIOMES[stage.biome];
    const diffCfg = DIFFICULTY_CONFIG[difficulty];

    totalLaps = stage.baseLaps + diffCfg.lapDelta;
    playerPhysics.maxSpeed = diffCfg.playerMaxSpeed;
    playerPhysics.nitroRechargeMult = diffCfg.nitroRechargeMult;

    engine.applyBiomeTheme(biome);
    track.buildStage(stage, biome);
    hud.recomputeMinimap();
    hud.setStageBanner(stage, biome.name);
    spawnOpponents(stage);
    positionGrid();
  };

  const getPlayerRank = (): number => {
    let rank = 1;
    for (const ai of aiRacers) {
      if (ai.physics.totalProgress > playerPhysics.totalProgress) rank++;
    }
    return rank;
  };

  const enterMenu = (): void => {
    state = 'MENU';
    loadStageEnvironment(currentStageIndex);
    track.setStartLights('off');
    hud.setVisible(false);
    hud.showCountdown(null);

    document.getElementById('menu-overlay')!.classList.remove('hidden');
    document.getElementById('pause-overlay')!.classList.add('hidden');
    document.getElementById('results-overlay')!.classList.add('hidden');

    cameraCtrl.mode = 'SHOWCASE';
  };

  const startRace = (): void => {
    audio.init();
    loadStageEnvironment(currentStageIndex);

    state = 'COUNTDOWN';
    raceTime = 0;
    lapStartTime = 0;
    bestLapTime = Infinity;
    topSpeedKmh = 0;
    countdownTimer = 3.2;
    lastCountdownBeat = 4;

    cameraCtrl.mode = 'CHASE';
    cameraCtrl.snapTo(playerPhysics);

    document.getElementById('menu-overlay')!.classList.add('hidden');
    document.getElementById('pause-overlay')!.classList.add('hidden');
    document.getElementById('results-overlay')!.classList.add('hidden');

    hud.setVisible(true);
    track.setStartLights('red');
  };

  const nextStage = (): void => {
    if (currentStageIndex < STAGES.length - 1) {
      currentStageIndex += 1;
    } else {
      currentStageIndex = 0;
    }
    eventBus.emit('stage:changed', STAGES[currentStageIndex].id);
    startRace();
  };

  const pauseRace = (): void => {
    if (state !== 'RACING') return;
    state = 'PAUSED';
    document.getElementById('pause-overlay')!.classList.remove('hidden');
    audio.update(0, 0, false, false);
  };

  const resumeRace = (): void => {
    if (state !== 'PAUSED') return;
    state = 'RACING';
    document.getElementById('pause-overlay')!.classList.add('hidden');
  };

  const finishRace = (): void => {
    state = 'FINISHED';
    audio.playLapChime(true);
    vfx.emitConfetti(playerPhysics.position);

    const stage = STAGES[currentStageIndex];
    const rank = getPlayerRank();
    const passed = stage.isBoss ? rank === 1 : rank <= 2;

    if (passed && stage.id >= unlockedStageId && stage.id < STAGES.length) {
      unlockedStageId = stage.id + 1;
      eventBus.emit('stage:unlocked', unlockedStageId);
    }

    const badgeEl = document.getElementById('results-badge')!;
    const titleEl = document.getElementById('results-title')!;
    const nextBtn = document.getElementById('btn-next-stage')!;

    if (stage.isBoss) {
      badgeEl.textContent = passed ? `BOSS DEFEATED • STAGE ${stage.id}` : `BOSS DUEL FAILED`;
      titleEl.textContent = passed ? `${stage.bossName} VANQUISHED!` : `${stage.bossName} WINS`;
    } else {
      badgeEl.textContent = passed ? `STAGE ${stage.id} CLEAR` : `FINISH TOP 2 TO ADVANCE`;
      const titles = ['1ST PLACE! VICTORY', '2ND PLACE! QUALIFIED', '3RD PLACE — TRY AGAIN', '4TH PLACE — TRY AGAIN'];
      titleEl.textContent = titles[rank - 1] || 'RACE COMPLETE';
    }

    const hasNext = passed && currentStageIndex < STAGES.length - 1;
    nextBtn.classList.toggle('hidden', !hasNext);
    if (passed && currentStageIndex === STAGES.length - 1) {
      badgeEl.textContent = 'GRAND CHAMPIONSHIP COMPLETE!';
      titleEl.textContent = 'ALL 14 STAGES CONQUERED!';
    }

    document.getElementById('res-total-time')!.textContent = formatTime(raceTime);
    document.getElementById('res-best-lap')!.textContent = formatTime(bestLapTime);
    document.getElementById('res-top-speed')!.textContent = `${Math.round(topSpeedKmh)} KM/H`;
    document.getElementById('res-drift-score')!.textContent = String(Math.round(playerPhysics.driftScore));

    document.getElementById('results-overlay')!.classList.remove('hidden');
  };

  const resolveCarCollisions = (): void => {
    const minDist = 2.6;
    const minDistSq = minDist * minDist;

    for (let i = 0; i < allCars.length; i++) {
      for (let j = i + 1; j < allCars.length; j++) {
        const a = allCars[i];
        const b = allCars[j];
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
              audio.playCollision(Math.min(1, Math.abs(relDot) / 22));
              vfx.emitSparks(
                new THREE.Vector3(
                  (a.position.x + b.position.x) * 0.5,
                  a.position.y + 0.5,
                  (a.position.z + b.position.z) * 0.5
                )
              );
            }
          }
        }
      }
    }
  };

  eventBus.on('input:camera', () => {
    if (state === 'RACING' || state === 'COUNTDOWN') cameraCtrl.cycleRaceMode();
  });
  eventBus.on('input:reset', () => {
    if (state === 'RACING') playerPhysics.resetToTrack(playerPhysics.sampleIndex, 0);
  });
  eventBus.on('input:pause', () => {
    if (state === 'RACING') pauseRace();
    else if (state === 'PAUSED') resumeRace();
  });
  eventBus.on('input:mute', () => {
    const muted = audio.toggleMute();
    const label = document.getElementById('mute-label');
    if (label) label.textContent = muted ? 'SFX OFF' : 'SFX ON';
  });

  const fixedUpdate = (dt: number): void => {
    input.update(dt);

    if (state === 'MENU' || state === 'PAUSED') {
      audio.update(0, 0, false, false);
      return;
    }

    if (state === 'COUNTDOWN') {
      countdownTimer -= dt;
      const ceil = Math.ceil(countdownTimer);
      if (ceil !== lastCountdownBeat && ceil >= 1 && ceil <= 3) {
        lastCountdownBeat = ceil;
        hud.showCountdown(String(ceil));
        audio.playCountdownBeep(false);
      }

      if (countdownTimer <= 0) {
        state = 'RACING';
        track.setStartLights('green');
        hud.showCountdown('GO!');
        audio.playCountdownBeep(true);
        setTimeout(() => {
          if (state === 'RACING') hud.showCountdown(null);
        }, 750);
      }
      audio.update(0.15, 0, false, true);
      return;
    }

    if (state === 'RACING') {
      raceTime += dt;
      playerPhysics.update(dt, {
        throttle: input.throttle,
        brake: input.brake,
        steer: input.steer,
        drift: input.drift,
        nitro: input.nitro,
      });

      for (const ai of aiRacers) {
        ai.update(dt, playerPhysics.totalProgress);
      }
      resolveCarCollisions();

      const kmh = Math.abs(playerPhysics.forwardSpeed) * 3.6;
      if (kmh > topSpeedKmh) topSpeedKmh = kmh;

      for (const car of allCars) {
        if (car.driftIntensity > 0.3) vfx.emitDriftSmoke(car);
        if (car.isNitroActive) vfx.emitNitroFlame(car);
      }

      const speedRatio = Math.abs(playerPhysics.forwardSpeed) / playerPhysics.maxSpeed;
      audio.update(speedRatio, playerPhysics.driftIntensity, playerPhysics.isNitroActive, true);
    } else if (state === 'FINISHED') {
      playerPhysics.update(dt, { throttle: 0, brake: 0.4, steer: 0, drift: false, nitro: false });
      for (const ai of aiRacers) {
        ai.update(dt, playerPhysics.totalProgress);
      }
      audio.update(0, 0, false, false);
    }
  };

  const render = (dt: number): void => {
    vfx.update(dt);
    cameraCtrl.update(dt, playerPhysics);
    engine.updateShadowTarget(playerPhysics.position);

    if (state === 'RACING' || state === 'COUNTDOWN') {
      hud.update({
        positionRank: getPlayerRank(),
        totalCars: allCars.length,
        lap: playerPhysics.lap,
        totalLaps,
        raceTime,
        bestLap: bestLapTime,
        playerCar: playerPhysics,
        allCars,
      });
    }
  };

  enterMenu();
  engine.start(fixedUpdate, render);

  return {
    input,
    eventBus,
    get currentStage() {
      return STAGES[currentStageIndex];
    },
    get difficulty() {
      return difficulty;
    },
    get unlockedStageId() {
      return unlockedStageId;
    },
    setLivery: (livery: CarLivery) => {
      selectedLivery = livery;
      playerModel.setLivery(livery.primary, livery.accent, livery.caliper);
    },
    setDifficulty: (diff: Difficulty) => {
      difficulty = diff;
    },
    selectStage: (stageId: number) => {
      const idx = STAGES.findIndex((s) => s.id === stageId);
      if (idx >= 0) {
        loadStageEnvironment(idx);
      }
    },
    startRace,
    nextStage,
    pauseRace,
    resumeRace,
    enterMenu,
  };
}
