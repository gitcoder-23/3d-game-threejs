import type { EventBus } from './EventBus';

export type TouchAction =
  | 'forward'
  | 'backward'
  | 'left'
  | 'right'
  | 'drift'
  | 'nitro'
  | 'super'
  | 'gun'
  | 'bomb';

export interface InputManager {
  readonly throttle: number;
  readonly brake: number;
  readonly steer: number;
  readonly drift: boolean;
  readonly nitro: boolean;
  readonly gun: boolean;
  readonly bomb: boolean;
  bindTouchButton: (el: HTMLElement | null, action: TouchAction) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

/**
 * Functional keyboard & multi-touch input manager with smooth axis interpolation.
 */
export function createInputManager(eventBus: EventBus): InputManager {
  const keys = new Set<string>();
  const touchState: Record<TouchAction, boolean> = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    drift: false,
    nitro: false,
    super: false,
    gun: false,
    bomb: false,
  };

  let throttle = 0;
  let brake = 0;
  let steer = 0;
  let drift = false;
  let nitro = false;
  let gun = false;
  let bomb = false;

  const onKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      if (e.code === 'KeyC') eventBus.emit('input:camera');
      if (e.code === 'KeyR') eventBus.emit('input:reset');
      if (e.code === 'Escape' || e.code === 'KeyP') eventBus.emit('input:pause');
      if (e.code === 'KeyM') eventBus.emit('input:mute');
    }
    keys.add(e.code);
  };

  const onKeyUp = (e: KeyboardEvent): void => {
    keys.delete(e.code);
  };

  const onBlur = (): void => {
    keys.clear();
    (Object.keys(touchState) as TouchAction[]).forEach((k) => {
      touchState[k] = false;
    });
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  const bindTouchButton = (el: HTMLElement | null, action: TouchAction): void => {
    if (!el) return;
    const activate = (e: PointerEvent): void => {
      e.preventDefault();
      el.setPointerCapture?.(e.pointerId);
      touchState[action] = true;
      el.classList.add('active');
    };
    const deactivate = (e: PointerEvent): void => {
      e.preventDefault();
      touchState[action] = false;
      el.classList.remove('active');
    };
    el.addEventListener('pointerdown', activate);
    el.addEventListener('pointerup', deactivate);
    el.addEventListener('pointercancel', deactivate);
  };

  const update = (dt: number): void => {
    const up = keys.has('KeyW') || keys.has('ArrowUp') || touchState.forward || touchState.super;
    const down = keys.has('KeyS') || keys.has('ArrowDown') || touchState.backward;
    const left = keys.has('KeyA') || keys.has('ArrowLeft') || touchState.left;
    const right = keys.has('KeyD') || keys.has('ArrowRight') || touchState.right;

    const targetThrottle = up ? 1 : 0;
    const targetBrake = down ? 1 : 0;
    const targetSteer = (left ? 1 : 0) - (right ? 1 : 0);

    const throttleRate = 10 * dt;
    const steerRate = targetSteer !== 0 ? 9 * dt : 12 * dt;

    throttle += (targetThrottle - throttle) * Math.min(1, throttleRate);
    brake += (targetBrake - brake) * Math.min(1, throttleRate);
    steer += (targetSteer - steer) * Math.min(1, steerRate);

    if (Math.abs(steer) < 0.005 && targetSteer === 0) steer = 0;

    drift = keys.has('Space') || touchState.drift;
    nitro =
      keys.has('ShiftLeft') ||
      keys.has('ShiftRight') ||
      keys.has('KeyN') ||
      touchState.nitro ||
      touchState.super;
    gun = keys.has('KeyF') || keys.has('KeyJ') || touchState.gun;
    bomb = keys.has('KeyG') || keys.has('KeyB') || keys.has('KeyK') || touchState.bomb;
  };

  const dispose = (): void => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
  };

  return {
    get throttle() {
      return throttle;
    },
    get brake() {
      return brake;
    },
    get steer() {
      return steer;
    },
    get drift() {
      return drift;
    },
    get nitro() {
      return nitro;
    },
    get gun() {
      return gun;
    },
    get bomb() {
      return bomb;
    },
    bindTouchButton,
    update,
    dispose,
  };
}
