import { expect, type Locator, type Page } from '@playwright/test';

/** Finds its way around the museum and waits for its real state. */
export class MuseumApp {
  readonly page: Page;
  readonly museum: Locator;
  readonly canvas: Locator;
  readonly panel: Locator;

  constructor(page: Page) {
    this.page = page;
    this.museum = page.getByTestId('museum');
    this.canvas = page.locator('canvas.stage');
    this.panel = page.getByRole('complementary', { name: 'Museum information' });
  }

  /** Low quality keeps the tests fast on machines without a graphics card. */
  async openDemo(options = ''): Promise<void> {
    await this.page.goto(`/?quality=low${options}`);
    await this.page.getByRole('button', { name: 'Explore Demo Museum' }).click();
    await this.ready();
  }

  async ready(): Promise<void> {
    await expect(this.museum).toHaveAttribute('data-ready', 'true');
    await this.settled();
  }

  /** The renderer stops drawing as soon as nothing moves. */
  async settled(): Promise<void> {
    await expect(this.canvas).toHaveAttribute('data-settled', 'true', { timeout: 90_000 });
  }

  async camera(): Promise<string> {
    return (await this.canvas.getAttribute('data-camera')) ?? '';
  }

  async goToHall(name: string): Promise<void> {
    const before = await this.camera();
    await this.panel.getByRole('button', { name: new RegExp(`^${name}\\s*\\d+ exhibits?$`) }).click();
    await expect.poll(() => this.camera()).not.toBe(before);
    await this.settled();
  }

  /** Number of clearly different colours, which is small for an empty picture. */
  async countColours(): Promise<number> {
    const picture = (await this.canvas.screenshot()).toString('base64');
    return this.page.evaluate(async (source) => {
      const image = new Image();
      image.src = `data:image/png;base64,${source}`;
      await image.decode();
      const surface = document.createElement('canvas');
      surface.width = 160;
      surface.height = 100;
      const context = surface.getContext('2d') as CanvasRenderingContext2D;
      context.drawImage(image, 0, 0, 160, 100);
      const { data } = context.getImageData(0, 0, 160, 100);
      const colours = new Set<number>();
      for (let i = 0; i < data.length; i += 4) {
        colours.add((((data[i] ?? 0) >> 4) << 8) | (((data[i + 1] ?? 0) >> 4) << 4) | ((data[i + 2] ?? 0) >> 4));
      }
      return colours.size;
    }, picture);
  }
}
