import { useEffect, useMemo, useRef, useState } from 'react';
import { createScene, type MuseumModel } from '../data/museumModel.ts';
import type { CaptureView, MuseumRenderer } from '../museum/MuseumRenderer.ts';
import { drawCaption, drawMoment, type Caption } from '../museum/export/caption.ts';
import { downloadBlob, safeFileName, toPng } from '../museum/export/download.ts';
import { findVideoFormat } from '../museum/export/recorder.ts';
import type { Exhibit } from '../museum/layout/museumState.ts';
import type { QualityLevel } from '../museum/quality.ts';
import { STONE_THEME } from '../museum/theme.ts';
import { nextMajor } from '../timeline/events.ts';
import { formatDate, shortId } from '../timeline/format.ts';
import { Dialog } from './Dialog.tsx';
import { ErrorNotice } from './ErrorNotice.tsx';

interface ShareDialogProps {
  readonly model: MuseumModel;
  readonly index: number;
  readonly renderer: MuseumRenderer;
  readonly exhibit: Exhibit | undefined;
  readonly currentHall: string;
  readonly quality: QualityLevel;
  readonly privateNames: boolean;
  readonly onPrivateNames: (enabled: boolean) => void;
  readonly onRecord: () => void;
  readonly onClose: () => void;
}

const SIZES = {
  wide: { label: '1920 × 1080 (wide)', width: 1920, height: 1080 },
  social: { label: '1280 × 640 (GitHub preview)', width: 1280, height: 640 },
  square: { label: '1440 × 1440 (square)', width: 1440, height: 1440 },
  large: { label: '3840 × 2160 (4K)', width: 3840, height: 2160 },
} as const;
type SizeName = keyof typeof SIZES;

type ViewName = 'current' | 'atrium' | 'exhibit' | 'building';
const VIEWS: readonly (readonly [ViewName, string])[] = [
  ['current', 'Current view'],
  ['atrium', 'Atrium'],
  ['exhibit', 'Selected exhibit'],
  ['building', 'Whole building'],
];

type Comparison = 'none' | 'previous' | 'large' | 'first';

