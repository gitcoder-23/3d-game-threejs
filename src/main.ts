import type { Difficulty } from './types/game';
import { BIOMES, CAR_LIVERIES, STAGES } from './config/stages';
import { createGameManager } from './game/GameManager';

const container = document.getElementById('game-canvas-container')!;
const game = createGameManager(container);

const startBtn = document.getElementById('btn-start-race') as HTMLButtonElement;
const stageInfoEl = document.getElementById('selected-stage-info')!;

const refreshStageUI = (selectedId: number): void => {
  const stage = STAGES.find((s) => s.id === selectedId) ?? STAGES[0];
  const biome = BIOMES[stage.biome];
  stageInfoEl.textContent = stage.isBoss
    ? `Stage ${stage.id} • BOSS: ${stage.bossName} (${biome.name})`
    : `Stage ${stage.id} • ${stage.name} (${biome.name})`;
  startBtn.textContent = stage.isBoss ? `CHALLENGE BOSS (STAGE ${stage.id})` : `START STAGE ${stage.id}`;

  document.querySelectorAll<HTMLButtonElement>('.stage-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.stageId) === stage.id);
  });
};

// Difficulty Selector
document.querySelectorAll<HTMLButtonElement>('.diff-opt').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.diff-opt').forEach((el) => el.classList.remove('active'));
    btn.classList.add('active');
    game.setDifficulty(btn.dataset.diff as Difficulty);
  });
});

// Livery Selector
const liveryGrid = document.getElementById('livery-selector')!;
CAR_LIVERIES.forEach((liv, index) => {
  const btn = document.createElement('button');
  btn.className = `livery-swatch ${index === 0 ? 'active' : ''}`;
  btn.style.background = liv.hex;
  btn.title = liv.name;
  btn.addEventListener('click', () => {
    document.querySelectorAll('.livery-swatch').forEach((el) => el.classList.remove('active'));
    btn.classList.add('active');
    game.setLivery(liv);
  });
  liveryGrid.appendChild(btn);
});

// 14-Stage Grid Selector (All 14 stages selectable for client demo; even stages marked BOSS)
const stageGrid = document.getElementById('stage-selector')!;
STAGES.forEach((st) => {
  const btn = document.createElement('button');
  btn.className = `stage-btn ${st.isBoss ? 'boss' : ''} ${st.id === 1 ? 'active' : ''}`;
  btn.dataset.stageId = String(st.id);
  btn.title = `${st.name} (${BIOMES[st.biome].name})`;
  btn.innerHTML = st.isBoss
    ? `<span>${st.id}</span><span class="boss-mini">BOSS</span>`
    : `<span>${st.id}</span>`;

  btn.addEventListener('click', () => {
    game.selectStage(st.id);
    refreshStageUI(st.id);
  });
  stageGrid.appendChild(btn);
});

game.eventBus.on('stage:changed', (stageId) => {
  if (typeof stageId === 'number') refreshStageUI(stageId);
});

// Armory Weapon Upgrades
const refreshArmoryUI = (): void => {
  document.getElementById('armory-credits')!.textContent = `${game.credits} CR`;
  const items: Array<{ key: 'gun' | 'bomb' | 'armor'; lvl: number }> = [
    { key: 'gun', lvl: game.upgrades.gunLevel },
    { key: 'bomb', lvl: game.upgrades.bombLevel },
    { key: 'armor', lvl: game.upgrades.armorLevel },
  ];
  for (const item of items) {
    const btn = document.getElementById(`upg-${item.key}`) as HTMLButtonElement;
    const cost = game.getUpgradeCost(item.key);
    document.getElementById(`upg-${item.key}-lvl`)!.textContent = `Lv ${item.lvl}`;
    document.getElementById(`upg-${item.key}-cost`)!.textContent = cost === 0 ? 'MAX' : `${cost} CR`;
    btn.disabled = cost === 0 || game.credits < cost;
  }
};

(['gun', 'bomb', 'armor'] as const).forEach((key) => {
  document.getElementById(`upg-${key}`)!.addEventListener('click', () => {
    game.upgradeWeapon(key);
  });
});

game.eventBus.on('upgrades:changed', refreshArmoryUI);

// Menu & Modal Actions
startBtn.addEventListener('click', () => game.startRace());
document.getElementById('btn-resume')!.addEventListener('click', () => game.resumeRace());
document.getElementById('btn-restart-pause')!.addEventListener('click', () => game.startRace());
document.getElementById('btn-quit-pause')!.addEventListener('click', () => game.enterMenu());
document.getElementById('btn-next-stage')!.addEventListener('click', () => game.nextStage());
document.getElementById('btn-race-again')!.addEventListener('click', () => game.startRace());
document.getElementById('btn-results-menu')!.addEventListener('click', () => game.enterMenu());

// HUD Quick Actions
document.getElementById('btn-camera')!.addEventListener('click', () => game.eventBus.emit('input:camera'));
document.getElementById('btn-mute')!.addEventListener('click', () => game.eventBus.emit('input:mute'));
document.getElementById('btn-pause')!.addEventListener('click', () => game.eventBus.emit('input:pause'));

// Mobile Touch Controls (Left: Action Icons, Right: Circular D-Pad)
game.input.bindTouchButton(document.getElementById('touch-up-btn'), 'forward');
game.input.bindTouchButton(document.getElementById('touch-down-btn'), 'backward');
game.input.bindTouchButton(document.getElementById('touch-left-btn'), 'left');
game.input.bindTouchButton(document.getElementById('touch-right-btn'), 'right');
game.input.bindTouchButton(document.getElementById('touch-gas-btn'), 'forward');
game.input.bindTouchButton(document.getElementById('touch-drift-btn'), 'drift');
game.input.bindTouchButton(document.getElementById('touch-nitro-btn'), 'nitro');
game.input.bindTouchButton(document.getElementById('touch-super-btn'), 'super');
game.input.bindTouchButton(document.getElementById('touch-gun-btn'), 'gun');
game.input.bindTouchButton(document.getElementById('touch-bomb-btn'), 'bomb');

refreshStageUI(1);
refreshArmoryUI();
