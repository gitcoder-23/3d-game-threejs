import type { BiomeId, BiomeTheme, CarLivery, Difficulty, StageConfig } from '../types/game';

export const CAR_LIVERIES: CarLivery[] = [
  { id: 'rosso', name: 'Rosso Corsa', primary: 0xe11d48, accent: 0xfda4af, caliper: 0xfacc15, hex: '#e11d48' },
  { id: 'cyber', name: 'Cyber Cyan', primary: 0x06b6d4, accent: 0x67e8f9, caliper: 0xf43f5e, hex: '#06b6d4' },
  { id: 'solar', name: 'Solar Gold', primary: 0xf59e0b, accent: 0xfde68a, caliper: 0xef4444, hex: '#f59e0b' },
  { id: 'emerald', name: 'Apex Neon', primary: 0x10b981, accent: 0x6ee7b7, caliper: 0xf59e0b, hex: '#10b981' },
  { id: 'stealth', name: 'Stealth Carbon', primary: 0x1e293b, accent: 0x38bdf8, caliper: 0x38bdf8, hex: '#334155' },
  { id: 'violet', name: 'Hyper Violet', primary: 0x7c3aed, accent: 0xc4b5fd, caliper: 0x22d3ee, hex: '#7c3aed' },
];

export const DIFFICULTY_CONFIG: Record<
  Difficulty,
  {
    label: string;
    aiSpeedMult: number;
    playerMaxSpeed: number;
    nitroRechargeMult: number;
    lapDelta: number;
    description: string;
  }
> = {
  easy: {
    label: 'EASY',
    aiSpeedMult: 0.84,
    playerMaxSpeed: 60,
    nitroRechargeMult: 1.35,
    lapDelta: 0,
    description: 'Relaxed AI pace & faster nitro recharge',
  },
  normal: {
    label: 'NORMAL',
    aiSpeedMult: 0.96,
    playerMaxSpeed: 58,
    nitroRechargeMult: 1.0,
    lapDelta: 0,
    description: 'Balanced Grand Prix competition',
  },
  hard: {
    label: 'HARD',
    aiSpeedMult: 1.05,
    playerMaxSpeed: 58,
    nitroRechargeMult: 0.85,
    lapDelta: 1,
    description: 'Aggressive rivals & championship distance',
  },
};

export const BIOMES: Record<BiomeId, BiomeTheme> = {
  valley: {
    id: 'valley',
    name: 'Emerald Valley',
    skyTop: 0x070d1f,
    skyMid: 0x162b4d,
    skyHorizon: 0xeb6b40,
    fogColor: 0x142038,
    fogDensity: 0.002,
    groundColor: 0x13261f,
    gridColor1: 0x1e3a30,
    gridColor2: 0x183027,
    curbPrimary: '#ef4444',
    curbSecondary: '#f8fafc',
    sunColor: 0xfff1d6,
    sunIntensity: 2.2,
    hemiSky: 0x8ec5fc,
    hemiGround: 0x1e293b,
    accentNeon: 0x38bdf8,
    scenery: 'trees',
  },
  canyon: {
    id: 'canyon',
    name: 'Sahara Canyon',
    skyTop: 0x2a1205,
    skyMid: 0x7c2d12,
    skyHorizon: 0xf59e0b,
    fogColor: 0x451a03,
    fogDensity: 0.0023,
    groundColor: 0x6b3416,
    gridColor1: 0x85431e,
    gridColor2: 0x733818,
    curbPrimary: '#f59e0b',
    curbSecondary: '#fef3c7',
    sunColor: 0xfde68a,
    sunIntensity: 2.5,
    hemiSky: 0xfdba74,
    hemiGround: 0x451a03,
    accentNeon: 0xf59e0b,
    scenery: 'mesas',
  },
  glacier: {
    id: 'glacier',
    name: 'Arctic Glacier',
    skyTop: 0x082f49,
    skyMid: 0x0e7490,
    skyHorizon: 0xa5f3fc,
    fogColor: 0x164e63,
    fogDensity: 0.0022,
    groundColor: 0xdbeafe,
    gridColor1: 0xbfdbfe,
    gridColor2: 0x93c5fd,
    curbPrimary: '#0284c7',
    curbSecondary: '#ffffff',
    sunColor: 0xe0f2fe,
    sunIntensity: 2.1,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x64748b,
    accentNeon: 0x22d3ee,
    scenery: 'snowpeaks',
  },
  tokyo: {
    id: 'tokyo',
    name: 'Tokyo Neon Night',
    skyTop: 0x020617,
    skyMid: 0x0f172a,
    skyHorizon: 0x6d28d9,
    fogColor: 0x090d1f,
    fogDensity: 0.0028,
    groundColor: 0x090d16,
    gridColor1: 0x1e1b4b,
    gridColor2: 0x172554,
    curbPrimary: '#ec4899',
    curbSecondary: '#22d3ee',
    sunColor: 0xc084fc,
    sunIntensity: 1.5,
    hemiSky: 0x38bdf8,
    hemiGround: 0x1e1b4b,
    accentNeon: 0xf43f5e,
    scenery: 'skyscrapers',
  },
  volcano: {
    id: 'volcano',
    name: 'Volcanic Caldera',
    skyTop: 0x180404,
    skyMid: 0x450a0a,
    skyHorizon: 0xea580c,
    fogColor: 0x2b0906,
    fogDensity: 0.0025,
    groundColor: 0x1c1917,
    gridColor1: 0x431407,
    gridColor2: 0x292524,
    curbPrimary: '#f97316',
    curbSecondary: '#1c1917',
    sunColor: 0xfb923c,
    sunIntensity: 2.3,
    hemiSky: 0xf97316,
    hemiGround: 0x1c1917,
    accentNeon: 0xf97316,
    scenery: 'magma',
  },
  riviera: {
    id: 'riviera',
    name: 'Coastal Riviera',
    skyTop: 0x0369a1,
    skyMid: 0x0ea5e9,
    skyHorizon: 0xfef08a,
    fogColor: 0x0284c7,
    fogDensity: 0.0016,
    groundColor: 0x0c4a6e,
    gridColor1: 0x0369a1,
    gridColor2: 0x075985,
    curbPrimary: '#ef4444',
    curbSecondary: '#fef08a',
    sunColor: 0xfffbeb,
    sunIntensity: 2.4,
    hemiSky: 0x7dd3fc,
    hemiGround: 0x0c4a6e,
    accentNeon: 0x38bdf8,
    scenery: 'coastal',
  },
  cyber: {
    id: 'cyber',
    name: 'Cyber Apex Arena',
    skyTop: 0x05050a,
    skyMid: 0x1e1b4b,
    skyHorizon: 0x06b6d4,
    fogColor: 0x090b1a,
    fogDensity: 0.0024,
    groundColor: 0x0b0f19,
    gridColor1: 0x06b6d4,
    gridColor2: 0x4f46e5,
    curbPrimary: '#22d3ee',
    curbSecondary: '#a855f7',
    sunColor: 0xe0e7ff,
    sunIntensity: 1.9,
    hemiSky: 0x818cf8,
    hemiGround: 0x0f172a,
    accentNeon: 0xa855f7,
    scenery: 'arena',
  },
};

