import type { Difficulty } from './types/game';
import { BIOMES, CAR_LIVERIES, STAGES } from './config/stages';
import { BOMB_CATALOG, GUN_CATALOG } from './config/weapons';
import { WORLD_LANGUAGES, getTranslations } from './config/i18n';
import {
  getActiveWebSession,
  loginWebUser,
  logoutWebUser,
  registerWebUser,
  type WebUserProfile,
} from './core/authStorage';
import { createGameManager } from './game/GameManager';

const container = document.getElementById('game-canvas-container')!;
const game = createGameManager(container);

const startBtn = document.getElementById('btn-start-race') as HTMLButtonElement;
const stageInfoEl = document.getElementById('selected-stage-info')!;

// ─── AUTHENTICATION FLOW (Login / Register + Eye Toggle + Required Validation) ──
const authOverlay = document.getElementById('auth-overlay')!;
const menuOverlay = document.getElementById('menu-overlay')!;
const driverNameLabel = document.getElementById('driver-name-label')!;
let authMode: 'login' | 'register' = 'register';

const showMenuForUser = (user: WebUserProfile): void => {
  driverNameLabel.textContent = user.firstName;
  authOverlay.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
};

const existingSession = getActiveWebSession();
if (existingSession) {
  showMenuForUser(existingSession);
} else {
  authOverlay.classList.remove('hidden');
  menuOverlay.classList.add('hidden');
}

document.querySelectorAll<HTMLButtonElement>('[data-auth]').forEach((tab) => {
  tab.addEventListener('click', () => {
    authMode = tab.dataset.auth as 'login' | 'register';
    document.getElementById('auth-tab-login')!.classList.toggle('active', authMode === 'login');
    document.getElementById('auth-tab-register')!.classList.toggle('active', authMode === 'register');
    document.getElementById('auth-subtitle')!.textContent =
      authMode === 'register'
        ? 'Create your driver license to enter the 30-stage Grand Prix.'
        : 'Welcome back, Driver. Sign in to resume your career.';
    document.getElementById('btn-auth-submit')!.textContent =
      authMode === 'register' ? 'CREATE LICENSE & RACE' : 'SIGN IN & RACE';
    document.getElementById('auth-general-err')!.classList.add('hidden');
  });
});

const pwInput = document.getElementById('auth-password') as HTMLInputElement;
const eyeBtn = document.getElementById('btn-toggle-pw')!;
eyeBtn.addEventListener('click', () => {
  const show = pwInput.type === 'password';
  pwInput.type = show ? 'text' : 'password';
  eyeBtn.textContent = show ? '🙈' : '👁';
});

document.getElementById('btn-auth-submit')!.addEventListener('click', () => {
  const fInput = document.getElementById('auth-first-name') as HTMLInputElement;
  const lInput = document.getElementById('auth-last-name') as HTMLInputElement;
  const errF = document.getElementById('err-first-name')!;
  const errL = document.getElementById('err-last-name')!;
  const errP = document.getElementById('err-password')!;
  const errGen = document.getElementById('auth-general-err')!;

  const f = fInput.value.trim();
  const l = lInput.value.trim();
  const p = pwInput.value;

  errF.classList.toggle('hidden', f.length > 0);
  errL.classList.toggle('hidden', l.length > 0);
  let pErr = '';
  if (!p) pErr = 'Password is required';
  else if (authMode === 'register' && p.length < 6) pErr = 'Password must be at least 6 characters';
  errP.textContent = pErr;
  errP.classList.toggle('hidden', !pErr);

  if (!f || !l || pErr) return;

  const res =
    authMode === 'register' ? registerWebUser(f, l, p) : loginWebUser(f, l, p);
  if (!res.ok || !res.user) {
    errGen.textContent = res.error ?? 'Authentication failed';
    errGen.classList.remove('hidden');
    return;
  }
  errGen.classList.add('hidden');
  showMenuForUser(res.user);
});

const logoutOverlay = document.getElementById('logout-overlay')!;

document.getElementById('btn-logout')!.addEventListener('click', () => {
  logoutOverlay.classList.remove('hidden');
});

document.getElementById('btn-logout-cancel')!.addEventListener('click', () => {
  logoutOverlay.classList.add('hidden');
});

