import type { QualityLevel } from '../museum/quality.ts';

/** Options from the address bar, for example `?quality=low&view=list`. */
export interface LaunchOptions {
  readonly quality: QualityLevel | null;
  readonly listView: boolean;
  readonly openDemo: boolean;
}

export function readLaunchOptions(search: string): LaunchOptions {
  const parameters = new URLSearchParams(search);
  const quality = parameters.get('quality');
  return {
    quality: quality === 'low' || quality === 'medium' || quality === 'high' ? quality : null,
    listView: parameters.get('view') === 'list',
    openDemo: parameters.has('demo'),
  };
}
