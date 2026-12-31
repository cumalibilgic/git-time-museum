const FRAME_RATE = 30;

export interface VideoFormat {
  readonly mimeType: string;
  readonly extension: 'webm' | 'mp4';
}

// Older versions of Safari record MP4 only.
const FORMATS: readonly VideoFormat[] = [
  { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
  { mimeType: 'video/webm;codecs=vp8', extension: 'webm' },
  { mimeType: 'video/webm', extension: 'webm' },
  { mimeType: 'video/mp4', extension: 'mp4' },
];

/** The first format this browser can record, or null. */
export function findVideoFormat(): VideoFormat | null {
  if (typeof MediaRecorder === 'undefined') return null;
  if (typeof HTMLCanvasElement.prototype.captureStream !== 'function') return null;
  return FORMATS.find(({ mimeType }) => MediaRecorder.isTypeSupported(mimeType)) ?? null;
}

/** Records a canvas into a video file. The data never leaves the browser. */
export class CanvasRecorder {
  readonly #recorder: MediaRecorder;
  readonly #stream: MediaStream;
  readonly #chunks: Blob[] = [];
  readonly #result: Promise<Blob>;

  constructor(canvas: HTMLCanvasElement, format: VideoFormat, bitsPerSecond: number) {
    this.#stream = canvas.captureStream(FRAME_RATE);
    this.#recorder = new MediaRecorder(this.#stream, {
      mimeType: format.mimeType,
      videoBitsPerSecond: bitsPerSecond,
    });
    this.#result = new Promise((resolve, reject) => {
      this.#recorder.ondataavailable = (event) => {
        if (event.data.size > 0) this.#chunks.push(event.data);
      };
      this.#recorder.onerror = () => {
        reject(new Error('The browser stopped the recording.'));
      };
      this.#recorder.onstop = () => {
        const blob = new Blob(this.#chunks, { type: `video/${format.extension}` });
        if (blob.size > 0) resolve(blob);
        else reject(new Error('The browser produced an empty recording.'));
      };
    });
    // A cancelled recording is allowed to stay unread.
    this.#result.catch(() => undefined);
  }

  start(): void {
    this.#recorder.start(1000);
  }

  finish(): Promise<Blob> {
    this.cancel();
    return this.#result;
  }

  cancel(): void {
    if (this.#recorder.state !== 'inactive') this.#recorder.stop();
    for (const track of this.#stream.getTracks()) track.stop();
  }
}