const BIOME_ROTATION: Array<{
  biome: BiomeId;
  gpNames: string[];
  bossNames: Array<{ name: string; color: number; accent: number }>;
}> = [
  {
    biome: 'valley',
    gpNames: ['Sunset Circuit', 'Pinewood Sprint', 'Emerald Ridge'],
    bossNames: [
      { name: 'VIPER-X', color: 0x111827, accent: 0x22c55e },
      { name: 'BLOODFANG', color: 0x450a0a, accent: 0xef4444 },
    ],
  },
  {
    biome: 'canyon',
    gpNames: ['Red Rock Sprint', 'Canyon Blaster', 'Scorpion Loop'],
    bossNames: [
      { name: 'SANDSTORM', color: 0xd97706, accent: 0xfef08a },
      { name: 'DUNE REAPER', color: 0x7c2d12, accent: 0xf97316 },
    ],
  },
  {
    biome: 'glacier',
    gpNames: ['Frostbite Pass', 'Glacier Apex', 'Iceberg Drift'],
    bossNames: [
      { name: 'FROSTBITE', color: 0x0284c7, accent: 0xe0f2fe },
      { name: 'SUBZERO', color: 0x0f172a, accent: 0x38bdf8 },
    ],
  },
  {
    biome: 'tokyo',
    gpNames: ['Shibuya Drift', 'Neon Expressway', 'Midnight Blitz'],
    bossNames: [
      { name: 'NEON SHOGUN', color: 0xbe185d, accent: 0x22d3ee },
      { name: 'SHADOW RONIN', color: 0x3b0764, accent: 0xf43f5e },
    ],
  },
  {
    biome: 'volcano',
    gpNames: ['Obsidian Loop', 'Caldera Rush', 'Lava Ridge'],
    bossNames: [
      { name: 'MAGMA LORD', color: 0x991b1b, accent: 0xf97316 },
      { name: 'HELLHOUND', color: 0x450a0a, accent: 0xfacc15 },
    ],
  },
  {
    biome: 'riviera',
    gpNames: ['Azure Coastline', 'Harbor Dash', 'Riviera Crown'],
    bossNames: [
      { name: 'TRIDENT GT', color: 0x1d4ed8, accent: 0xfacc15 },
      { name: 'SIREN FURY', color: 0x0369a1, accent: 0x22d3ee },
    ],
  },
  {
    biome: 'cyber',
    gpNames: ['Hyperion Grid', 'Quantum Circuit', 'Apex Singularity'],
    bossNames: [
      { name: 'PHANTOM-Z', color: 0x312e81, accent: 0xa855f7 },
      { name: 'EMPEROR DRACULA', color: 0x090d16, accent: 0xfacc15 },
      { name: 'OMEGA VAMPIRE', color: 0x450a0a, accent: 0xff0033 },
    ],
  },
];

export const STAGES: StageConfig[] = Array.from({ length: 30 }, (_, idx) => {
  const id = idx + 1;
  const isBoss = id % 2 === 0;
  const biomeBlock = BIOME_ROTATION[Math.floor(idx / 4) % BIOME_ROTATION.length];
  const biome = biomeBlock.biome;
  const bossIdx = Math.floor((id - 2) / 2) % biomeBlock.bossNames.length;
  const bossInfo = biomeBlock.bossNames[bossIdx];
  const gpName = biomeBlock.gpNames[idx % biomeBlock.gpNames.length];

  return {
    id,
    name: isBoss ? `${bossInfo.name} Duel` : gpName,
    subtitle: isBoss ? `DRACULA BOSS: ${bossInfo.name}` : `${BIOMES[biome].name} GP`,
    biome,
    isBoss,
    bossName: isBoss ? bossInfo.name : undefined,
    bossColor: isBoss ? bossInfo.color : undefined,
    bossAccent: isBoss ? bossInfo.accent : undefined,
    baseLaps: id >= 20 ? 3 : 2,
    trackVariant: idx % 7,
    aiSkillBase: 0.85 + id * 0.011,
  };
});
