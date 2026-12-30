import type { CameraFeed } from '../components/MuseumMap.tsx';
import type { CameraReport } from '../museum/MuseumRenderer.ts';

/** Passes camera positions to the map without rendering React on every frame. */
export class CameraChannel implements CameraFeed {
  readonly #listeners = new Set<(report: CameraReport) => void>();
  #latest: CameraReport | null = null;

  publish(report: CameraReport): void {
    this.#latest = report;
    for (const listener of this.#listeners) listener(report);
  }

  subscribe(listener: (report: CameraReport) => void): () => void {
    this.#listeners.add(listener);
    if (this.#latest) listener(this.#latest);
    return () => {
      this.#listeners.delete(listener);
    };
  }
}
