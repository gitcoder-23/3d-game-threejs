import { GameManager } from './game/GameManager.js';
import { CAR_LIVERIES } from './game/CarModel.js';

const container = document.getElementById('game-canvas-container');
const game = new GameManager(container);

// Populate Livery Swatches
const liveryGrid = document.getElementById('livery-selector');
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

// Lap Selector
document.querySelectorAll('.lap-opt').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.lap-opt').forEach((el) => el.classList.remove('active'));
    btn.classList.add('active');
    game.setTotalLaps(Number(btn.dataset.laps));
  });
});

// Menu & Modal Buttons
document.getElementById('btn-start-race').addEventListener('click', () => game.startRace());
document.getElementById('btn-resume').addEventListener('click', () => game.resumeRace());
document.getElementById('btn-restart-pause').addEventListener('click', () => game.startRace());
document.getElementById('btn-quit-pause').addEventListener('click', () => game.enterMenu());
document.getElementById('btn-race-again').addEventListener('click', () => game.startRace());
document.getElementById('btn-results-menu').addEventListener('click', () => game.enterMenu());

// HUD Quick Action Buttons
document.getElementById('btn-camera').addEventListener('click', () => game.eventBus.emit('input:camera'));
document.getElementById('btn-mute').addEventListener('click', () => game.eventBus.emit('input:mute'));
document.getElementById('btn-pause').addEventListener('click', () => game.eventBus.emit('input:pause'));

// Touch Controls
game.input.bindTouchButton(document.getElementById('touch-left-btn'), 'left');
game.input.bindTouchButton(document.getElementById('touch-right-btn'), 'right');
game.input.bindTouchButton(document.getElementById('touch-gas-btn'), 'forward');
game.input.bindTouchButton(document.getElementById('touch-brake-btn'), 'backward');
game.input.bindTouchButton(document.getElementById('touch-drift-btn'), 'drift');
game.input.bindTouchButton(document.getElementById('touch-nitro-btn'), 'nitro');
