export type BackgroundTheme = 'morning' | 'sunset' | 'night';

export interface AtlasSpriteSource {
  readonly image: HTMLImageElement;
  readonly sx: number;
  readonly sy: number;
  readonly sw: number;
  readonly sh: number;
}

const CELL_LG = 512;
const CELL_SM = 256;

function loadImage(src: string, timeoutMs = 2500): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (img: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(img);
    };

    const timer = window.setTimeout(() => finish(null), timeoutMs);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = src;
  });
}

/**
 * AssetLoader (Section 3.6 & 6.4):
 * - Fast non-blocking initial boot: awaits only the lightweight 256px mipmap atlas (~97 KB)
 *   + Morning background (~80 KB) with a strict 2.5s safety timeout so splash can NEVER hang.
 * - Full 512px HD atlas upgrades seamlessly in the background right after first paint.
 * - Sunset & Night backgrounds lazy-load when approaching their tier/Fever.
 */
export class AssetLoader {
  private atlasLg: HTMLImageElement | null = null;
  private atlasSm: HTMLImageElement | null = null;
  private bgImages: Record<BackgroundTheme, HTMLImageElement | null> = {
    morning: null,
    sunset: null,
    night: null,
  };
  private bgLoading = new Set<BackgroundTheme>();

  public async loadInitial(onProgress?: (ratio: number) => void): Promise<void> {
    let completed = 0;
    const total = 2;
    const bump = () => {
      completed++;
      onProgress?.(completed / total);
    };

    // Start HD 512px atlas in background (non-blocking — seamlessly upgrades once ready)
    void loadImage('./assets/sprites/fruits-atlas.webp', 8000).then((img) => {
      if (img) this.atlasLg = img;
    });

    await Promise.all([
      loadImage('./assets/sprites/fruits-atlas-sm.webp', 2500).then((img) => {
        this.atlasSm = img;
        bump();
      }),
      loadImage('./assets/backgrounds/bg_morning.webp', 2500).then((img) => {
        this.bgImages.morning = img;
        bump();
      }),
    ]);
  }

  public getFruitAtlasSource(
    col: number,
    row: number,
    renderedDiameterPx: number,
  ): AtlasSpriteSource | null {
    const useMip = renderedDiameterPx <= 150 && this.atlasSm && this.atlasSm.naturalWidth > 0;
    const img = useMip ? this.atlasSm : this.atlasLg ?? this.atlasSm;
    if (!img || img.naturalWidth === 0) return null;
    const cell = img === this.atlasSm ? CELL_SM : CELL_LG;
    return {
      image: img,
      sx: col * cell,
      sy: row * cell,
      sw: cell,
      sh: cell,
    };
  }

  public getBackground(theme: BackgroundTheme): HTMLImageElement | null {
    return this.bgImages[theme];
  }

  public ensureBackgroundLazy(theme: BackgroundTheme): void {
    if (this.bgImages[theme] || this.bgLoading.has(theme)) return;
    this.bgLoading.add(theme);
    const path =
      theme === 'sunset'
        ? './assets/backgrounds/bg_sunset.webp'
        : theme === 'night'
          ? './assets/backgrounds/bg_night.webp'
          : './assets/backgrounds/bg_morning.webp';

    void loadImage(path, 6000).then((img) => {
      this.bgImages[theme] = img;
      this.bgLoading.delete(theme);
    });
  }
}
