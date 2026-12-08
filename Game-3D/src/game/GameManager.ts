import * as THREE from 'three';
import type { BombSpec, CarLivery, Difficulty, GameState, GunSpec, StageConfig, WeaponUpgrades } from '../types/game';
import { BIOMES, CAR_LIVERIES, DIFFICULTY_CONFIG, STAGES } from '../config/stages';
import { BOMB_CATALOG, GUN_CATALOG } from '../config/weapons';
import { getLanguageOption } from '../config/i18n';
import { createEngine } from '../core/Engine';
import { createEventBus } from '../core/EventBus';
import { createInputManager, type InputManager } from '../core/InputManager';
import { createAudioManager } from '../core/AudioManager';
import { createTrack } from './TrackBuilder';
import { createCarModel } from './CarModel';
import { createCarPhysics, type CarPhysics } from './CarPhysics';
import { createAIRacer, type AIRacer } from './AIRacer';
import { createVFXManager } from './VFXManager';
import { createWeaponManager } from './WeaponManager';
import { createWeatherManager } from './WeatherManager';
import { createCoinManager } from './CoinManager';
import { createCameraController } from './CameraController';
import { createHUD, formatTime } from '../ui/HUD';

export type UpgradeKey = 'gun' | 'bomb' | 'armor';

export interface GameManager {
  readonly input: InputManager;
  readonly eventBus: ReturnType<typeof createEventBus>;
  readonly currentStage: StageConfig;
  readonly difficulty: Difficulty;
  readonly unlockedStageId: number;
  readonly credits: number;
  readonly upgrades: WeaponUpgrades;
  readonly ownedGuns: ReadonlySet<string>;
  readonly equippedGunId: string;
  readonly bombAmmo: Readonly<Record<string, number>>;
  readonly equippedBombId: string;
  readonly language: string;
  readonly isMuted: boolean;
  setLanguage: (code: string) => void;
  selectOrBuyGun: (gunId: string) => boolean;
  selectOrBuyBomb: (bombId: string) => boolean;
  getUpgradeCost: (key: UpgradeKey) => number;
  upgradeWeapon: (key: UpgradeKey) => boolean;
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
 * Dracula Boss duels with fire/gun weapons, player Gun/Bomb/Armor upgrades,
 * and Easy/Normal/Hard modes.
 */
export function createGameManager(container: HTMLElement): GameManager {
  const eventBus = createEventBus();
  const engine = createEngine(container);
  const input = createInputManager(eventBus);
  const audio = createAudioManager();
  const track = createTrack(engine.scene);
  const vfx = createVFXManager(engine.scene);
  const weapons = createWeaponManager(engine.scene, vfx, audio);
  const weather = createWeatherManager(engine.scene);
  const coins = createCoinManager(engine.scene, track, vfx, audio);
  const cameraCtrl = createCameraController(engine.camera);
  const hud = createHUD(track);

  let state: GameState = 'MENU';
  let difficulty: Difficulty = 'normal';
  let language = 'en';
  let isMuted = false;
  let currentStageIndex = 0;
  let unlockedStageId = 1;
  let selectedLivery: CarLivery = CAR_LIVERIES[0];

  // Persistent Credits, Weapon Arsenal & Upgrades (starts with 250 CR + Default Normal Gun + 2 Frag Bombs)
  let credits = 250;
  const ownedGuns = new Set<string>(['rusty_blaster']);
  let equippedGunId = 'rusty_blaster';
  const bombAmmo: Record<string, number> = {
    frag_bomb: 2,
    cluster_mine: 0,
    emp_shock: 0,
    dragon_napalm: 0,
    nova_nuke: 0,
  };
  let equippedBombId = 'frag_bomb';

  const upgrades: WeaponUpgrades = {
    gunLevel: 1,
    bombLevel: 1,
    armorLevel: 1,
  };

  const getEquippedGun = (): GunSpec =>
    GUN_CATALOG.find((g) => g.id === equippedGunId) ?? GUN_CATALOG[0];

  const getEquippedBomb = (): BombSpec =>
    BOMB_CATALOG.find((b) => b.id === equippedBombId) ?? BOMB_CATALOG[0];

  const selectOrBuyGun = (gunId: string): boolean => {
    const gun = GUN_CATALOG.find((g) => g.id === gunId);
    if (!gun) return false;
    if (ownedGuns.has(gunId)) {
      equippedGunId = gunId;
      eventBus.emit('upgrades:changed');
      return true;
    }
    if (credits < gun.price) return false;
    credits -= gun.price;
    ownedGuns.add(gunId);
    equippedGunId = gunId;
    eventBus.emit('upgrades:changed');
    return true;
  };

  const selectOrBuyBomb = (bombId: string): boolean => {
    const bomb = BOMB_CATALOG.find((b) => b.id === bombId);
    if (!bomb) return false;
    if ((bombAmmo[bombId] ?? 0) > 0 && equippedBombId !== bombId) {
      equippedBombId = bombId;
      eventBus.emit('upgrades:changed');
      return true;
    }
    if (credits < bomb.price) return false;
    credits -= bomb.price;
    bombAmmo[bombId] = (bombAmmo[bombId] ?? 0) + bomb.packSize;
    equippedBombId = bombId;
    eventBus.emit('upgrades:changed');
    return true;
  };

  let totalLaps = 2;
  let raceTime = 0;
  let lapStartTime = 0;
  let bestLapTime = Infinity;
  let topSpeedKmh = 0;
  let countdownTimer = 0;
  let lastCountdownBeat = -1;

  // Combat State
  let playerMaxHp = 100;
  let playerHp = 100;
  let bossMaxHp = 180;
  let bossHp = 180;
  let playerGunCooldown = 0;
  let playerBombCooldown = 0;
  let bossGunTimer = 1.2;
  let bossFireTimer = 2.8;

  let victoryAvatarIndex = 0;
  const VICTORY_AVATARS = [
    '/assets/victory-lady.jpg',
    '/assets/victory-lady-1.jpg',
    '/assets/victory-lady-2.jpg',
    '/assets/victory-lady-3.jpg',
    '/assets/victory-lady-4.jpg',
    '/assets/victory-lady-5.jpg',
    '/assets/victory-lady-6.jpg',
  ];

  const getPlayerBombMaxCooldown = (): number => Math.max(1.6, 3.6 - (upgrades.bombLevel - 1) * 0.4);

  const getUpgradeCost = (key: UpgradeKey): number => {
    const lvl =
      key === 'gun' ? upgrades.gunLevel : key === 'bomb' ? upgrades.bombLevel : upgrades.armorLevel;
    if (lvl >= 5) return 0;
    return lvl * 150;
  };

  const upgradeWeapon = (key: UpgradeKey): boolean => {
    const cost = getUpgradeCost(key);
    if (cost === 0 || credits < cost) return false;
    credits -= cost;
    if (key === 'gun') upgrades.gunLevel += 1;
    else if (key === 'bomb') upgrades.bombLevel += 1;
    else upgrades.armorLevel += 1;
    eventBus.emit('upgrades:changed');
    return true;
  };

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
      finishRace('finish_line');
    } else {
      audio.playLapChime(false);
    }
  };

  let aiRacers: AIRacer[] = [];
  let bossCar: CarPhysics | null = null;
  let allCars: CarPhysics[] = [playerPhysics];

  const clearAI = (): void => {
    for (const ai of aiRacers) {
      engine.scene.remove(ai.physics.model.root);
    }
    aiRacers = [];
    bossCar = null;
    allCars = [playerPhysics];
  };

  const spawnOpponents = (stage: StageConfig): void => {
    clearAI();
    const diffCfg = DIFFICULTY_CONFIG[difficulty];

    if (stage.isBoss) {
      const bossModel = createCarModel(0x450a0a, 0xff0033, 0xfacc15);
      bossModel.setDraculaMode(true);
      engine.scene.add(bossModel.root);

      const bossPhysics = createCarPhysics(track, bossModel, {
        isPlayer: false,
        name: stage.bossName ?? 'DRACULA',
        maxSpeed: 56 * diffCfg.aiSpeedMult,
        acceleration: 32 * diffCfg.aiSpeedMult,
      });
      bossPhysics.onCollision = (_i, pos) => vfx.emitSparks(pos);

      const bossAI = createAIRacer(bossPhysics, {
        laneBias: 0,
        baseSkill: stage.aiSkillBase * diffCfg.aiSpeedMult,
      });
      aiRacers.push(bossAI);
      bossCar = bossPhysics;
    } else {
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

    playerMaxHp = 100 + (upgrades.armorLevel - 1) * 30;
    playerHp = playerMaxHp;
    bossMaxHp = 140 + stage.id * 32;
    bossHp = bossMaxHp;
    playerGunCooldown = 0;
    playerBombCooldown = 0;
    bossGunTimer = 1.0;
    bossFireTimer = 2.4;

    weapons.clear();
    engine.applyBiomeTheme(biome);
    weather.setBiome(biome);
    track.buildStage(stage, biome);
    coins.spawnOnTrack();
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
    eventBus.emit('upgrades:changed');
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

  const finishRace = (reason: 'finish_line' | 'boss_destroyed' | 'player_wrecked'): void => {
    state = 'FINISHED';
    weapons.clear();

    const stage = STAGES[currentStageIndex];
    const rank = getPlayerRank();
    let passed = false;

    if (reason === 'boss_destroyed') {
      passed = true;
      audio.playExplosion();
      if (bossCar) vfx.emitExplosion(bossCar.position);
      vfx.emitConfetti(playerPhysics.position);
    } else if (reason === 'player_wrecked') {
      passed = false;
      audio.playExplosion();
      vfx.emitExplosion(playerPhysics.position);
    } else {
      passed = stage.isBoss ? rank === 1 : rank <= 2;
      audio.playLapChime(true);
      if (passed) vfx.emitConfetti(playerPhysics.position);
    }

    // Reward credits
    const reward = passed ? (stage.isBoss ? 350 : 200) : 75;
    credits += reward;
    eventBus.emit('upgrades:changed');

    if (passed && stage.id >= unlockedStageId && stage.id < STAGES.length) {
      unlockedStageId = stage.id + 1;
      eventBus.emit('stage:unlocked', unlockedStageId);
    }

    const badgeEl = document.getElementById('results-badge')!;
    const titleEl = document.getElementById('results-title')!;
    const nextBtn = document.getElementById('btn-next-stage')!;
    const hostessEl = document.getElementById('victory-hostess')!;

    hostessEl.classList.toggle('hidden', !passed);
    if (passed) {
      const avatarImg = document.getElementById('hostess-avatar-img') as HTMLImageElement | null;
      if (avatarImg) {
        avatarImg.src = VICTORY_AVATARS[victoryAvatarIndex % VICTORY_AVATARS.length];
        victoryAvatarIndex += 1;
      }
      const langOpt = getLanguageOption(language);
      document.getElementById('hostess-quote')!.textContent = `"${langOpt.victoryQuote}"`;
      audio.speakCheer(langOpt.victoryQuote, langOpt.speechLang);
    }

    if (reason === 'player_wrecked') {
      badgeEl.textContent = `WRECKED • +${reward} CR`;
      titleEl.textContent = `DESTROYED BY DRACULA ${stage.bossName}!`;
    } else if (reason === 'boss_destroyed') {
      badgeEl.textContent = `BOSS TAKEDOWN • +${reward} CR`;
      titleEl.textContent = `DRACULA ${stage.bossName} OBLITERATED!`;
    } else if (stage.isBoss) {
      badgeEl.textContent = passed ? `BOSS DEFEATED • +${reward} CR` : `BOSS DUEL FAILED • +${reward} CR`;
      titleEl.textContent = passed ? `${stage.bossName} VANQUISHED!` : `${stage.bossName} WINS`;
    } else {
      badgeEl.textContent = passed ? `STAGE ${stage.id} CLEAR • +${reward} CR` : `FINISH TOP 2 • +${reward} CR`;
      const titles = [
        '1ST PLACE! VICTORY',
        '2ND PLACE! QUALIFIED',
        '3RD PLACE — TRY AGAIN',
        '4TH PLACE — TRY AGAIN',
      ];
      titleEl.textContent = titles[rank - 1] || 'RACE COMPLETE';
    }

    const hasNext = passed && currentStageIndex < STAGES.length - 1;
    nextBtn.classList.toggle('hidden', !hasNext);
    if (passed && currentStageIndex === STAGES.length - 1) {
      badgeEl.textContent = `GRAND CHAMPIONSHIP COMPLETE • +${reward} CR`;
      titleEl.textContent = 'ALL 30 STAGES CONQUERED!';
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
    isMuted = audio.toggleMute();
    const label = document.getElementById('mute-label');
    if (label) label.textContent = isMuted ? 'SFX OFF' : 'SFX ON';
    eventBus.emit('audio:changed', isMuted);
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

      // Player Weapons (Gun + Bomb)
      if (playerGunCooldown > 0) playerGunCooldown -= dt;
      if (playerBombCooldown > 0) playerBombCooldown -= dt;

      if (input.gun && playerGunCooldown <= 0) {
        const gun = getEquippedGun();
        weapons.firePlayerGun(playerPhysics, gun);
        playerGunCooldown = gun.cooldown;
      }

      if (input.bomb && playerBombCooldown <= 0 && (bombAmmo[equippedBombId] ?? 0) > 0) {
        const bomb = getEquippedBomb();
        bombAmmo[equippedBombId] -= 1;
        weapons.firePlayerBomb(playerPhysics, bomb);
        playerBombCooldown = getPlayerBombMaxCooldown();
        eventBus.emit('upgrades:changed');
      }

      // Dracula Boss Attacks (Fire & Crimson Guns scale with stage power)
      if (bossCar) {
        const stagePower = STAGES[currentStageIndex].id;
        const distSq = bossCar.position.distanceToSquared(playerPhysics.position);
        if (distSq < 125 * 125) {
          bossGunTimer -= dt;
          bossFireTimer -= dt;
          const speedScale = Math.max(0.42, 1 - stagePower * 0.018);
          if (bossGunTimer <= 0) {
            weapons.fireBossGun(bossCar, playerPhysics, stagePower);
            bossGunTimer = (difficulty === 'hard' ? 0.75 : difficulty === 'easy' ? 1.45 : 1.05) * speedScale;
          }
          if (bossFireTimer <= 0) {
            weapons.fireBossFireball(bossCar, playerPhysics, stagePower);
            bossFireTimer = (difficulty === 'hard' ? 1.9 : difficulty === 'easy' ? 3.3 : 2.5) * speedScale;
          }
        }
      }

      weapons.update(
        dt,
        playerPhysics,
        bossCar,
        (dmg) => {
          playerHp = Math.max(0, playerHp - dmg);
          hud.triggerDamageFlash();
          audio.playCollision(0.7);
          if (playerHp <= 0 && state === 'RACING') {
            finishRace('player_wrecked');
          }
        },
        (dmg) => {
          bossHp = Math.max(0, bossHp - dmg);
          if (bossHp <= 0 && state === 'RACING') {
            finishRace('boss_destroyed');
          }
        }
      );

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
    track.updateEnvironment(dt);
    weather.update(dt, playerPhysics.position, state === 'RACING');
    coins.update(dt, playerPhysics, (amount) => {
      if (state === 'RACING') {
        credits += amount;
        eventBus.emit('upgrades:changed');
      }
    });
    cameraCtrl.update(dt, playerPhysics);
    engine.updateShadowTarget(playerPhysics.position);

    if (state === 'RACING' || state === 'COUNTDOWN') {
      const stage = STAGES[currentStageIndex];
      hud.update({
        positionRank: getPlayerRank(),
        totalCars: allCars.length,
        lap: playerPhysics.lap,
        totalLaps,
        raceTime,
        bestLap: bestLapTime,
        playerCar: playerPhysics,
        allCars,
        isBossStage: stage.isBoss,
        bossName: stage.bossName,
        playerHp,
        playerMaxHp,
        bossHp,
        bossMaxHp,
        bombCooldownRatio: Math.max(0, playerBombCooldown / getPlayerBombMaxCooldown()),
        bombAmmoCount: bombAmmo[equippedBombId] ?? 0,
        weather: weather.currentWeather,
        credits,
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
    get credits() {
      return credits;
    },
    get upgrades() {
      return upgrades;
    },
    get ownedGuns() {
      return ownedGuns;
    },
    get equippedGunId() {
      return equippedGunId;
    },
    get bombAmmo() {
      return bombAmmo;
    },
    get equippedBombId() {
      return equippedBombId;
    },
    get language() {
      return language;
    },
    get isMuted() {
      return isMuted;
    },
    setLanguage: (code: string) => {
      language = code;
      eventBus.emit('language:changed', code);
    },
    selectOrBuyGun,
    selectOrBuyBomb,
    getUpgradeCost,
    upgradeWeapon,
    setLivery: (livery: CarLivery) => {
      selectedLivery = livery;
      playerModel.setLivery(livery.primary, livery.accent, livery.caliper);
    },
    setDifficulty: (diff: Difficulty) => {
      difficulty = diff;
    },
    selectStage: (stageId: number) => {
      const idx = STAGES.findIndex((s) => s.id === stageId);
      if (idx >= 0) loadStageEnvironment(idx);
    },
    startRace,
    nextStage,
    pauseRace,
    resumeRace,
    enterMenu,
  };
}
