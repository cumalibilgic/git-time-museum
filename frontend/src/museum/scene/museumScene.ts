import type { FileKind } from '@git-time-museum/shared';
import type { ExhibitStatus, MuseumState } from '../layout/museumState.ts';
import type { MuseumPlan } from '../layout/plan.ts';

/** Texts shown inside the building. Private exports swap in neutral names. */
export interface MuseumTexts {
  repository(): string;
  hall(id: string): string;
  hallDetail(id: string): string;
  exhibit(id: string, path: string): string;
}

/** Everything the renderer needs to know. It contains no Git concepts. */
export interface MuseumScene {
  readonly plan: MuseumPlan;
  readonly state: MuseumState;
  readonly texts: MuseumTexts;
  /** Changes per stretch of history and the last stretch already reached. */
  readonly activity: {
    readonly repository: readonly number[];
    readonly halls: ReadonlyMap<string, readonly number[]>;
    readonly reached: { readonly repository: number; readonly halls: number };
  };
}

export interface LabelContent {
  readonly title: string;
  readonly kind: FileKind;
}

export type MarkerStatus = Exclude<ExhibitStatus, 'steady'> | 'departed';
