import { Dialog } from './Dialog.tsx';

const SHORTCUTS: readonly (readonly [string, string])[] = [
  ['W A S D or arrow keys', 'Walk (switches to Free Explore)'],
  ['Shift', 'Walk faster'],
  ['Q / E', 'Turn left or right'],
  ['Drag', 'Look around'],
  ['Mouse wheel', 'Step forward or back'],
  ['Click', 'Visit an exhibit, a door or a spot on the floor'],
  ['Space', 'Play or pause the history'],
  [', and .', 'Previous or next commit'],
  ['Home and End', 'First or latest commit'],
  ['Page Up / Page Down', 'Previous or next large change'],
  ['/ or Ctrl K', 'Find a file or a commit'],
  ['R', 'Reset camera'],
  ['F', 'Focus the selected exhibit'],
  ['O', 'Show the whole building; drag to turn it'],
  ['T', 'Start the Cinematic Tour'],
  ['L', 'Switch between 3D and list view'],
  ['P', 'Show or hide the side panel'],
  ['H', 'Hide the interface'],
  ['Esc', 'Stop the tour or bring the interface back'],
];

interface HelpDialogProps {
  readonly onClose: () => void;
  /** Missing where the introduction cannot run, such as in the list view. */
  readonly onIntroduction?: (() => void) | undefined;
}

export function HelpDialog({ onClose, onIntroduction }: HelpDialogProps) {
  return (
    <Dialog title="Controls" onClose={onClose}>
      {onIntroduction && (
        <button type="button" className="button" onClick={onIntroduction}>
          Start the introduction
        </button>
      )}
      <dl className="shortcuts">
        {SHORTCUTS.map(([keys, action]) => (
          <div key={keys}>
            <dt>{keys}</dt>
            <dd>{action}</dd>
          </div>
        ))}
      </dl>
      <h3>Lights on the floor and colours of the timeline</h3>
      <ul className="legend">
        <li className="legend__added">Added: a new exhibit rises from the floor</li>
        <li className="legend__modified">Changed: the exhibit stays, its light turns on</li>
        <li className="legend__renamed">Moved: the exhibit is lifted away and arrives from above</li>
        <li className="legend__departed">Removed: the exhibit sinks into the floor</li>
      </ul>
      <p className="hint">
        Every fin of the ring in the atrium stands for a part of the history. The lit part ends at
        the selected commit.
      </p>
    </Dialog>
  );
}
