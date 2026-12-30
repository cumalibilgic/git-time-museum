interface LoadingScreenProps {
  readonly name: string;
  readonly step: string;
  readonly onCancel?: (() => void) | undefined;
}

/** A floor plan that draws itself while the history is read. */
export function LoadingScreen({ name, step, onCancel }: LoadingScreenProps) {
  return (
    <div className="loading" role="status" aria-live="polite">
      <svg className="loading__plan" viewBox="0 0 240 150" aria-hidden="true">
        <path pathLength={1} d="M95 145V95h50v50M95 145h16m18 0h16M112 95V20h16v75" />
        <path pathLength={1} d="M112 80H40v28h72M112 45H20v24h92" />
        <path pathLength={1} d="M128 82h84v28h-84M128 40h70v30h-70" />
        <path pathLength={1} d="M40 80V62M198 40V18h-34v22" />
      </svg>
      <p className="loading__name">{name}</p>
      <p className="loading__step">{step}</p>
      {onCancel && (
        <button type="button" className="button" onClick={onCancel}>
          Cancel
        </button>
      )}
    </div>
  );
}
