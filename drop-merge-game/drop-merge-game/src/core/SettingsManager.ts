import { LanguageCode, normalizeLanguage } from '../config/i18n';
import { QualityLevel } from './QualityManager';
import { SAVE_SCHEMA_VERSION, StorageService } from './StorageService';

export interface UserSettings {
  readonly schemaVersion: number;
  language: LanguageCode;
  sfxEnabled: boolean;
  bgmEnabled: boolean;
  sfxVolume: number; // 0..1
  bgmVolume: number; // 0..1
  quality: QualityLevel;
  showTierNumbers: boolean;
  reduceShake: boolean;
  leftHanded: boolean;
  magnetEnabled: boolean;
  showAimGuide: boolean;
  ambientEffects: boolean;
}

const SETTINGS_KEY = 'juicy_drop_settings_v1';

export class SettingsManager {
  private readonly storage: StorageService;
  private settings: UserSettings;

  constructor(storage: StorageService, defaultLang: LanguageCode = 'en') {
    this.storage = storage;
    this.settings = this.load(defaultLang);
  }

  public get(): Readonly<UserSettings> {
    return this.settings;
  }

  public update(patch: Partial<Omit<UserSettings, 'schemaVersion'>>): Readonly<UserSettings> {
    this.settings = {
      ...this.settings,
      ...patch,
      schemaVersion: SAVE_SCHEMA_VERSION,
    };
    this.save();
    return this.settings;
  }

  private load(defaultLang: LanguageCode): UserSettings {
    const defaults: UserSettings = {
      schemaVersion: SAVE_SCHEMA_VERSION,
      language: defaultLang,
      sfxEnabled: true,
      bgmEnabled: true,
      sfxVolume: 0.85,
      bgmVolume: 0.45,
      quality: 'high',
      showTierNumbers: false,
      reduceShake: false,
      leftHanded: false,
      magnetEnabled: true,
      showAimGuide: true,
      ambientEffects: true,
    };

    const raw = this.storage.getRaw(SETTINGS_KEY);
    if (!raw) return defaults;
    try {
      const parsed = JSON.parse(raw) as Partial<UserSettings>;
      if (parsed.schemaVersion !== SAVE_SCHEMA_VERSION) return defaults;
      return {
        schemaVersion: SAVE_SCHEMA_VERSION,
        language: typeof parsed.language === 'string' ? normalizeLanguage(parsed.language) : defaultLang,
        sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : defaults.sfxEnabled,
        bgmEnabled: typeof parsed.bgmEnabled === 'boolean' ? parsed.bgmEnabled : defaults.bgmEnabled,
        sfxVolume: typeof parsed.sfxVolume === 'number' ? Math.max(0, Math.min(1, parsed.sfxVolume)) : defaults.sfxVolume,
        bgmVolume: typeof parsed.bgmVolume === 'number' ? Math.max(0, Math.min(1, parsed.bgmVolume)) : defaults.bgmVolume,
        quality:
          parsed.quality === 'high' || parsed.quality === 'medium' || parsed.quality === 'low'
            ? parsed.quality
            : defaults.quality,
        showTierNumbers: Boolean(parsed.showTierNumbers),
        reduceShake: Boolean(parsed.reduceShake),
        leftHanded: Boolean(parsed.leftHanded),
        magnetEnabled: typeof parsed.magnetEnabled === 'boolean' ? parsed.magnetEnabled : defaults.magnetEnabled,
        showAimGuide: typeof parsed.showAimGuide === 'boolean' ? parsed.showAimGuide : defaults.showAimGuide,
        ambientEffects: typeof parsed.ambientEffects === 'boolean' ? parsed.ambientEffects : defaults.ambientEffects,
      };
    } catch {
      return defaults;
    }
  }

  private save(): void {
    try {
      this.storage.setRaw(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore
    }
  }
}

