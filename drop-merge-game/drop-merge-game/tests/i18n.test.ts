import { describe, expect, it } from 'vitest';
import { getStrings, normalizeLanguage } from '../src/config/i18n';

describe('i18n (EN / RU / VI / ZH)', () => {
  it('normalizes Chinese, Russian, Vietnamese, and fallback English codes', () => {
    expect(normalizeLanguage('zh')).toBe('zh');
    expect(normalizeLanguage('zh-CN')).toBe('zh');
    expect(normalizeLanguage('zh-Hans')).toBe('zh');
    expect(normalizeLanguage('zh-TW')).toBe('zh');
    expect(normalizeLanguage('zh-HK')).toBe('zh');
    expect(normalizeLanguage('ru-RU')).toBe('ru');
    expect(normalizeLanguage('vi-VN')).toBe('vi');
    expect(normalizeLanguage('fr-FR')).toBe('en');
    expect(normalizeLanguage(undefined)).toBe('en');
  });

  it('provides all 11 localized fruit names for every supported language', () => {
    for (const lang of ['en', 'ru', 'vi', 'zh'] as const) {
      expect(getStrings(lang).fruitNames).toHaveLength(11);
    }
  });
});

