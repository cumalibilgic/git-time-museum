import { useEffect, useRef } from 'react';
import type { WalkInput } from '../museum/MuseumRenderer.ts';

const WALK_KEYS: Readonly<Record<string, Partial<Record<'forward' | 'strafe' | 'turn', number>>>> = {
  KeyW: { forward: 1 },
  ArrowUp: { forward: 1 },
  KeyS: { forward: -1 },
  ArrowDown: { forward: -1 },
  KeyA: { strafe: -1 },
  KeyD: { strafe: 1 },
  KeyQ: { turn: -1 },
  KeyE: { turn: 1 },
  ArrowLeft: { turn: -1 },
  ArrowRight: { turn: 1 },
};

const SLIDER_KEYS = /^(Arrow|Home|End|Page)/;

/** Fields and open dialogs keep their own keys. The timeline needs only a few. */
function isBusy({ target, code }: KeyboardEvent): boolean {
  if (document.querySelector('dialog[open]')) return true;
  if (target instanceof HTMLInputElement && target.type === 'range') return SLIDER_KEYS.test(code);
  return target instanceof HTMLElement && target.closest('input, select, textarea') !== null;
}

export interface ShortcutHandlers {
  /** Actions by `KeyboardEvent.code`, and `Search` and `Help` by their signs. */
  readonly actions: Readonly<Record<string, () => void>>;
  readonly onWalk: (input: WalkInput) => void;
  readonly canWalk: boolean;
}

export function useShortcuts(handlers: ShortcutHandlers): void {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });

  useEffect(() => {
    const pressed = new Set<string>();
    const publish = (fast: boolean): void => {
      const input = { forward: 0, strafe: 0, turn: 0 };
      for (const code of pressed) {
        for (const [axis, value] of Object.entries(WALK_KEYS[code] ?? {})) {
          input[axis as keyof typeof input] += value;
        }
      }
      latest.current.onWalk({ ...input, fast });
    };
    const release = (): void => {
      if (pressed.size === 0) return;
      pressed.clear();
      publish(false);
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      // These are letters and signs, which other keyboards have in other places.
      const isSearch = (event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k';
      const sign = isSearch || event.key === '/' ? 'Search' : event.key === '?' ? 'Help' : null;
      const open = sign && latest.current.actions[sign];
      if (open && !isBusy(event)) {
        event.preventDefault();
        open();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey || isBusy(event)) return;
      if (latest.current.canWalk && event.code in WALK_KEYS) {
        event.preventDefault();
        if (pressed.has(event.code)) return;
        pressed.add(event.code);
        publish(event.shiftKey);
        return;
      }
      const isButton = event.target instanceof HTMLElement && event.target.closest('button, [role=button], summary');
      if (isButton && (event.code === 'Space' || event.code === 'Enter')) return;
      const action = latest.current.actions[event.code];
      if (!action || event.repeat) return;
      event.preventDefault();
      action();
    };
    const onKeyUp = (event: KeyboardEvent): void => {
      if (pressed.delete(event.code)) publish(event.shiftKey);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', release);
    };
  }, []);
}