export function ShareDialog({
  model,
  index,
  renderer,
  exhibit,
  currentHall,
  quality,
  privateNames,
  onPrivateNames,
  onRecord,
  onClose,
}: ShareDialogProps) {
  const [size, setSize] = useState<SizeName>('wide');
  const [chosenView, setView] = useState<ViewName>('current');
  const [comparison, setComparison] = useState<Comparison>('none');
  const [isBest, setIsBest] = useState(quality !== 'low');
  const [showRepository, setShowRepository] = useState(true);
  const [showCommit, setShowCommit] = useState(true);
  const [showProgress, setShowProgress] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [status, setStatus] = useState<'idle' | 'working' | 'saved'>('idle');
  const preview = useRef<HTMLCanvasElement>(null);
  const videoFormat = findVideoFormat();

  const large = model.majorCommits.has(index) ? index : nextMajor(model.majorCommits, index, -1);
  const comparisons: readonly (readonly [Comparison, string, number | null])[] = [
    ['none', 'One moment', null],
    ['previous', 'Before and after this commit', index > 0 ? index - 1 : null],
    ['large', 'Since before the last large change', large !== null && large > 1 && large !== index ? large - 1 : null],
    ['first', 'First commit and this one', index > 0 ? 0 : null],
  ];
  const before = comparisons.find(([id]) => id === comparison)?.[2] ?? null;
  const beforeScene = useMemo(
    () => (before === null ? null : createScene(model, before, privateNames)),
    [model, before, privateNames],
  );
  const afterScene = useMemo(() => createScene(model, index, privateNames), [model, index, privateNames]);

  // A hall that did not exist yet cannot be shown, but the building always can.
  const place = chosenView === 'atrium' || chosenView === 'building' ? '' : chosenView === 'exhibit' ? (exhibit?.hallId ?? '') : currentHall;
  const isMissing = beforeScene !== null && !beforeScene.state.halls.has(place);
  const view: ViewName = isMissing ? 'building' : chosenView;

  const compose = (width: number, height: number): HTMLCanvasElement => {
    const commit = model.history.commits[index];
    const target: CaptureView = view === 'exhibit' ? (exhibit ? { exhibitId: exhibit.id } : 'current') : view;
    let canvas: HTMLCanvasElement;
    if (beforeScene && before !== null) {
      canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('The picture could not be created.');
      const gap = Math.max(2, Math.round(width / 480));
      const half = Math.floor((width - gap) / 2);
      context.fillStyle = STONE_THEME.text.light;
      context.fillRect(0, 0, width, height);
      const moments = [
        { scene: beforeScene, position: before, label: 'Before', x: 0 },
        { scene: afterScene, position: index, label: 'After', x: width - half },
      ];
      for (const { scene, position, label, x } of moments) {
        const picture = renderer.captureStill(half, height, { view: target, scene, frameLike: afterScene, best: isBest });
        context.drawImage(picture, x, 0);
        const date = formatDate(model.history.commits[position]?.committedAt ?? '');
        drawMoment(context, STONE_THEME, { x, width: half, label, detail: `Commit ${position + 1}, ${date}` });
      }
    } else {
      canvas = renderer.captureStill(width, height, { view: target, best: isBest });
    }
    const context = canvas.getContext('2d');
    if (!context || !commit) throw new Error('The picture could not be created.');
    const caption: Caption = {
      title: showRepository ? (privateNames ? 'Private repository' : model.history.name) : undefined,
      lines: showCommit
        ? [
            privateNames
              ? `Commit ${index + 1} · ${formatDate(commit.committedAt)}`
              : `${commit.subject} · ${shortId(commit.id)} · ${formatDate(commit.committedAt)}`,
          ]
        : [],
      progress: showProgress ? (index + 1) / model.timeline.length : undefined,
    };
    drawCaption(context, STONE_THEME, caption);
    return canvas;
  };
  const composeRef = useRef(compose);
  useEffect(() => {
    composeRef.current = compose;
  });

  // The preview uses the same code as the download, so it cannot promise anything else.
  useEffect(() => {
    const target = preview.current;
    if (!target) return;
    const { width, height } = SIZES[size];
    const scale = 640 / width;
    try {
      const picture = composeRef.current(640, Math.round(height * scale));
      target.width = picture.width;
      target.height = picture.height;
      target.getContext('2d')?.drawImage(picture, 0, 0);
    } catch (problem) {
      setError(problem);
    }
  }, [size, view, comparison, isBest, showRepository, showCommit, showProgress, privateNames, renderer]);

  const save = async (): Promise<void> => {
    setError(null);
    setStatus('working');
    // Lets the browser show the state of the button before the picture is drawn.
    await new Promise((resolve) => setTimeout(resolve, 30));
    try {
      const { width, height } = SIZES[size];
      const name = privateNames ? 'museum' : safeFileName(model.history.name);
      const blob = await toPng(compose(width, height));
      const commits = before === null ? `commit-${index + 1}` : `commits-${before + 1}-${index + 1}`;
      downloadBlob(blob, `${name}-${commits}.png`);
      setStatus('saved');
    } catch (problem) {
      setError(problem);
      setStatus('idle');
    }
  };

  const change = <T,>(apply: (value: T) => void) => (value: T): void => {
    apply(value);
    setStatus('idle');
  };
  const option = (label: string, checked: boolean, apply: (value: boolean) => void) => (
    <label className="toggle">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => {
          change(apply)(event.target.checked);
        }}
      />
      <span>{label}</span>
    </label>
  );
  const choice = <T extends string>(
    label: string,
    value: T,
    apply: (value: T) => void,
    options: readonly { id: T; label: string; disabled?: boolean }[],
  ) => (
    <label className="field">
      <span>{label}</span>
      <select
        value={value}
        onChange={(event) => {
          change(apply)(event.target.value as T);
        }}
      >
        {options.map((entry) => (
          <option key={entry.id} value={entry.id} disabled={entry.disabled}>
            {entry.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <Dialog title="Share the museum" onClose={onClose} wide>
      <div className="share">
        <div>
          <canvas ref={preview} className="share__preview" role="img" aria-label="Preview of the picture" />
          {isMissing && chosenView !== 'building' && (
            <p className="hint">This hall did not exist at the earlier commit, so the whole building is shown.</p>
          )}
        </div>
        <div className="share__options">
          {choice('View', chosenView, setView, VIEWS.map(([id, label]) => ({ id, label, disabled: id === 'exhibit' && !exhibit })))}
          {choice('Compare', comparison, setComparison, comparisons.map(([id, label, at]) => ({ id, label, disabled: id !== 'none' && at === null })))}
          {choice('Size', size, setSize, Object.entries(SIZES).map(([id, { label }]) => ({ id: id as SizeName, label })))}
          <fieldset>
            {option('Repository name', showRepository, setShowRepository)}
            {option('Commit message and date', showCommit, setShowCommit)}
            {option('Timeline position', showProgress, setShowProgress)}
            {option('Best graphics for this picture', isBest, setIsBest)}
            {option('Hide all names, also inside the museum', privateNames, onPrivateNames)}
          </fieldset>
          <button type="button" className="button button--primary" disabled={status === 'working'} aria-busy={status === 'working'} onClick={() => void save()}>
            {status === 'working' ? 'Drawing the picture…' : 'Download PNG'}
          </button>
          <button type="button" className="button" disabled={!videoFormat} onClick={onRecord}>
            Record 15 s Tour{videoFormat && ` (${videoFormat.extension === 'mp4' ? 'MP4' : 'WebM'})`}
          </button>
          {!videoFormat && (
            <p className="hint">
              This browser cannot record video. Download a PNG picture instead.
            </p>
          )}
          <p className="hint" role="status">
            {status === 'saved' ? 'The picture was saved to your downloads. ' : ''}
            Files are created in this browser and saved on your computer. Nothing is uploaded.
          </p>
          {error !== null && <ErrorNotice error={error} />}
        </div>
      </div>
    </Dialog>
  );
}
