import type { StageConfig } from '../types/game';
import type { Track } from '../game/TrackBuilder';
import type { CarPhysics } from '../game/CarPhysics';
import { WEATHER_LABELS, type WeatherKind } from '../game/WeatherManager';

export interface HUDUpdatePayload {
  positionRank: number;
  totalCars: number;
  lap: number;
  totalLaps: number;
  raceTime: number;
  bestLap: number;
  playerCar: CarPhysics;
  allCars: CarPhysics[];
  isBossStage: boolean;
  bossName?: string;
  playerHp: number;
  playerMaxHp: number;
  bossHp: number;
  bossMaxHp: number;
  bombCooldownRatio: number;
  bombAmmoCount: number;
  weather: WeatherKind;
  credits: number;
}

export interface HUD {
  recomputeMinimap: () => void;
  setStageBanner: (stage: StageConfig, biomeName: string) => void;
  setVisible: (visible: boolean) => void;
  showCountdown: (text: string | null) => void;
  triggerDamageFlash: () => void;
  update: (payload: HUDUpdatePayload) => void;
}

export function formatTime(sec: number): string {
  if (!sec || sec < 0 || !Number.isFinite(sec)) return '--:--.--';
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  const whole = Math.floor(rem);
  const hundredths = Math.floor((rem - whole) * 100);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

/**
 * Functional motorsport telemetry HUD, SVG tachometer, stage/boss banner,
 * and live 2D track minimap.
 */
export function createHUD(track: Track): HUD {
  const root = document.getElementById('hud')!;
  const posEl = document.getElementById('hud-pos')!;
  const posSuffixEl = document.getElementById('hud-pos-suffix')!;
  const posTotalEl = document.getElementById('hud-pos-total')!;
  const lapEl = document.getElementById('hud-lap')!;
  const timeEl = document.getElementById('hud-time')!;
  const bestLapEl = document.getElementById('hud-best-lap')!;
  const speedEl = document.getElementById('hud-speed')!;
  const gearEl = document.getElementById('hud-gear')!;
  const tachArcEl = document.getElementById('tach-arc')!;
  const nitroBarEl = document.getElementById('hud-nitro-bar')!;
  const nitroPctEl = document.getElementById('hud-nitro-pct')!;
  const wrongWayEl = document.getElementById('wrong-way-alert')!;
  const driftToastEl = document.getElementById('drift-toast')!;
  const driftPointsEl = document.getElementById('drift-points')!;
  const countdownOverlayEl = document.getElementById('countdown-overlay')!;
  const countdownTextEl = document.getElementById('countdown-text')!;
  const stageBannerEl = document.getElementById('hud-stage-banner')!;
  const weatherPillEl = document.getElementById('hud-weather-pill')!;
  const coinsPillEl = document.getElementById('hud-coins-pill')!;
  const bossCombatHudEl = document.getElementById('boss-combat-hud')!;
  const bossNameLabelEl = document.getElementById('boss-name-label')!;
  const playerHpFillEl = document.getElementById('player-hp-fill')!;
  const bossHpFillEl = document.getElementById('boss-hp-fill')!;
  const damageFlashEl = document.getElementById('damage-flash')!;
  const bombBtnEl = document.getElementById('touch-bomb-btn');

  const minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
  const minimapCtx = minimapCanvas.getContext('2d')!;

  let mapTransform = { minX: 0, minZ: 0, scale: 1, offsetX: 0, offsetY: 0 };

  const recomputeMinimap = (): void => {
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (const s of track.samples) {
      if (s.pos.x < minX) minX = s.pos.x;
      if (s.pos.x > maxX) maxX = s.pos.x;
      if (s.pos.z < minZ) minZ = s.pos.z;
      if (s.pos.z > maxZ) maxZ = s.pos.z;
    }
    const pad = 20;
    const w = minimapCanvas.width;
    const h = minimapCanvas.height;
    const spanX = maxX - minX || 1;
    const spanZ = maxZ - minZ || 1;
    const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);

    mapTransform = {
      minX,
      minZ,
      scale,
      offsetX: (w - spanX * scale) / 2,
      offsetY: (h - spanZ * scale) / 2,
    };
  };

  const toMapCoord = (pos: { x: number; z: number }): { x: number; y: number } => ({
    x: mapTransform.offsetX + (pos.x - mapTransform.minX) * mapTransform.scale,
    y: mapTransform.offsetY + (pos.z - mapTransform.minZ) * mapTransform.scale,
  });

  const triggerDamageFlash = (): void => {
    damageFlashEl.classList.remove('hidden');
    damageFlashEl.style.animation = 'none';
    void damageFlashEl.offsetWidth;
    damageFlashEl.style.animation = '';
    setTimeout(() => damageFlashEl.classList.add('hidden'), 240);
  };

  const setStageBanner = (stage: StageConfig, biomeName: string): void => {
    stageBannerEl.classList.toggle('boss-mode', stage.isBoss);
    stageBannerEl.innerHTML = stage.isBoss
      ? `<span class="boss-tag">DRACULA BOSS ${stage.id}/30</span> ${stage.bossName} • ${biomeName}`
      : `<span>STAGE ${stage.id}/30</span> ${stage.name} • ${biomeName}`;
  };

  const setVisible = (visible: boolean): void => {
    root.classList.toggle('hidden', !visible);
  };

  const showCountdown = (text: string | null): void => {
    if (!text) {
      countdownOverlayEl.classList.add('hidden');
      return;
    }
    countdownOverlayEl.classList.remove('hidden');
    countdownTextEl.textContent = text;
    countdownTextEl.style.animation = 'none';
    void countdownTextEl.offsetWidth;
    countdownTextEl.style.animation = '';
  };

  const renderMinimap = (allCars: CarPhysics[], playerCar: CarPhysics): void => {
    const w = minimapCanvas.width;
    const h = minimapCanvas.height;
    minimapCtx.clearRect(0, 0, w, h);

    if (track.samples.length === 0) return;

    minimapCtx.beginPath();
    track.samples.forEach((s, idx) => {
      const pt = toMapCoord(s.pos);
      if (idx === 0) minimapCtx.moveTo(pt.x, pt.y);
      else minimapCtx.lineTo(pt.x, pt.y);
    });
    minimapCtx.closePath();
    minimapCtx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    minimapCtx.lineWidth = 4.5;
    minimapCtx.stroke();

    for (const car of allCars) {
      const pt = toMapCoord(car.position);
      minimapCtx.beginPath();
      minimapCtx.arc(pt.x, pt.y, car === playerCar ? 4.8 : 3.4, 0, Math.PI * 2);
      minimapCtx.fillStyle = car === playerCar ? '#38bdf8' : '#f43f5e';
      minimapCtx.fill();
      if (car === playerCar) {
        minimapCtx.strokeStyle = '#ffffff';
        minimapCtx.lineWidth = 1.5;
        minimapCtx.stroke();
      }
    }
  };

  const update = ({
    positionRank,
    totalCars,
    lap,
    totalLaps,
    raceTime,
    bestLap,
    playerCar,
    allCars,
    isBossStage,
    bossName,
    playerHp,
    playerMaxHp,
    bossHp,
    bossMaxHp,
    bombCooldownRatio,
    bombAmmoCount,
    weather,
    credits,
  }: HUDUpdatePayload): void => {
    weatherPillEl.textContent = WEATHER_LABELS[weather];
    coinsPillEl.textContent = `🪙 ${credits} CR`;
    const suffixes = ['ST', 'ND', 'RD', 'TH'];
    posEl.textContent = String(positionRank);
    posSuffixEl.textContent = suffixes[positionRank - 1] || 'TH';
    posTotalEl.textContent = `/ ${totalCars}`;
    lapEl.textContent = `${Math.min(lap, totalLaps)} / ${totalLaps}`;
    timeEl.textContent = formatTime(raceTime);
    bestLapEl.textContent = formatTime(bestLap);

    const kmh = Math.round(Math.abs(playerCar.forwardSpeed) * 3.6);
    speedEl.textContent = String(kmh);

    let gear = 'N';
    if (playerCar.forwardSpeed < -1) gear = 'R';
    else if (kmh > 5) gear = String(Math.min(6, 1 + Math.floor(kmh / 42)));
    gearEl.textContent = gear;

    const speedRatio = Math.min(1, kmh / 260);
    tachArcEl.style.strokeDashoffset = String(151 * (1 - speedRatio));
    tachArcEl.style.stroke = playerCar.isNitroActive ? '#f59e0b' : '#38bdf8';

    const nitroPct = Math.round(playerCar.nitro);
    nitroBarEl.style.width = `${nitroPct}%`;
    nitroPctEl.textContent = `${nitroPct}%`;

    wrongWayEl.classList.toggle('hidden', !playerCar.wrongWay);
    if (playerCar.driftIntensity > 0.3) {
      driftToastEl.classList.remove('hidden');
      driftPointsEl.textContent = `+${Math.round(playerCar.driftScore)}`;
    } else {
      driftToastEl.classList.add('hidden');
    }

    // Boss Combat HP Bars
    bossCombatHudEl.classList.toggle('hidden', !isBossStage);
    if (isBossStage) {
      bossNameLabelEl.textContent = `DRACULA ${bossName ?? 'BOSS'}`;
      playerHpFillEl.style.width = `${Math.max(0, (playerHp / playerMaxHp) * 100)}%`;
      bossHpFillEl.style.width = `${Math.max(0, (bossHp / bossMaxHp) * 100)}%`;
    }

    if (bombBtnEl) {
      bombBtnEl.classList.toggle('cooldown', bombCooldownRatio > 0 || bombAmmoCount <= 0);
      const labelSpan = bombBtnEl.querySelector('span');
      if (labelSpan) labelSpan.textContent = `BOMB x${bombAmmoCount}`;
    }

    renderMinimap(allCars, playerCar);
  };

  return {
    recomputeMinimap,
    setStageBanner,
    setVisible,
    showCountdown,
    triggerDamageFlash,
    update,
  };
}
