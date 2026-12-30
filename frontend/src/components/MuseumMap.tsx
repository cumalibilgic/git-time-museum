import { useEffect, useRef } from 'react';
import type { CameraReport } from '../museum/MuseumRenderer.ts';
import type { MuseumScene } from '../museum/scene/museumScene.ts';

export interface CameraFeed {
  subscribe(listener: (report: CameraReport) => void): () => void;
}

interface MuseumMapProps {
  readonly scene: MuseumScene;
  readonly currentHall: string;
  readonly onSelect: (hallId: string) => void;
  /** Absent in the 2D view, which has no camera. */
  readonly camera?: CameraFeed | undefined;
}

/** Floor plan drawn from the same layout as the 3D building. */
export function MuseumMap({ scene, currentHall, onSelect, camera }: MuseumMapProps) {
  const visitor = useRef<SVGGElement>(null);
  const { bounds } = scene.plan;
  const size = Math.max(bounds.x1 - bounds.x0, bounds.z1 - bounds.z0);
  const margin = size * 0.05;
  const markerSize = Math.max(1.5, size / 38);

  useEffect(
    () =>
      camera?.subscribe(({ x, z, yaw, isInside }) => {
        // Follows every frame, so it bypasses React.
        visitor.current?.setAttribute('visibility', isInside ? 'visible' : 'hidden');
        visitor.current?.setAttribute(
          'transform',
          `translate(${x.toFixed(2)} ${z.toFixed(2)}) rotate(${((-yaw * 180) / Math.PI).toFixed(1)}) scale(${markerSize.toFixed(2)})`,
        );
      }),
    [camera, markerSize],
  );

  return (
    <svg
      className="map"
      role="group"
      aria-label="Museum map"
      viewBox={[
        bounds.x0 - margin,
        bounds.z0 - margin,
        bounds.x1 - bounds.x0 + margin * 2,
        bounds.z1 - bounds.z0 + margin * 2,
      ].join(' ')}
    >
      {[...scene.plan.halls.values()]
        .filter((hall) => !scene.state.halls.has(hall.id))
        .map(({ id, rect }) => (
          <rect key={id} className="map__closed" x={rect.x0} y={rect.z0} width={rect.x1 - rect.x0} height={rect.z1 - rect.z0} />
        ))}
      {[...scene.state.halls.values()].map(({ hall, corridorEnd }) => {
        const corridor = corridorEnd === null ? null : hall.corridorRect;
        return (
          corridor && (
            <rect key={hall.id} className="map__corridor" x={corridor.x0} y={corridor.z0} width={corridor.x1 - corridor.x0} height={corridor.z1 - corridor.z0} />
          )
        );
      })}
      {[...scene.state.halls.values()].map((state) => {
        const { id, rect } = state.hall;
        const isCurrent = id === currentHall;
        const changed =
          state.departed.length > 0 || state.exhibits.some((exhibit) => exhibit.status !== 'steady');
        return (
          <rect
            key={id}
            className={`map__hall${isCurrent ? ' map__hall--current' : ''}${changed ? ' map__hall--changed' : ''}`}
            x={rect.x0}
            y={rect.z0}
            width={rect.x1 - rect.x0}
            height={rect.z1 - rect.z0}
            role="button"
            tabIndex={0}
            aria-label={`Go to ${scene.texts.hall(id)}`}
            aria-current={isCurrent ? 'location' : undefined}
            onClick={() => {
              onSelect(id);
            }}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return;
              event.preventDefault();
              event.stopPropagation();
              onSelect(id);
            }}
          >
            <title>{scene.texts.hall(id)}</title>
          </rect>
        );
      })}
      {camera && (
        <g ref={visitor} className="map__visitor">
          <path d="M0 -1.5L0.9 0.9L0 0.4L-0.9 0.9Z" />
        </g>
      )}
    </svg>
  );
}
