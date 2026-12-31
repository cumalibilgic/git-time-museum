import { useMemo, useState, type PointerEvent } from 'react';
import { describeEvolution, fileCountSeries, FILE_KIND_LABELS, natureOf } from '@git-time-museum/shared';
import type { MuseumModel } from '../data/museumModel.ts';
import { describeSize } from '../timeline/events.ts';
import { formatDate } from '../timeline/format.ts';

interface EvolutionPanelProps {
  readonly model: MuseumModel;
  readonly index: number;
  readonly privateNames: boolean;
  readonly onSelect: (index: number) => void;
}

const WIDTH = 300;
const HEIGHT = 96;
const MAX_LARGE = 10;

export function EvolutionPanel({ model, index, privateNames, onSelect }: EvolutionPanelProps) {
  const { timeline, history } = model;
  const report = useMemo(() => describeEvolution(timeline, index), [timeline, index]);
  const series = useMemo(() => fileCountSeries(timeline), [timeline]);
  const large = useMemo(
    () =>
      [...model.majorCommits]
        .sort((a, b) => (history.commits[b]?.changes.length ?? 0) - (history.commits[a]?.changes.length ?? 0))
        .slice(0, MAX_LARGE)
        .sort((a, b) => a - b),
    [model, history],
  );
  const mostFiles = Math.max(1, ...report.kinds.map((entry) => entry.files));
  const mostChanges = Math.max(1, ...report.mostChanged.map((entry) => entry.changes));
  return (
    <div className="evolution">
      <p className="hint">
        {history.hasOlderCommits
          ? 'Measured from the earliest loaded commit to the selected commit.'
          : 'Measured from the first commit to the selected commit.'}
      </p>
      <dl className="stats">
        <Stat label="Commits" value={report.commits} />
        <Stat label="Files" value={report.files} />
        <Stat label="Folders" value={report.folders} />
      </dl>
      <p className="evolution__branch">
        Branch <strong>{privateNames ? 'hidden' : history.branch}</strong>
      </p>

      <h3>Files over time</h3>
      <FileCountChart series={series} index={index} dates={history.commits.map((c) => c.committedAt)} onSelect={onSelect} />

      {large.length > 0 && (
        <>
          <h3>Large changes</h3>
          <ol className="file-history">
            {large.map((position) => {
              const commit = history.commits[position];
              if (!commit) return null;
              return (
                <li key={position} className={position > index ? 'file-history__later' : undefined}>
                  <button
                    type="button"
                    className={`file-event file-event--${natureOf(commit)}`}
                    aria-current={position === index ? 'step' : undefined}
                    onClick={() => {
                      onSelect(position);
                    }}
                  >
                    <strong>{privateNames ? `Commit ${position + 1}` : commit.subject}</strong>
                    <time dateTime={commit.committedAt}>{formatDate(commit.committedAt)}</time>
                    <small>{describeSize(commit)}</small>
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      )}

      <h3>File types</h3>
      <ul className="meter-list">
        {report.kinds.map(({ kind, files }) => (
          <Meter key={kind} label={FILE_KIND_LABELS[kind]} value={files} share={files / mostFiles} />
        ))}
      </ul>

      <h3>Most often changed files</h3>
      <ul className="meter-list">
        {report.mostChanged.map(({ path, changes }, position) => (
          <Meter key={path} label={privateNames ? `File ${position + 1}` : path} value={changes} share={changes / mostChanges} />
        ))}
      </ul>
      <p className="hint">
        The number of commits that touched a file. It says nothing about quality or effort.
      </p>
    </div>
  );
}

function Stat({ label, value }: { readonly label: string; readonly value: number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value.toLocaleString('en')}</dd>
    </div>
  );
}

function Meter({ label, value, share }: { readonly label: string; readonly value: number; readonly share: number }) {
  return (
    <li title={`${label}: ${value}`}>
      <span className="meter__label">{label}</span>
      <span className="meter__value">{value}</span>
      <span className="meter__track" aria-hidden="true">
        <i style={{ width: `${share * 100}%` }} />
      </span>
    </li>
  );
}

interface FileCountChartProps {
  readonly series: readonly number[];
  readonly index: number;
  readonly dates: readonly string[];
  readonly onSelect: (index: number) => void;
}

function FileCountChart({ series, index, dates, onSelect }: FileCountChartProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const top = Math.max(1, ...series);
  const last = Math.max(1, series.length - 1);
  const x = (position: number): number => (position / last) * WIDTH;
  const y = (value: number): number => HEIGHT - (value / top) * (HEIGHT - 8);
  const line = series.map((value, position) => `${x(position).toFixed(1)},${y(value).toFixed(1)}`).join(' ');
  const shown = hovered ?? index;
  const indexAt = (event: PointerEvent<SVGSVGElement>): number => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const share = (event.clientX - bounds.left) / bounds.width;
    return Math.max(0, Math.min(series.length - 1, Math.round(share * last)));
  };
  return (
    <figure className="chart">
      <figcaption>
        <strong>{(series[shown] ?? 0).toLocaleString('en')} files</strong> after commit {shown + 1},{' '}
        {formatDate(dates[shown] ?? '')}
      </figcaption>
      <svg
        viewBox={`0 -4 ${WIDTH} ${HEIGHT + 8}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Number of files from ${series[0] ?? 0} to ${series.at(-1) ?? 0}, at most ${top}`}
        onPointerMove={(event) => {
          setHovered(indexAt(event));
        }}
        onPointerLeave={() => {
          setHovered(null);
        }}
        onClick={(event) => {
          onSelect(indexAt(event as unknown as PointerEvent<SVGSVGElement>));
        }}
      >
        <line className="chart__axis" x1={0} x2={WIDTH} y1={HEIGHT} y2={HEIGHT} />
        <polygon className="chart__area" points={`0,${HEIGHT} ${line} ${WIDTH},${HEIGHT}`} />
        <polyline className="chart__line" points={line} />
        <line className="chart__cursor" x1={x(shown)} x2={x(shown)} y1={0} y2={HEIGHT} />
      </svg>
      <p className="chart__scale" aria-hidden="true">
        <span>Commit 1</span>
        <span>Peak {top.toLocaleString('en')}</span>
        <span>Commit {series.length}</span>
      </p>
    </figure>
  );
}
