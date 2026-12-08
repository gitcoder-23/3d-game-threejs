import React, { useEffect, useRef } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { Renderer } from 'expo-three';
import * as THREE from 'three';
import type {
  BombSpec,
  CameraMode,
  CarLivery,
  ControlInputs,
  Difficulty,
  GunSpec,
  RacePhase,
  RaceResult,
  RaceTelemetry,
  StageConfig,
} from '../types/game';
import { BIOMES, CAR_LIVERIES, DIFFICULTY_CONFIG } from '../config/stages';
import { createCarModel } from '../engine/carModel';
import { createTrack } from '../engine/trackBuilder';
import { createAIRacer, createCarPhysics, type AIRacer, type CarPhysics } from '../engine/carPhysics';
import {
  createCoinManager,
  createVFXManager,
  createWeaponManager,
  createWeatherManager,
} from '../engine/vfxAndWeather';

export interface RaceCanvasProps {
  mode: 'SHOWCASE' | 'RACE';
  stage: StageConfig;
  difficulty: Difficulty;
  livery: CarLivery;
  equippedGun: GunSpec;
  equippedBomb: BombSpec;
  bombAmmo: number;
  paused: boolean;
  cameraToggleTick: number;
  resetTick: number;
  controlsRef: React.MutableRefObject<ControlInputs>;
  onTelemetry: (t: RaceTelemetry) => void;
  onCoinCollect: (amount: number) => void;
  onBombConsumed: () => void;
  onRaceFinish: (result: RaceResult) => void;
}

