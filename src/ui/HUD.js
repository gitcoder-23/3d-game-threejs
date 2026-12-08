/**
 * Manages the motorsport telemetry HUD, SVG tachometer, formatted lap timers,
 * drift bonus indicator, and 2D live track minimap.
 */
export class HUD {
  /**
   * @param {import('../game/TrackBuilder.js').TrackBuilder} track
   */
  constructor(track) {
    this.track = track;
    this.root = document.getElementById('hud');

    this.posEl = document.getElementById('hud-pos');
    this.posSuffixEl = document.getElementById('hud-pos-suffix');
    this.lapEl = document.getElementById('hud-lap');
    this.timeEl = document.getElementById('hud-time');
    this.bestLapEl = document.getElementById('hud-best-lap');
    this.speedEl = document.getElementById('hud-speed');
    this.gearEl = document.getElementById('hud-gear');
    this.tachArcEl = document.getElementById('tach-arc');
    this.nitroBarEl = document.getElementById('hud-nitro-bar');
    this.nitroPctEl = document.getElementById('hud-nitro-pct');
    this.wrongWayEl = document.getElementById('wrong-way-alert');
    this.driftToastEl = document.getElementById('drift-toast');
    this.driftPointsEl = document.getElementById('drift-points');
    this.countdownOverlayEl = document.getElementById('countdown-overlay');
    this.countdownTextEl = document.getElementById('countdown-text');

    this.minimapCanvas = /** @type {HTMLCanvasElement} */ (document.getElementById('minimap-canvas'));
    this.minimapCtx = this.minimapCanvas.getContext('2d');

    this._computeMinimapBounds();
  }

  _computeMinimapBounds() {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const s of this.track.samples) {
      if (s.pos.x < minX) minX = s.pos.x;
      if (s.pos.x > maxX) maxX = s.pos.x;
      if (s.pos.z < minZ) minZ = s.pos.z;
      if (s.pos.z > maxZ) maxZ = s.pos.z;
    }
    const pad = 24;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const spanX = maxX - minX || 1;
    const spanZ = maxZ - minZ || 1;
    const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);

    this.mapTransform = {
      minX,
      minZ,
      scale,
      offsetX: (w - spanX * scale) / 2,
      offsetY: (h - spanZ * scale) / 2,
    };
  }

  _toMapCoord(pos) {
    const t = this.mapTransform;
    return {
      x: t.offsetX + (pos.x - t.minX) * t.scale,
      y: t.offsetY + (pos.z - t.minZ) * t.scale,
    };
  }

  setVisible(visible) {
    this.root.classList.toggle('hidden', !visible);
  }

  showCountdown(text) {
    if (!text) {
      this.countdownOverlayEl.classList.add('hidden');
      return;
    }
    this.countdownOverlayEl.classList.remove('hidden');
    this.countdownTextEl.textContent = text;
    // Restart CSS pop animation
    this.countdownTextEl.style.animation = 'none';
    void this.countdownTextEl.offsetWidth;
    this.countdownTextEl.style.animation = '';
  }

  /**
   * Format seconds into MM:SS.CC
   * @param {number} sec
   * @returns {string}
   */
  static formatTime(sec) {
    if (!sec || sec < 0 || !Number.isFinite(sec)) return '--:--.--';
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    const whole = Math.floor(rem);
    const hundredths = Math.floor((rem - whole) * 100);
    return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
  }

  /**
   * Update all HUD readouts and minimap.
   */
  update({ positionRank, lap, totalLaps, raceTime, bestLap, playerCar, allCars }) {
    const suffixes = ['ST', 'ND', 'RD', 'TH'];
    this.posEl.textContent = String(positionRank);
    this.posSuffixEl.textContent = suffixes[positionRank - 1] || 'TH';
    this.lapEl.textContent = `${Math.min(lap, totalLaps)} / ${totalLaps}`;
    this.timeEl.textContent = HUD.formatTime(raceTime);
    this.bestLapEl.textContent = HUD.formatTime(bestLap);

    // Speed & Gear
    const kmh = Math.round(Math.abs(playerCar.forwardSpeed) * 3.6);
    this.speedEl.textContent = String(kmh);

    let gear = 'N';
    if (playerCar.forwardSpeed < -1) gear = 'R';
    else if (kmh > 5) gear = String(Math.min(6, 1 + Math.floor(kmh / 42)));
    this.gearEl.textContent = gear;

    // SVG Tachometer arc (total length ~151)
    const speedRatio = Math.min(1, kmh / 260);
    const dashOffset = 151 * (1 - speedRatio);
    this.tachArcEl.style.strokeDashoffset = String(dashOffset);
    this.tachArcEl.style.stroke = playerCar.isNitroActive ? '#f59e0b' : '#38bdf8';

    // Nitro bar
    const nitroPct = Math.round(playerCar.nitro);
    this.nitroBarEl.style.width = `${nitroPct}%`;
    this.nitroPctEl.textContent = `${nitroPct}%`;

    // Alerts
    this.wrongWayEl.classList.toggle('hidden', !playerCar.wrongWay);
    if (playerCar.driftIntensity > 0.3) {
      this.driftToastEl.classList.remove('hidden');
      this.driftPointsEl.textContent = `+${Math.round(playerCar.driftScore)}`;
    } else {
      this.driftToastEl.classList.add('hidden');
    }

    this._renderMinimap(allCars, playerCar);
  }

  _renderMinimap(allCars, playerCar) {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Track outline
    ctx.beginPath();
    this.track.samples.forEach((s, idx) => {
      const pt = this._toMapCoord(s.pos);
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 5;
    ctx.stroke();

    // AI & Player dots
    for (const car of allCars) {
      const pt = this._toMapCoord(car.position);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, car === playerCar ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = car === playerCar ? '#38bdf8' : '#f43f5e';
      ctx.fill();
      if (car === playerCar) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }
}
