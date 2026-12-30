import type { MuseumScene } from '../museum/scene/museumScene.ts';

interface HallListProps {
  readonly scene: MuseumScene;
  readonly currentHall: string;
  readonly onSelect: (hallId: string) => void;
}

export function HallList({ scene, currentHall, onSelect }: HallListProps) {
  return (
    <ul className="hall-list">
      {[...scene.state.halls.values()]
        .sort((a, b) => (a.hall.id < b.hall.id ? -1 : 1))
        .map(({ hall }) => (
          <li key={hall.id}>
            <button
              type="button"
              className="hall-list__item"
              aria-current={hall.id === currentHall ? 'location' : undefined}
              style={{ paddingInlineStart: `${12 + depthOf(scene, hall.id) * 14}px` }}
              onClick={() => {
                onSelect(hall.id);
              }}
            >
              <span>{hall.id === '' ? 'Atrium' : scene.texts.hall(hall.id)}</span>
              <small>{scene.texts.hallDetail(hall.id)}</small>
            </button>
          </li>
        ))}
    </ul>
  );
}

function depthOf(scene: MuseumScene, id: string): number {
  let depth = 0;
  let parent = scene.plan.halls.get(id)?.parentId ?? null;
  while (parent !== null) {
    depth += 1;
    parent = scene.plan.halls.get(parent)?.parentId ?? null;
  }
  return depth;
}
