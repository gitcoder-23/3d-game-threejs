import type * as THREE from 'three';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type GameState = 'MENU' | 'COUNTDOWN' | 'RACING' | 'PAUSED' | 'FINISHED';

export type CameraMode = 'CHASE' | 'HOOD' | 'SHOWCASE';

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

export interface BiomeTheme {
  id: BiomeId;
  name: string;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  groundColor: number;
  gridColor1: number;
  gridColor2: number;
  curbPrimary: string;
  curbSecondary: string;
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
  trackVariant: number; // 0..6 layout variations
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

export interface ControlInputs {
  throttle: number;
  brake: number;
  steer: number;
  drift: boolean;
  nitro: boolean;
}

export interface TrackSample {
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  t: number;
}

export interface WeaponUpgrades {
  gunLevel: number;
  bombLevel: number;
  armorLevel: number;
}

export interface RaceStats {
  stageId: number;
  isBoss: boolean;
  passed: boolean;
  rank: number;
  totalCars: number;
  totalTime: number;
  bestLap: number;
  topSpeedKmh: number;
  driftScore: number;
}
