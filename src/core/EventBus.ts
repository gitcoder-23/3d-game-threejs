export type EventCallback = (payload?: unknown) => void;

export interface EventBus {
  on: (event: string, callback: EventCallback) => () => void;
  off: (event: string, callback: EventCallback) => void;
  emit: (event: string, payload?: unknown) => void;
}

/**
 * Functional pub/sub event bus for decoupled game state, HUD, and audio events.
 */
export function createEventBus(): EventBus {
  const listeners = new Map<string, Set<EventCallback>>();

  const off = (event: string, callback: EventCallback): void => {
    const set = listeners.get(event);
    if (set) set.delete(callback);
  };

  const on = (event: string, callback: EventCallback): (() => void) => {
    let set = listeners.get(event);
    if (!set) {
      set = new Set<EventCallback>();
      listeners.set(event, set);
    }
    set.add(callback);
    return () => off(event, callback);
  };

  const emit = (event: string, payload?: unknown): void => {
    const set = listeners.get(event);
    if (!set) return;
    for (const cb of set) {
      cb(payload);
    }
  };

  return { on, off, emit };
}
