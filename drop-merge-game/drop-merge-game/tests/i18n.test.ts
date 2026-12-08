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

  it('provides all 11 localized fruit names, 12 bot names, and 4 difficulties for every language', () => {
    for (const lang of ['en', 'ru', 'vi', 'zh'] as const) {
      const str = getStrings(lang);
      expect(str.fruitNames).toHaveLength(11);
      expect(str.botNames).toHaveLength(12);
      expect(str.duelDifficulties).toHaveLength(4);
    }
  });

  it('has zero Vietnamese diacritic leaks in English dictionary', () => {
    const en = getStrings('en');
    const viRegex = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;
    for (const val of Object.values(en)) {
      if (typeof val === 'string') {
        expect(val).not.toMatch(viRegex);
      } else if (Array.isArray(val)) {
        for (const item of val) expect(String(item)).not.toMatch(viRegex);
      } else if (val && typeof val === 'object') {
        for (const sub of Object.values(val)) expect(String(sub)).not.toMatch(viRegex);
      }
    }
  });
});

