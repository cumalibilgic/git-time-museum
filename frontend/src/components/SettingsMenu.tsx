import type { QualityLevel } from '../museum/quality.ts';

export interface ViewSettings {
  readonly showHighlights: boolean;
  readonly privateNames: boolean;
  readonly reducedMotion: boolean;
}

interface SettingsMenuProps {
  readonly settings: ViewSettings;
  readonly onChange: (settings: ViewSettings) => void;
  readonly quality: QualityLevel;
  readonly isAutomatic: boolean;
  readonly onQuality: (quality: QualityLevel | 'auto') => void;
}

const CHOICES: readonly QualityLevel[] = ['low', 'medium', 'high'];

export function SettingsMenu({ settings, onChange, quality, isAutomatic, onQuality }: SettingsMenuProps) {
  const toggles: readonly (readonly [keyof ViewSettings, string, string])[] = [
    ['showHighlights', 'Commit cards', 'Show the facts of the selected commit'],
    ['reducedMotion', 'Reduce motion', 'Use short fades instead of camera movement'],
    ['privateNames', 'Hide names', 'Replace repository, folder and file names'],
  ];
  return (
    <div className="menu" role="group" aria-label="View settings">
      <label className="field field--inline">
        <span>Graphics</span>
        <select
          value={isAutomatic ? 'auto' : quality}
          onChange={(event) => {
            const { value } = event.target;
            onQuality(CHOICES.find((choice) => choice === value) ?? 'auto');
          }}
        >
          <option value="auto">Automatic ({quality})</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
      </label>
      {toggles.map(([key, label, detail]) => (
        <label key={key} className="toggle">
          <input
            type="checkbox"
            checked={settings[key]}
            onChange={(event) => {
              onChange({ ...settings, [key]: event.target.checked });
            }}
          />
          <span>
            {label}
            <small>{detail}</small>
          </span>
        </label>
      ))}
    </div>
  );
}
