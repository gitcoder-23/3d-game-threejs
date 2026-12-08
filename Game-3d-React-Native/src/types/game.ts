import type * as THREE from 'three';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type ControlMode = 'sensor' | 'manual';

export type ScreenRoute = 'SPLASH' | 'AUTH' | 'MENU' | 'RACE';

export type RacePhase = 'COUNTDOWN' | 'RACING' | 'PAUSED' | 'FINISHED';

export type CameraMode = 'CHASE' | 'HOOD' | 'SHOWCASE';

export type WeatherKind = 'clear' | 'rain' | 'snow' | 'breeze';

export type BiomeId =
  | 'valley'
  | 'canyon'
  | 'glacier'
  | 'tokyo'
  | 'volcano'
  | 'riviera'
  | 'cyber';

export type SceneryKind =
  | 'trees'
  | 'mesas'
  | 'snowpeaks'
  | 'skyscrapers'
  | 'magma'
  | 'coastal'
  | 'arena';

export interface UserProfile {
  id?: number;
  firstName: string;
  lastName: string;
  password: string;
  lastLoginAt?: string;
}

export interface PlayerProgress {
  credits: number;
  ownedGuns: string[];
  equippedGunId: string;
  bombAmmo: Record<string, number>;
  equippedBombId: string;
}

export interface BiomeTheme {
  id: BiomeId;
  name: string;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  groundColor: number;
  curbPrimary: number;
  curbSecondary: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  accentNeon: number;
  scenery: SceneryKind;
}

export interface StageConfig {
  id: number;
  name: string;
  subtitle: string;
  biome: BiomeId;
  isBoss: boolean;
  bossName?: string;
  bossColor?: number;
  bossAccent?: number;
  baseLaps: number;
  trackVariant: number;
  aiSkillBase: number;
}

export interface CarLivery {
  id: string;
  name: string;
  primary: number;
  accent: number;
  caliper: number;
  hex: string;
}

export interface GunSpec {
  id: string;
  name: string;
  category: string;
  price: number;
  damage: number;
  cooldown: number;
  barrels: 1 | 2 | 3;
  color: number;
  scale: number;
  accentHex: string;
  iconName: string;
}

export interface BombSpec {
  id: string;
  name: string;
  category: string;
  price: number;
  packSize: number;
  damage: number;
  radius: number;
  color: number;
  accentHex: string;
  iconName: string;
}

export interface ControlInputs {
  throttle: number;
  brake: number;
  steer: number;
  drift: boolean;
  nitro: boolean;
  gun: boolean;
  bomb: boolean;
}

export interface TrackSample {
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  t: number;
}

export interface RaceTelemetry {
  phase: RacePhase;
  countdownText: string | null;
  positionRank: number;
  totalCars: number;
  lap: number;
  totalLaps: number;
  raceTime: number;
  bestLap: number;
  speedKmh: number;
  gear: string;
  nitroPct: number;
  driftScore: number;
  isDrifting: boolean;
  wrongWay: boolean;
  weather: WeatherKind;
  isBossStage: boolean;
  bossName?: string;
  playerHp: number;
  playerMaxHp: number;
  bossHp: number;
  bossMaxHp: number;
  damageFlash: boolean;
  bombCooldownRatio: number;
  minimapPoints: Array<{ x: number; y: number }>;
  minimapCars: Array<{ x: number; y: number; isPlayer: boolean }>;
}

export interface RaceResult {
  passed: boolean;
  reason: 'finish_line' | 'boss_destroyed' | 'player_wrecked';
  rank: number;
  totalTime: number;
  bestLap: number;
  topSpeedKmh: number;
  driftScore: number;
  rewardCredits: number;
}
