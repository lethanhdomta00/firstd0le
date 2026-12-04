import { CrazyGamesAdapter } from './CrazyGamesAdapter';
import { GameDistributionAdapter } from './GameDistributionAdapter';
import { MockAdapter } from './MockAdapter';
import { IPlatformAdapter, PlatformId } from './types';
import { YandexAdapter } from './YandexAdapter';

export * from './types';

function resolveTargetPlatform(): PlatformId {
  const raw = (import.meta.env.VITE_PLATFORM as string | undefined)?.toLowerCase();
  if (raw === 'yandex' || raw === 'gd' || raw === 'crazygames') {
    return raw;
  }
  return 'mock';
}

/**
 * Initializes the configured PlatformAdapter.
 * Per Section 5.6 & 9: if the platform SDK fails during init(), gracefully falls back to MockAdapter
 * so the game NEVER crashes.
 */
export async function createPlatformAdapter(): Promise<IPlatformAdapter> {
  const target = resolveTargetPlatform();
  let adapter: IPlatformAdapter;

  switch (target) {
    case 'yandex':
      adapter = new YandexAdapter();
      break;
    case 'gd':
      adapter = new GameDistributionAdapter();
      break;
    case 'crazygames':
      adapter = new CrazyGamesAdapter();
      break;
    default:
      adapter = new MockAdapter();
      break;
  }

  try {
    await adapter.init();
    return adapter;
  } catch (err) {
    console.warn(`[Platform] ${target} init failed, falling back to no-ads MockAdapter:`, err);
    const fallback = new MockAdapter();
    await fallback.init();
    return fallback;
  }
}

