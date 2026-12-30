import { useEffect, useRef, useState } from 'react';
import type { MuseumModel } from '../data/museumModel.ts';
import type { MuseumRenderer } from '../museum/MuseumRenderer.ts';
import { drawCaption, type Caption } from '../museum/export/caption.ts';
import { downloadBlob, safeFileName, toPng } from '../museum/export/download.ts';
import { findVideoFormat } from '../museum/export/recorder.ts';
import { STONE_THEME } from '../museum/theme.ts';
import { formatDate, shortId } from '../timeline/format.ts';
import { Dialog } from './Dialog.tsx';
import { ErrorNotice } from './ErrorNotice.tsx';

interface ShareDialogProps {
  readonly model: MuseumModel;
  readonly index: number;
  readonly renderer: MuseumRenderer;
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

export function ShareDialog({
  model,
  index,
  renderer,
  privateNames,
  onPrivateNames,
  onRecord,
  onClose,
}: ShareDialogProps) {
  const [size, setSize] = useState<SizeName>('wide');
  const [showRepository, setShowRepository] = useState(true);
  const [showCommit, setShowCommit] = useState(true);
  const [showProgress, setShowProgress] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [isSaved, setIsSaved] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);
  const videoFormat = findVideoFormat();

  const compose = (width: number, height: number): HTMLCanvasElement => {
    const canvas = renderer.captureStill(width, height);
    const context = canvas.getContext('2d');
    const commit = model.history.commits[index];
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
  }, [size, showRepository, showCommit, showProgress, privateNames, renderer]);

  const save = async (): Promise<void> => {
    setError(null);
    try {
      const { width, height } = SIZES[size];
      const name = privateNames ? 'museum' : safeFileName(model.history.name);
      const blob = await toPng(compose(width, height));
      downloadBlob(blob, `${name}-commit-${index + 1}.png`);
      setIsSaved(true);
    } catch (problem) {
      setError(problem);
    }
  };

  const option = (label: string, checked: boolean, change: (value: boolean) => void) => (
    <label className="toggle">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => {
          change(event.target.checked);
          setIsSaved(false);
        }}
      />
      <span>{label}</span>
    </label>
  );

  return (
    <Dialog title="Share the museum" onClose={onClose} wide>
      <div className="share">
        <canvas ref={preview} className="share__preview" role="img" aria-label="Preview of the picture" />
        <div className="share__options">
          <label className="field">
            <span>Size</span>
            <select
              value={size}
              onChange={(event) => {
                setSize(event.target.value as SizeName);
              }}
            >
              {Object.entries(SIZES).map(([name, { label }]) => (
                <option key={name} value={name}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {option('Repository name', showRepository, setShowRepository)}
          {option('Commit message and date', showCommit, setShowCommit)}
          {option('Timeline position', showProgress, setShowProgress)}
          {option('Hide all names, also inside the museum', privateNames, onPrivateNames)}
          <button type="button" className="button button--primary" onClick={() => void save()}>
            Download PNG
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
            {isSaved ? 'The picture was saved to your downloads. ' : ''}
            Files are created in this browser and saved on your computer. Nothing is uploaded.
          </p>
          {error !== null && <ErrorNotice error={error} />}
        </div>
      </div>
    </Dialog>
  );
}
