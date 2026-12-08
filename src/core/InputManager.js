/**
 * Handles keyboard and touch input with smooth analog axis interpolation
 * for responsive, jitter-free steering and throttle control.
 */
export class InputManager {
  /**
   * @param {import('./EventBus.js').EventBus} eventBus
   */
  constructor(eventBus) {
    this.eventBus = eventBus;
    this.keys = new Set();
    this.touchState = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      drift: false,
      nitro: false,
    };

    // Smoothed axes (-1..1 or 0..1)
    this.throttle = 0;
    this.brake = 0;
    this.steer = 0;
    this.drift = false;
    this.nitro = false;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onBlur = this._onBlur.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  /**
   * @param {KeyboardEvent} e
   */
  _onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }

    if (!e.repeat) {
      if (e.code === 'KeyC') this.eventBus.emit('input:camera');
      if (e.code === 'KeyR') this.eventBus.emit('input:reset');
      if (e.code === 'Escape' || e.code === 'KeyP') this.eventBus.emit('input:pause');
      if (e.code === 'KeyM') this.eventBus.emit('input:mute');
    }

    this.keys.add(e.code);
  }

  /**
   * @param {KeyboardEvent} e
   */
  _onKeyUp(e) {
    this.keys.delete(e.code);
  }

  _onBlur() {
    this.keys.clear();
    for (const k of Object.keys(this.touchState)) {
      this.touchState[k] = false;
    }
  }

  /**
   * Bind a touch button element to a control action.
   * @param {HTMLElement | null} el
   * @param {'forward'|'backward'|'left'|'right'|'drift'|'nitro'} action
   */
  bindTouchButton(el, action) {
    if (!el) return;
    const activate = (e) => {
      e.preventDefault();
      this.touchState[action] = true;
      el.classList.add('active');
    };
    const deactivate = (e) => {
      e.preventDefault();
      this.touchState[action] = false;
      el.classList.remove('active');
    };
    el.addEventListener('pointerdown', activate);
    el.addEventListener('pointerup', deactivate);
    el.addEventListener('pointercancel', deactivate);
    el.addEventListener('pointerleave', deactivate);
  }

  /**
   * Update smoothed input axes each fixed physics step.
   * @param {number} dt
   */
  update(dt) {
    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchState.forward;
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchState.backward;
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchState.left;
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchState.right;

    const targetThrottle = up ? 1 : 0;
    const targetBrake = down ? 1 : 0;
    const targetSteer = (left ? 1 : 0) - (right ? 1 : 0);

    const throttleRate = 10 * dt;
    const steerRate = targetSteer !== 0 ? 9 * dt : 12 * dt;

    this.throttle += (targetThrottle - this.throttle) * Math.min(1, throttleRate);
    this.brake += (targetBrake - this.brake) * Math.min(1, throttleRate);
    this.steer += (targetSteer - this.steer) * Math.min(1, steerRate);

    if (Math.abs(this.steer) < 0.005 && targetSteer === 0) this.steer = 0;

    this.drift = this.keys.has('Space') || this.touchState.drift;
    this.nitro = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyN') || this.touchState.nitro;
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }
}