document.getElementById('btn-logout-confirm')!.addEventListener('click', () => {
  logoutOverlay.classList.add('hidden');
  logoutWebUser();
  menuOverlay.classList.add('hidden');
  authOverlay.classList.remove('hidden');
});

// ─── SETTINGS MODAL (Language, Sound & Developer Info) ──────────────────────────
const settingsOverlay = document.getElementById('settings-overlay')!;
const langGrid = document.getElementById('lang-grid')!;

const renderLanguages = (): void => {
  langGrid.innerHTML = '';
  WORLD_LANGUAGES.forEach((lang) => {
    const btn = document.createElement('button');
    btn.className = `lang-card ${game.language === lang.code ? 'active' : ''}`;
    btn.innerHTML = `
      <span class="lang-flag">${lang.flag}</span>
      <div>
        <div class="lang-native">${lang.nativeName}</div>
        <div class="lang-en">${lang.name}</div>
      </div>
    `;
    btn.addEventListener('click', () => {
      game.setLanguage(lang.code);
      renderLanguages();
    });
    langGrid.appendChild(btn);
  });
};

const applyTranslations = (): void => {
  const t = getTranslations(game.language);
  document.getElementById('lbl-brand-badge')!.textContent = t.brandBadge;
  document.getElementById('lbl-subtitle')!.textContent = t.subtitle;
  document.getElementById('lbl-difficulty')!.textContent = t.difficulty;
  document.getElementById('diff-easy')!.textContent = t.easy;
  document.getElementById('diff-normal')!.textContent = t.normal;
  document.getElementById('diff-hard')!.textContent = t.hard;
  document.getElementById('lbl-livery')!.textContent = t.livery;
  document.getElementById('lbl-weapon-shop')!.innerHTML = `${t.weaponShop} <span class="boss-hint-tag">• ${t.forBossLevel}</span>`;
  document.getElementById('tab-guns')!.textContent = t.gunsTab;
  document.getElementById('tab-bombs')!.textContent = t.bombsTab;
  document.getElementById('lbl-stage-select')!.textContent = t.stageSelect;
  document.getElementById('lbl-settings-title')!.textContent = t.settings;
  document.getElementById('lbl-game-audio')!.textContent = t.gameAudio;
  document.getElementById('stab-lang')!.textContent = `🌐 ${t.languageTitle} (20)`;
  document.getElementById('stab-dev')!.textContent = `👨‍💻 ${t.developerInfo}`;
  document.getElementById('lbl-paused')!.textContent = t.paused;
  document.getElementById('btn-resume')!.textContent = t.resume;
  document.getElementById('btn-restart-pause')!.textContent = t.restart;
  document.getElementById('btn-quit-pause')!.textContent = t.mainMenu;
  document.getElementById('btn-next-stage')!.textContent = `${t.nextStage} ▶`;
  document.getElementById('btn-race-again')!.textContent = t.retryStage;
  document.getElementById('btn-results-menu')!.textContent = t.mainMenu;
  syncSoundButtons();
  refreshStageUI(game.currentStage.id);
};

document.querySelectorAll<HTMLButtonElement>('[data-stab]').forEach((tab) => {
  tab.addEventListener('click', () => {
    const isLang = tab.dataset.stab === 'lang';
    document.getElementById('stab-lang')!.classList.toggle('active', isLang);
    document.getElementById('stab-dev')!.classList.toggle('active', !isLang);
    document.getElementById('settings-lang-pane')!.classList.toggle('hidden', !isLang);
    document.getElementById('settings-dev-pane')!.classList.toggle('hidden', isLang);
  });
});

const openSettings = (): void => {
  renderLanguages();
  settingsOverlay.classList.remove('hidden');
};

document.getElementById('btn-menu-settings')!.addEventListener('click', openSettings);
document.getElementById('btn-hud-settings')!.addEventListener('click', () => {
  game.pauseRace();
  openSettings();
});
document.getElementById('btn-close-settings')!.addEventListener('click', () => {
  settingsOverlay.classList.add('hidden');
});

const syncSoundButtons = (): void => {
  const muted = game.isMuted;
  const t = getTranslations(game.language);
  document.getElementById('btn-menu-mute')!.textContent = muted ? '🔇' : '🔊';
  const sBtn = document.getElementById('btn-settings-sound')!;
  sBtn.textContent = muted ? `🔇 ${t.soundOff}` : `🔊 ${t.soundOn}`;
  sBtn.classList.toggle('muted', muted);
};

