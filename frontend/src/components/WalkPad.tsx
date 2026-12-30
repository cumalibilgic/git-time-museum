import type { WalkInput } from '../museum/MuseumRenderer.ts';
import { Icon, type IconName } from './Icon.tsx';

const STILL: WalkInput = { forward: 0, strafe: 0, turn: 0, fast: false };

const BUTTONS: readonly { icon: IconName; label: string; input: Partial<WalkInput> }[] = [
  { icon: 'up', label: 'Walk forward', input: { forward: 1 } },
  { icon: 'left', label: 'Turn left', input: { turn: -1 } },
  { icon: 'down', label: 'Walk back', input: { forward: -1 } },
  { icon: 'right', label: 'Turn right', input: { turn: 1 } },
];

/** On-screen walking controls for touch devices. */
export function WalkPad({ onInput }: { readonly onInput: (input: WalkInput) => void }) {
  return (
    <div className="walk-pad" role="group" aria-label="Walking controls">
      {BUTTONS.map(({ icon, label, input }) => (
        <button
          key={icon}
          type="button"
          className={`walk-pad__${icon}`}
          aria-label={label}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            onInput({ ...STILL, ...input });
          }}
          onPointerUp={() => {
            onInput(STILL);
          }}
          onPointerCancel={() => {
            onInput(STILL);
          }}
          onContextMenu={(event) => {
            event.preventDefault();
          }}
        >
          <Icon name={icon} />
        </button>
      ))}
    </div>
  );
}