export const RaceCanvas3D: React.FC<RaceCanvasProps> = ({
  mode,
  stage,
  difficulty,
  livery,
  equippedGun,
  equippedBomb,
  bombAmmo,
  paused,
  cameraToggleTick,
  resetTick,
  controlsRef,
  onTelemetry,
  onCoinCollect,
  onBombConsumed,
  onRaceFinish,
}) => {
  const rafRef = useRef<number | null>(null);
  const propsRef = useRef({
    mode,
    stage,
    difficulty,
    livery,
    equippedGun,
    equippedBomb,
    bombAmmo,
    paused,
    onTelemetry,
    onCoinCollect,
    onBombConsumed,
    onRaceFinish,
  });
  propsRef.current = {
    mode,
    stage,
    difficulty,
    livery,
    equippedGun,
    equippedBomb,
    bombAmmo,
    paused,
    onTelemetry,
    onCoinCollect,
    onBombConsumed,
    onRaceFinish,
  };

  const simRef = useRef<{
    reloadStage: (st: StageConfig, diff: Difficulty, modeVal: 'SHOWCASE' | 'RACE') => void;
    updateLivery: (liv: CarLivery) => void;
    toggleCamera: () => void;
    resetCar: () => void;
  } | null>(null);

  // Sync stage/mode changes
  useEffect(() => {
    simRef.current?.reloadStage(stage, difficulty, mode);
  }, [stage, difficulty, mode]);

  useEffect(() => {
    simRef.current?.updateLivery(livery);
  }, [livery]);

  useEffect(() => {
    if (cameraToggleTick > 0) simRef.current?.toggleCamera();
  }, [cameraToggleTick]);

  useEffect(() => {
    if (resetTick > 0) simRef.current?.resetCar();
  }, [resetTick]);

  // Web keyboard support
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const keys = new Set<string>();
    const onDown = (e: KeyboardEvent) => {
      keys.add(e.code);
      syncKeys();
    };
    const onUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
      syncKeys();
    };
    const syncKeys = () => {
      const c = controlsRef.current;
      c.throttle = keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0;
      c.brake = keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0;
      c.steer = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
      c.drift = keys.has('Space');
      c.nitro = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyN');
      c.gun = keys.has('KeyF') || keys.has('KeyJ');
      c.bomb = keys.has('KeyG') || keys.has('KeyB');
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [controlsRef]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const onContextCreate = async (gl: ExpoWebGLRenderingContext): Promise<void> => {
    const renderer = new Renderer({ gl });
    renderer.setSize(gl.drawingBufferWidth, gl.drawingBufferHeight);
    renderer.setClearColor(0x070d1f, 1);

    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0x142038, 0.0022);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(
      62,
      gl.drawingBufferWidth / Math.max(1, gl.drawingBufferHeight),
      0.3,
      900
    );

    const hemi = new THREE.HemisphereLight(0x8ec5fc, 0x1e293b, 0.9);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.0);
    sun.position.set(100, 130, 70);
    scene.add(sun);

    const track = createTrack(scene);
    const vfx = createVFXManager(scene);
    const weather = createWeatherManager(scene);
    const coins = createCoinManager(scene, track, vfx);
    const weapons = createWeaponManager(scene, vfx);

    const playerModel = createCarModel(livery.primary, livery.accent, livery.caliper);
    scene.add(playerModel.root);
    const playerPhysics = createCarPhysics(track, playerModel, { isPlayer: true, name: 'Player' });

    let aiRacers: AIRacer[] = [];
    let bossCar: CarPhysics | null = null;
    let allCars: CarPhysics[] = [playerPhysics];

    let phase: RacePhase = 'COUNTDOWN';
    let camMode: CameraMode = mode === 'SHOWCASE' ? 'SHOWCASE' : 'CHASE';
    let showcaseAngle = 0;
    const camPos = new THREE.Vector3();
    const camLook = new THREE.Vector3();

    let totalLaps = 2;
    let raceTime = 0;
    let lapStart = 0;
    let bestLap = Infinity;
    let topSpeedKmh = 0;
    let countdownTimer = 3.2;
    let playerHp = 100;
    let playerMaxHp = 100;
    let bossHp = 180;
    let bossMaxHp = 180;
    let gunCd = 0;
    let bombCd = 0;
    let bossGunTimer = 1.1;
    let bossFireTimer = 2.5;
    let damageFlash = false;
    let minimapPts: Array<{ x: number; y: number }> = [];

    const computeMinimap = (): void => {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (const s of track.samples) {
        if (s.pos.x < minX) minX = s.pos.x;
        if (s.pos.x > maxX) maxX = s.pos.x;
        if (s.pos.z < minZ) minZ = s.pos.z;
        if (s.pos.z > maxZ) maxZ = s.pos.z;
      }
      const span = Math.max(maxX - minX, maxZ - minZ, 1);
      minimapPts = track.samples
        .filter((_, idx) => idx % 6 === 0)
        .map((s) => ({
          x: ((s.pos.x - minX) / span) * 86 + 7,
          y: ((s.pos.z - minZ) / span) * 86 + 7,
        }));
    };

    const finish = (reason: RaceResult['reason']): void => {
      if (phase === 'FINISHED') return;
      phase = 'FINISHED';
      weapons.clear();
      const st = propsRef.current.stage;
      let rank = 1;
      for (const ai of aiRacers) {
        if (ai.physics.totalProgress > playerPhysics.totalProgress) rank++;
      }
      const passed =
        reason === 'boss_destroyed'
          ? true
          : reason === 'player_wrecked'
            ? false
            : st.isBoss
              ? rank === 1
              : rank <= 2;

      if (reason === 'boss_destroyed' && bossCar) vfx.emitExplosion(bossCar.position);
      if (reason === 'player_wrecked') vfx.emitExplosion(playerPhysics.position);
      if (passed) vfx.emitConfetti(playerPhysics.position);

      propsRef.current.onRaceFinish({
        passed,
        reason,
        rank,
        totalTime: raceTime,
        bestLap,
        topSpeedKmh,
        driftScore: Math.round(playerPhysics.driftScore),
        rewardCredits: passed ? (st.isBoss ? 350 : 200) : 75,
      });
    };

    playerPhysics.onCollision = (_i, pos) => vfx.emitSparks(pos);
    playerPhysics.onLapComplete = (completed) => {
      const dur = raceTime - lapStart;
      lapStart = raceTime;
      if (dur < bestLap && dur > 3) bestLap = dur;
      if (completed >= totalLaps) finish('finish_line');
    };

    const reloadStage = (st: StageConfig, diff: Difficulty, modeVal: 'SHOWCASE' | 'RACE'): void => {
      const biome = BIOMES[st.biome];
      const diffCfg = DIFFICULTY_CONFIG[diff];
      renderer.setClearColor(biome.skyMid, 1);
      fog.color.setHex(biome.fogColor);
      fog.density = biome.fogDensity;
      sun.color.setHex(biome.sunColor);
      sun.intensity = biome.sunIntensity;
      hemi.color.setHex(biome.hemiSky);
      hemi.groundColor.setHex(biome.hemiGround);

      weather.setBiome(biome);
      track.buildStage(st, biome);
      coins.spawnOnTrack();
      computeMinimap();
      weapons.clear();

      for (const ai of aiRacers) scene.remove(ai.physics.model.root);
      aiRacers = [];
      bossCar = null;

      if (st.isBoss) {
        const bModel = createCarModel(0x450a0a, 0xff0033, 0xfacc15);
        bModel.setDraculaMode(true);
        scene.add(bModel.root);
        const bPhys = createCarPhysics(track, bModel, {
          isPlayer: false,
          name: st.bossName ?? 'DRACULA',
          maxSpeed: 56 * diffCfg.aiSpeedMult,
          acceleration: 32 * diffCfg.aiSpeedMult,
        });
        aiRacers.push(createAIRacer(bPhys, { laneBias: 0, baseSkill: st.aiSkillBase * diffCfg.aiSpeedMult }));
        bossCar = bPhys;
      } else {
        const livs = CAR_LIVERIES.filter((l) => l.id !== propsRef.current.livery.id);
        [-2.6, 2.6, 0].forEach((lane, i) => {
          const l = livs[i % livs.length];
          const m = createCarModel(l.primary, l.accent, l.caliper);
          scene.add(m.root);
          const p = createCarPhysics(track, m, {
            isPlayer: false,
            maxSpeed: 55 * diffCfg.aiSpeedMult,
            acceleration: 31 * diffCfg.aiSpeedMult,
          });
          aiRacers.push(createAIRacer(p, { laneBias: lane, baseSkill: st.aiSkillBase * diffCfg.aiSpeedMult }));
        });
      }

      allCars = [playerPhysics, ...aiRacers.map((a) => a.physics)];
      const N = track.sampleCount;
      const slots = [
        { idx: N - 6, lat: -3.2 },
        { idx: N - 6, lat: 3.2 },
        { idx: N - 11, lat: -3.2 },
        { idx: N - 11, lat: 3.2 },
      ];
      allCars.forEach((c, idx) => {
        c.lap = 1;
        c.nitro = 100;
        c.driftScore = 0;
        c.totalProgress = 0;
        const sl = slots[idx] ?? { idx: N - 12, lat: 0 };
        c.resetToTrack(sl.idx, sl.lat);
      });

      totalLaps = st.baseLaps + diffCfg.lapDelta;
      playerPhysics.maxSpeed = diffCfg.playerMaxSpeed;
      playerPhysics.nitroRechargeMult = diffCfg.nitroRechargeMult;
      raceTime = 0;
      lapStart = 0;
      bestLap = Infinity;
      topSpeedKmh = 0;
      countdownTimer = 3.2;
      playerMaxHp = 100;
      playerHp = 100;
      bossMaxHp = 140 + st.id * 32;
      bossHp = bossMaxHp;
      gunCd = 0;
      bombCd = 0;
      phase = modeVal === 'SHOWCASE' ? 'RACING' : 'COUNTDOWN';
      camMode = modeVal === 'SHOWCASE' ? 'SHOWCASE' : 'CHASE';
      track.setStartLights(modeVal === 'SHOWCASE' ? 'off' : 'red');

      const fwd = new THREE.Vector3(-Math.sin(playerPhysics.heading), 0, -Math.cos(playerPhysics.heading));
      camPos.copy(playerPhysics.position).addScaledVector(fwd, -8).add(new THREE.Vector3(0, 3.5, 0));
      camLook.copy(playerPhysics.position).addScaledVector(fwd, 10);
    };

    simRef.current = {
      reloadStage,
      updateLivery: (liv) => playerModel.setLivery(liv.primary, liv.accent, liv.caliper),
      toggleCamera: () => {
        camMode = camMode === 'CHASE' ? 'HOOD' : 'CHASE';
      },
      resetCar: () => playerPhysics.resetToTrack(playerPhysics.sampleIndex, 0),
    };

    reloadStage(propsRef.current.stage, propsRef.current.difficulty, propsRef.current.mode);

    let lastNow = Date.now();
    let telemetryTimer = 0;

    const loop = (): void => {
      rafRef.current = requestAnimationFrame(loop);
      const now = Date.now();
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;

      const cur = propsRef.current;

      if (cur.mode === 'RACE' && !cur.paused) {
        if (phase === 'COUNTDOWN') {
          countdownTimer -= dt;
          if (countdownTimer <= 0) {
            phase = 'RACING';
            track.setStartLights('green');
          }
        } else if (phase === 'RACING') {
          raceTime += dt;
          // Auto-accelerate when race starts (like mobile racing games) unless braking
          const activeControls = {
            ...controlsRef.current,
            throttle:
              controlsRef.current.brake > 0.1
                ? 0
                : Math.max(0.92, controlsRef.current.throttle),
          };
          playerPhysics.update(dt, activeControls);
          for (const ai of aiRacers) ai.update(dt, playerPhysics.totalProgress);

          if (gunCd > 0) gunCd -= dt;
          if (bombCd > 0) bombCd -= dt;
          if (controlsRef.current.gun && gunCd <= 0) {
            weapons.firePlayerGun(playerPhysics, cur.equippedGun);
            gunCd = cur.equippedGun.cooldown;
          }
          if (controlsRef.current.bomb && bombCd <= 0 && cur.bombAmmo > 0) {
            weapons.firePlayerBomb(playerPhysics, cur.equippedBomb);
            bombCd = 2.8;
            cur.onBombConsumed();
          }

          if (bossCar) {
            const stPower = cur.stage.id;
            const dSq = bossCar.position.distanceToSquared(playerPhysics.position);
            if (dSq < 125 * 125) {
              bossGunTimer -= dt;
              bossFireTimer -= dt;
              const sc = Math.max(0.45, 1 - stPower * 0.018);
              if (bossGunTimer <= 0) {
                weapons.fireBossGun(bossCar, playerPhysics, stPower);
                bossGunTimer = 1.05 * sc;
              }
              if (bossFireTimer <= 0) {
                weapons.fireBossFireball(bossCar, playerPhysics, stPower);
                bossFireTimer = 2.5 * sc;
              }
            }
          }

          weapons.update(
            dt,
            playerPhysics,
            bossCar,
            (dmg) => {
              playerHp = Math.max(0, playerHp - dmg);
              damageFlash = true;
              setTimeout(() => {
                damageFlash = false;
              }, 200);
              if (playerHp <= 0) finish('player_wrecked');
            },
            (dmg) => {
              bossHp = Math.max(0, bossHp - dmg);
              if (bossHp <= 0) finish('boss_destroyed');
            }
          );

          coins.update(dt, playerPhysics, cur.onCoinCollect);

          const kmh = Math.abs(playerPhysics.forwardSpeed) * 3.6;
          if (kmh > topSpeedKmh) topSpeedKmh = kmh;
          for (const c of allCars) {
            if (c.driftIntensity > 0.3) vfx.emitDriftSmoke(c);
            if (c.isNitroActive) vfx.emitNitroFlame(c);
          }
        }
      }

      vfx.update(dt);
      track.updateEnvironment(dt);
      weather.update(dt, playerPhysics.position, cur.mode === 'RACE' && phase === 'RACING' && !cur.paused);

      // Camera
      const fwd = new THREE.Vector3(-Math.sin(playerPhysics.heading), 0, -Math.cos(playerPhysics.heading));
      if (camMode === 'SHOWCASE') {
        showcaseAngle += dt * 0.42;
        camPos.lerp(
          new THREE.Vector3(
            playerPhysics.position.x + Math.cos(showcaseAngle) * 6.5,
            playerPhysics.position.y + 2.3,
            playerPhysics.position.z + Math.sin(showcaseAngle) * 6.5
          ),
          Math.min(1, 6 * dt)
        );
        camLook.lerp(new THREE.Vector3(playerPhysics.position.x, playerPhysics.position.y + 0.7, playerPhysics.position.z), Math.min(1, 8 * dt));
      } else if (camMode === 'HOOD') {
        camPos.lerp(playerPhysics.position.clone().addScaledVector(fwd, 0.35).add(new THREE.Vector3(0, 1.48, 0)), Math.min(1, 20 * dt));
        camLook.lerp(playerPhysics.position.clone().addScaledVector(fwd, 24).add(new THREE.Vector3(0, 1.1, 0)), Math.min(1, 20 * dt));
      } else {
        const distBack = 7.8 + (playerPhysics.isNitroActive ? 0.9 : 0);
        camPos.lerp(playerPhysics.position.clone().addScaledVector(fwd, -distBack).add(new THREE.Vector3(0, 3.4, 0)), Math.min(1, 8.5 * dt));
        camLook.lerp(playerPhysics.position.clone().addScaledVector(fwd, 11).add(new THREE.Vector3(0, 1.0, 0)), Math.min(1, 12 * dt));
      }
      camera.position.copy(camPos);
      camera.lookAt(camLook);

      renderer.render(scene, camera);
      gl.endFrameEXP();

      // Emit telemetry ~20fps
      telemetryTimer += dt;
      if (cur.mode === 'RACE' && telemetryTimer >= 0.05) {
        telemetryTimer = 0;
        let rank = 1;
        for (const ai of aiRacers) {
          if (ai.physics.totalProgress > playerPhysics.totalProgress) rank++;
        }
        const kmh = Math.round(Math.abs(playerPhysics.forwardSpeed) * 3.6);
        const gear =
          playerPhysics.forwardSpeed < -1
            ? 'R'
            : kmh > 5
              ? String(Math.min(6, 1 + Math.floor(kmh / 42)))
              : 'N';

        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const s of track.samples) {
          if (s.pos.x < minX) minX = s.pos.x;
          if (s.pos.x > maxX) maxX = s.pos.x;
          if (s.pos.z < minZ) minZ = s.pos.z;
          if (s.pos.z > maxZ) maxZ = s.pos.z;
        }
        const span = Math.max(maxX - minX, maxZ - minZ, 1);

        cur.onTelemetry({
          phase,
          countdownText:
            phase === 'COUNTDOWN'
              ? String(Math.max(1, Math.ceil(countdownTimer)))
              : raceTime < 0.75 && phase === 'RACING'
                ? 'GO!'
                : null,
          positionRank: rank,
          totalCars: allCars.length,
          lap: playerPhysics.lap,
          totalLaps,
          raceTime,
          bestLap,
          speedKmh: kmh,
          gear,
          nitroPct: Math.round(playerPhysics.nitro),
          driftScore: Math.round(playerPhysics.driftScore),
          isDrifting: playerPhysics.driftIntensity > 0.3,
          wrongWay: playerPhysics.wrongWay,
          weather: weather.currentWeather,
          isBossStage: cur.stage.isBoss,
          bossName: cur.stage.bossName,
          playerHp,
          playerMaxHp,
          bossHp,
          bossMaxHp,
          damageFlash,
          bombCooldownRatio: Math.max(0, bombCd / 2.8),
          minimapPoints: minimapPts,
          minimapCars: allCars.map((c) => ({
            x: ((c.position.x - minX) / span) * 86 + 7,
            y: ((c.position.z - minZ) / span) * 86 + 7,
            isPlayer: c.isPlayer,
          })),
        });
      }
    };

    rafRef.current = requestAnimationFrame(loop);
  };

  return <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} />;
};
