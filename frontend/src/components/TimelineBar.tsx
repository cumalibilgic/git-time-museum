import { useMemo, useState, type PointerEvent } from 'react';
import { natureOf } from '@git-time-museum/shared';
import type { MuseumModel } from '../data/museumModel.ts';
import type { Playback } from '../hooks/usePlayback.ts';
import { densityBars } from '../timeline/density.ts';
import { describeSize, nextMajor } from '../timeline/events.ts';
import { formatDate, shortId } from '../timeline/format.ts';
import { PLAYBACK_SPEEDS } from '../timeline/playback.ts';
import { Icon } from './Icon.tsx';

interface TimelineBarProps {
  readonly model: MuseumModel;
  readonly index: number;
  readonly playback: Playback;
  readonly privateNames: boolean;
  readonly onSelect: (index: number) => void;
  readonly onFindCommit: () => void;
}

const MAX_BARS = 180;

export function TimelineBar({
  model,
  index,
  playback,
  privateNames,
  onSelect,
  onFindCommit,
}: TimelineBarProps) {
  const { history, majorCommits } = model;
  const last = history.commits.length - 1;
  const bars = useMemo(() => densityBars(history, majorCommits, MAX_BARS), [history, majorCommits]);
  const [hovered, setHovered] = useState<{ index: number; share: number } | null>(null);
  const peak = Math.max(1, ...bars.map((bar) => bar.peak));
  const commit = history.commits[index];
  if (!commit) return null;
  const subject = privateNames ? `Commit ${index + 1}` : commit.subject;
  const step = (target: number): void => {
    playback.pause();
    onSelect(target);
  };

  /** The commit that a click selects; the native slider keeps room for its handle. */
  const preview = (event: PointerEvent<HTMLInputElement>): void => {
    if (event.pointerType !== 'mouse') return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const share = Math.min(1, Math.max(0, (event.clientX - left - 8) / Math.max(1, width - 16)));
    setHovered({ index: Math.round(share * last), share });
  };
  const hoveredCommit = hovered && history.commits[hovered.index];

  return (
    <section className="timeline" aria-label="Commit timeline">
      <div className="timeline__controls" role="group" aria-label="Playback">
        <button type="button" className="icon-button" aria-label="First commit" title="First commit (Home)" disabled={index === 0} onClick={() => { step(0); }}>
          <Icon name="first" />
        </button>
        <button type="button" className="icon-button" aria-label="Previous commit" title="Previous commit (,)" disabled={index === 0} onClick={() => { step(index - 1); }}>
          <Icon name="previous" />
        </button>
        <button type="button" className="icon-button icon-button--play" aria-label={playback.isPlaying ? 'Pause' : 'Play'} title="Play or pause (Space)" onClick={playback.toggle}>
          <Icon name={playback.isPlaying ? 'pause' : 'play'} />
        </button>
        <button type="button" className="icon-button" aria-label="Next commit" title="Next commit (.)" disabled={index === last} onClick={() => { step(index + 1); }}>
          <Icon name="next" />
        </button>
        <button type="button" className="icon-button" aria-label="Latest commit" title="Latest commit (End)" disabled={index === last} onClick={() => { step(last); }}>
          <Icon name="last" />
        </button>
        <label className="speed">
          <span className="visually-hidden">Playback speed</span>
          <select
            value={playback.speed}
            onChange={(event) => {
              const speed = PLAYBACK_SPEEDS.find((value) => value === Number(event.target.value));
              if (speed) playback.setSpeed(speed);
            }}
          >
            {PLAYBACK_SPEEDS.map((speed) => (
              <option key={speed} value={speed}>
                {speed}×
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="timeline__track">
        <div className="timeline__bars" aria-hidden="true">
          {bars.map((bar) => {
            const largest = bar.hasMajor ? history.commits[bar.largest] : undefined;
            return (
            <span
              key={bar.from}
              className={[
                'bar',
                bar.from <= index ? 'bar--past' : '',
                bar.from <= index && index <= bar.to ? 'bar--current' : '',
                largest ? `bar--major bar--${natureOf(largest)}` : '',
                bar.hasMerge ? 'bar--merge' : '',
              ].join(' ')}
            >
              <i style={{ height: `${12 + 88 * Math.sqrt(bar.peak / peak)}%` }} />
            </span>
            );
          })}
        </div>
        <input
          type="range"
          min={0}
          max={last}
          value={index}
          aria-label="Selected commit"
          aria-valuetext={`Commit ${index + 1} of ${last + 1}, ${formatDate(commit.committedAt)}: ${subject}`}
          onKeyDown={(event) => {
            const direction = event.key === 'PageDown' ? 1 : event.key === 'PageUp' ? -1 : null;
            if (direction === null) return;
            event.preventDefault();
            const target = nextMajor(majorCommits, index, direction);
            if (target !== null) step(target);
          }}
          onPointerMove={preview}
          onPointerLeave={() => {
            setHovered(null);
          }}
          onChange={(event) => {
            step(Number(event.target.value));
          }}
        />
        {hovered && hoveredCommit && (
          <div className="timeline__preview" aria-hidden="true" style={{ insetInlineStart: `${hovered.share * 100}%`, translate: `${-hovered.share * 100}% 0` }}>
            <strong>{privateNames ? `Commit ${hovered.index + 1}` : hoveredCommit.subject}</strong>
            <span>
              {hovered.index + 1} / {last + 1} · {formatDate(hoveredCommit.committedAt)}
            </span>
            <span>{describeSize(hoveredCommit)}</span>
          </div>
        )}
      </div>

      <div className="timeline__commit">
        <p className="timeline__subject" title={subject}>
          {subject}
        </p>
        <p className="timeline__meta">
          <span>
            {index + 1} / {last + 1}
          </span>
          <time dateTime={commit.committedAt}>{formatDate(commit.committedAt)}</time>
          <button type="button" className="link" onClick={onFindCommit} title="Find a commit">
            {!privateNames && <code>{shortId(commit.id)}</code>} <Icon name="search" />
            <span className="visually-hidden">Find a commit</span>
          </button>
        </p>
      </div>
    </section>
  );
}