document.getElementById('btn-menu-mute')!.addEventListener('click', () => game.eventBus.emit('input:mute'));
document.getElementById('btn-settings-sound')!.addEventListener('click', () => game.eventBus.emit('input:mute'));
game.eventBus.on('audio:changed', syncSoundButtons);
game.eventBus.on('language:changed', applyTranslations);

// ─── STAGE, LIVERY, DIFFICULTY & WEAPON SHOP ───────────────────────────────────
const refreshStageUI = (selectedId: number): void => {
  const stage = STAGES.find((s) => s.id === selectedId) ?? STAGES[0];
  const biome = BIOMES[stage.biome];
  const t = getTranslations(game.language);
  stageInfoEl.textContent = stage.isBoss
    ? `Stage ${stage.id} • BOSS: ${stage.bossName} (${biome.name})`
    : `Stage ${stage.id} • ${stage.name} (${biome.name})`;
  startBtn.textContent = stage.isBoss
    ? `${t.challengeBoss} (${stage.id})`
    : `${t.startStage} ${stage.id}`;

  document.querySelectorAll<HTMLButtonElement>('.stage-btn').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.stageId) === stage.id);
  });
};

document.querySelectorAll<HTMLButtonElement>('.diff-opt').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.diff-opt').forEach((el) => el.classList.remove('active'));
    btn.classList.add('active');
    game.setDifficulty(btn.dataset.diff as Difficulty);
  });
});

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

let activeArmoryTab: 'guns' | 'bombs' = 'guns';
const shopListEl = document.getElementById('weapon-shop-list')!;

const refreshArmoryUI = (): void => {
  document.getElementById('armory-credits')!.textContent = `${game.credits} CR`;
  shopListEl.innerHTML = '';

  if (activeArmoryTab === 'guns') {
    GUN_CATALOG.forEach((gun) => {
      const owned = game.ownedGuns.has(gun.id);
      const equipped = game.equippedGunId === gun.id;
      const canAfford = game.credits >= gun.price;

      const btn = document.createElement('button');
      btn.className = `weapon-item ${equipped ? 'equipped' : ''}`;
      btn.disabled = !owned && !canAfford;

      const tag = equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `${gun.price} CR`;
      btn.innerHTML = `
        <div class="weapon-avatar" style="color:${gun.accentHex}">${gun.iconSvg}</div>
        <div class="weapon-meta">
          <span class="weapon-title">${gun.name}</span>
          <span class="weapon-sub">${gun.category} • DMG ${gun.damage}</span>
        </div>
        <span class="weapon-action-tag mono">${tag}</span>
      `;
      btn.addEventListener('click', () => game.selectOrBuyGun(gun.id));
      shopListEl.appendChild(btn);
    });
  } else {
    BOMB_CATALOG.forEach((bomb) => {
      const count = game.bombAmmo[bomb.id] ?? 0;
      const equipped = game.equippedBombId === bomb.id;
      const canAfford = game.credits >= bomb.price;

      const btn = document.createElement('button');
      btn.className = `weapon-item ${equipped ? 'equipped' : ''}`;
      btn.disabled = count === 0 && !canAfford;

      const tag =
        equipped || count === 0
          ? `+${bomb.packSize} (${bomb.price} CR)`
          : `EQUIP (x${count})`;
      btn.innerHTML = `
        <div class="weapon-avatar" style="color:${bomb.accentHex}">${bomb.iconSvg}</div>
        <div class="weapon-meta">
          <span class="weapon-title">${bomb.name} <span class="mono">(x${count})</span></span>
          <span class="weapon-sub">${bomb.category} • DMG ${bomb.damage}</span>
        </div>
        <span class="weapon-action-tag mono">${tag}</span>
      `;
      btn.addEventListener('click', () => game.selectOrBuyBomb(bomb.id));
      shopListEl.appendChild(btn);
    });
  }
};

document.querySelectorAll<HTMLButtonElement>('.armory-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.armory-tab').forEach((el) => el.classList.remove('active'));
    tab.classList.add('active');
    activeArmoryTab = tab.dataset.tab as 'guns' | 'bombs';
    refreshArmoryUI();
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

// On-Screen Action & Circular D-Pad Controls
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
syncSoundButtons();
