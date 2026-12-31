export type QualityLevel = 'low' | 'medium' | 'high';

export interface QualitySettings {
  readonly pixelRatio: number;
  readonly shadowMapSize: number;
  readonly reflections: boolean;
  readonly postProcessing: boolean;
  /** Darkens corners and contact points, computed from the depth of the picture. */
  readonly contactShade: boolean;
  readonly textureDetail: 256 | 512 | 1024;
  /** Halls closer than this are built around the visitor (metres). */
  readonly drawDistance: number;
}

export const QUALITY: Readonly<Record<QualityLevel, QualitySettings>> = {
  low: {
    pixelRatio: 1,
    shadowMapSize: 0,
    reflections: false,
    postProcessing: false,
    contactShade: false,
    textureDetail: 256,
    drawDistance: 18,
  },
  medium: {
    pixelRatio: 1.25,
    shadowMapSize: 2048,
    reflections: false,
    postProcessing: true,
    contactShade: false,
    textureDetail: 512,
    drawDistance: 28,
  },
  high: {
    pixelRatio: 1.75,
    shadowMapSize: 4096,
    reflections: true,
    postProcessing: true,
    contactShade: true,
    textureDetail: 1024,
    drawDistance: 40,
  },
};

/** A first guess; the renderer steps down by itself when frames take too long. */
export function detectQuality(): QualityLevel {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  if (coarse || memory <= 4 || navigator.hardwareConcurrency <= 4) return 'low';
  return memory < 8 ? 'medium' : 'high';
}

export function lowerQuality(level: QualityLevel): QualityLevel | null {
  return level === 'high' ? 'medium' : level === 'medium' ? 'low' : null;
}

export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2');
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return context !== null;
  } catch {
    return false;
  }
}
