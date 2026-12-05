export type LanguageCode = 'en' | 'ru' | 'vi' | 'zh';

export const SUPPORTED_LANGUAGES: readonly { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'ru', label: 'RU' },
  { code: 'vi', label: 'VI' },
  { code: 'zh', label: '中文' },
] as const;

export function normalizeLanguage(raw: string | null | undefined): LanguageCode {
  if (!raw) return 'en';
  const lower = raw.toLowerCase().trim();
  if (lower.startsWith('zh')) return 'zh'; // maps zh, zh-CN, zh-Hans, zh-TW, zh-HK -> zh
  if (lower.startsWith('ru')) return 'ru';
  if (lower.startsWith('vi')) return 'vi';
  return 'en';
}

export function detectBrowserLanguage(): LanguageCode {
  if (typeof navigator === 'undefined') return 'en';
  return normalizeLanguage(navigator.language || navigator.languages?.[0]);
}

export interface TranslationStrings {
  readonly score: string;
  readonly best: string;
  readonly fever: string;
  readonly next: string;
  readonly then: string;
  readonly evolution: string;
  readonly coins: string;
  readonly shake: string;
  readonly free: string;
  readonly watchAd: string;
  readonly settings: string;
  readonly restart: string;
  readonly topHistory: string;
  readonly close: string;
  readonly continuePlay: string;
  readonly playerName: string;
  readonly sfx: string;
  readonly bgm: string;
  readonly language: string;
  readonly quality: string;
  readonly qualityHigh: string;
  readonly qualityMed: string;
  readonly qualityLow: string;
  readonly showTierNumbers: string;
  readonly reduceShake: string;
  readonly leftHanded: string;
  readonly smartMagnet: string;
  readonly aimGuide: string;
  readonly ambientEffects: string;
  readonly exitToMenu: string;
  readonly welcomeSub: string;
  readonly welcomePlaceholder: string;
  readonly randomName: string;
  readonly startPlay: string;
  readonly gameOver: string;
  readonly highestFruit: string;
  readonly earnedCoins: string;
  readonly doubleCoinsAd: string;
  readonly doubledDone: string;
  readonly reviveAd: string;
  readonly playAgain: string;
  readonly rivalCompare: string;
  readonly rankTop1: string;
  readonly pointsToBeat: (pts: string, name: string) => string;
  readonly youSuffix: string;
  readonly topPercent: (pct: number) => string;
  readonly historyTitle: string;
  readonly historyEmpty: string;
  readonly tutorialDrag: string;
  readonly tutorialMerge: string;
  readonly discoveryNew: (fruitName: string, bonus: number) => string;
  readonly adUnavailable: string;
  readonly adSkipped: string;
  readonly mockAdTitle: string;
  readonly mockAdSub: string;
  readonly mockAdComplete: string;
  readonly mockAdCloseEarly: string;
  readonly fruitNames: readonly string[];
}

const DICT: Record<LanguageCode, TranslationStrings> = {
  en: {
    score: 'SCORE',
    best: 'Best',
    fever: 'FEVER',
    next: 'NEXT',
    then: 'Then',
    evolution: 'EVOLUTION',
    coins: 'Coins',
    shake: 'Shake',
    free: 'FREE',
    watchAd: 'AD',
    settings: 'Settings',
    restart: 'Restart',
    topHistory: 'Top',
    close: 'Close',
    continuePlay: 'Continue',
    playerName: 'Player Name',
    sfx: 'Sound (SFX)',
    bgm: 'Music (BGM)',
    language: 'Language',
    quality: 'Graphics Quality',
    qualityHigh: 'High',
    qualityMed: 'Med',
    qualityLow: 'Low',
    showTierNumbers: 'Show Tier Numbers (Colorblind)',
    reduceShake: 'Reduce Screen Shake',
    leftHanded: 'Left-Handed Layout',
    smartMagnet: 'Smart Magnetic Nudge',
    aimGuide: 'Aim Guide Line',
    ambientEffects: 'Background Effects',
    exitToMenu: '🚪 Exit',
    welcomeSub: 'Enter your name to save records & compare with other players!',
    welcomePlaceholder: 'Leave empty for a random name...',
    randomName: 'Random',
    startPlay: 'Play',
    gameOver: 'GAME OVER',
    highestFruit: 'Highest Fruit',
    earnedCoins: 'Earned',
    doubleCoinsAd: 'x2 Coins (Ad)',
    doubledDone: 'Coins x2!',
    reviveAd: 'Revive (Clear 40%)',
    playAgain: 'Play Again',
    rivalCompare: 'RANDOM RIVALS',
    rankTop1: 'Rank #1 in group!',
    pointsToBeat: (pts, name) => `${pts} pts to beat ${name}`,
    youSuffix: ' (You)',
    topPercent: (pct) => `Top ${pct}%`,
    historyTitle: 'High Score History',
    historyEmpty: 'No saved runs yet. Finish a game or restart to record your score!',
    tutorialDrag: 'Drag to aim • Release to drop!',
    tutorialMerge: 'Same fruits merge!',
    discoveryNew: (fruit, bonus) => `NEW ${fruit}! +${bonus} Coins`,
    adUnavailable: 'No ad available right now. Try again later!',
    adSkipped: 'Watch the full ad to claim your reward!',
    mockAdTitle: 'Sponsored Video (Mock Ad)',
    mockAdSub: 'Local test mode — simulate full watch or early close.',
    mockAdComplete: 'Claim Reward',
    mockAdCloseEarly: 'Close Early',
    fruitNames: [
      'Blueberry', 'Cherry', 'Kiwi', 'Lemon', 'Plum',
      'Orange', 'Peach', 'Green Pear', 'Pineapple', 'Coconut', 'Mega Melon',
    ],
  },
  ru: {
    score: 'СЧЁТ',
    best: 'Рекорд',
    fever: 'ЖАРА',
    next: 'ДАЛЕЕ',
    then: 'Потом',
    evolution: 'ЭВОЛЮЦИЯ',
    coins: 'Монеты',
    shake: 'Тряска',
    free: 'БЕСПЛ.',
    watchAd: 'РЕКЛ.',
    settings: 'Настройки',
    restart: 'Заново',
    topHistory: 'Топ',
    close: 'Закрыть',
    continuePlay: 'Продолжить',
    playerName: 'Имя игрока',
    sfx: 'Звуки (SFX)',
    bgm: 'Музыка (BGM)',
    language: 'Язык',
    quality: 'Качество графики',
    qualityHigh: 'Выс.',
    qualityMed: 'Сред.',
    qualityLow: 'Низ.',
    showTierNumbers: 'Номера уровней (дальтонизм)',
    reduceShake: 'Уменьшить тряску',
    leftHanded: 'Режим для левши',
    smartMagnet: 'Умный магнит',
    aimGuide: 'Линия прицела',
    ambientEffects: 'Эффекты фона',
    exitToMenu: '🚪 Выход',
    welcomeSub: 'Введите имя, чтобы сохранять рекорды и сравнивать результаты!',
    welcomePlaceholder: 'Оставьте пустым для случайного...',
    randomName: 'Случайное',
    startPlay: 'Играть',
    gameOver: 'ИГРА ОКОНЧЕНА',
    highestFruit: 'Макс. фрукт',
    earnedCoins: 'Награда',
    doubleCoinsAd: 'x2 Монет (Рекл.)',
    doubledDone: 'Монеты x2!',
    reviveAd: 'Возродить (−40%)',
    playAgain: 'Играть снова',
    rivalCompare: 'СЛУЧАЙНЫЕ СОПЕРНИКИ',
    rankTop1: '№1 в этой группе!',
    pointsToBeat: (pts, name) => `Ещё ${pts} до ${name}`,
    youSuffix: ' (Вы)',
    topPercent: (pct) => `Топ ${pct}%`,
    historyTitle: 'История рекордов',
    historyEmpty: 'Пока нет сохранённых игр. Завершите партию для записи рекорда!',
    tutorialDrag: 'Тяните и отпускайте!',
    tutorialMerge: 'Одинаковые сливаются!',
    discoveryNew: (fruit, bonus) => `НОВЫЙ: ${fruit}! +${bonus}`,
    adUnavailable: 'Реклама временно недоступна.',
    adSkipped: 'Досмотрите рекламу для награды!',
    mockAdTitle: 'Тестовая реклама (Mock)',
    mockAdSub: 'Локальный режим — проверьте награду или раннее закрытие.',
    mockAdComplete: 'Получить награду',
    mockAdCloseEarly: 'Закрыть рано',
    fruitNames: [
      'Черника', 'Вишня', 'Киви', 'Лимон', 'Слива',
      'Апельсин', 'Персик', 'Груша', 'Ананас', 'Кокос', 'Мега Арбуз',
    ],
  },
  vi: {
    score: 'ĐIỂM',
    best: 'Kỷ lục',
    fever: 'FEVER',
    next: 'TIẾP',
    then: 'Sau',
    evolution: 'TIẾN HÓA',
    coins: 'Xu',
    shake: 'Lắc hũ',
    free: 'FREE',
    watchAd: 'AD',
    settings: 'Cài đặt',
    restart: 'Chơi lại',
    topHistory: 'Top',
    close: 'Đóng',
    continuePlay: 'Tiếp tục chơi',
    playerName: 'Tên người chơi',
    sfx: 'Âm thanh (SFX)',
    bgm: 'Nhạc nền (BGM)',
    language: 'Ngôn ngữ',
    quality: 'Chất lượng đồ họa',
    qualityHigh: 'Cao',
    qualityMed: 'Vừa',
    qualityLow: 'Thấp',
    showTierNumbers: 'Hiện số cấp trên quả (Mù màu)',
    reduceShake: 'Giảm rung màn hình',
    leftHanded: 'Chế độ thuận tay trái',
    smartMagnet: 'Tự hút thông minh',
    aimGuide: 'Kẻ góc (Đường ngắm)',
    ambientEffects: 'Hiệu ứng chuyển động nền',
    exitToMenu: '🚪 Thoát',
    welcomeSub: 'Nhập tên để lưu kỷ lục & so tài cùng người chơi khác!',
    welcomePlaceholder: 'Để trống để tự đặt tên ngẫu nhiên...',
    randomName: 'Ngẫu nhiên',
    startPlay: 'Bắt đầu',
    gameOver: 'GAME OVER',
    highestFruit: 'Quả lớn nhất',
    earnedCoins: 'Nhận được',
    doubleCoinsAd: 'x2 Xu (Xem Ad)',
    doubledDone: 'Đã nhân đôi Xu!',
    reviveAd: 'Hồi sinh (Xóa 40%)',
    playAgain: 'Chơi lại ngay',
    rivalCompare: 'SO SÁNH NGẪU NHIÊN',
    rankTop1: 'Top #1 nhóm này!',
    pointsToBeat: (pts, name) => `Thiếu ${pts}đ vượt ${name}`,
    youSuffix: ' (Bạn)',
    topPercent: (pct) => `Top ${pct}%`,
    historyTitle: 'Lịch sử điểm cao',
    historyEmpty: 'Chưa có ván nào được lưu. Chơi hết ván hoặc bấm Chơi lại để ghi điểm nhé!',
    tutorialDrag: 'Kéo để canh • Thả quả xuống!',
    tutorialMerge: 'Cùng loại sẽ ghép!',
    discoveryNew: (fruit, bonus) => `MỞ KHÓA ${fruit}! +${bonus} Xu`,
    adUnavailable: 'Chưa có quảng cáo lúc này. Thử lại sau nhé!',
    adSkipped: 'Xem hết quảng cáo để nhận thưởng nhé!',
    mockAdTitle: 'Quảng cáo thử nghiệm (Mock)',
    mockAdSub: 'Chế độ test local — giả lập xem hết hoặc đóng sớm.',
    mockAdComplete: 'Nhận thưởng',
    mockAdCloseEarly: 'Đóng sớm',
    fruitNames: [
      'Việt Quất', 'Anh Đào', 'Kiwi', 'Chanh Vàng', 'Mận Tím',
      'Cam Ngọt', 'Đào Tiên', 'Lê Xanh', 'Dứa Vàng', 'Dừa Nâu', 'Siêu Dưa Hấu',
    ],
  },
  zh: {
    score: '分数',
    best: '最高',
    fever: '狂热',
    next: '下一个',
    then: '之后',
    evolution: '进化路线',
    coins: '金币',
    shake: '摇一摇',
    free: '免费',
    watchAd: '广告',
    settings: '设置',
    restart: '重玩',
    topHistory: '排行',
    close: '关闭',
    continuePlay: '继续游戏',
    playerName: '玩家昵称',
    sfx: '音效 (SFX)',
    bgm: '音乐 (BGM)',
    language: '语言',
    quality: '画质设置',
    qualityHigh: '高',
    qualityMed: '中',
    qualityLow: '低',
    showTierNumbers: '显示水果等级数字',
    reduceShake: '减弱屏幕震动',
    leftHanded: '左手模式',
    smartMagnet: '智能磁吸微调',
    aimGuide: '辅助瞄准线',
    ambientEffects: '背景动态特效',
    exitToMenu: '🚪 退出',
    welcomeSub: '输入昵称保存记录，与随机玩家比拼分数！',
    welcomePlaceholder: '留空将自动生成随机昵称...',
    randomName: '随机昵称',
    startPlay: '开始游戏',
    gameOver: '游戏结束',
    highestFruit: '最大水果',
    earnedCoins: '获得金币',
    doubleCoinsAd: '双倍金币 (广告)',
    doubledDone: '金币已翻倍！',
    reviveAd: '复活 (消除40%)',
    playAgain: '再来一局',
    rivalCompare: '随机玩家对比',
    rankTop1: '本组第 1 名！',
    pointsToBeat: (pts, name) => `还差 ${pts} 分超越 ${name}`,
    youSuffix: ' (你)',
    topPercent: (pct) => `前 ${pct}%`,
    historyTitle: '历史最高分',
    historyEmpty: '暂无记录，完成一局游戏后会自动保存！',
    tutorialDrag: '拖动瞄准 • 松手放下！',
    tutorialMerge: '相同水果可合成！',
    discoveryNew: (fruit, bonus) => `解锁 ${fruit}！+${bonus} 金币`,
    adUnavailable: '暂无可用广告，请稍后再试。',
    adSkipped: '完整观看广告才能领取奖励哦！',
    mockAdTitle: '模拟激励广告 (Mock)',
    mockAdSub: '本地测试模式 — 可模拟看完领奖或提前关闭。',
    mockAdComplete: '领取奖励',
    mockAdCloseEarly: '提前关闭',
    fruitNames: [
      '蓝莓', '樱桃', '猕猴桃', '柠檬', '紫李',
      '甜橙', '蜜桃', '青梨', '菠萝', '椰子', '超级西瓜',
    ],
  },
};

export function getStrings(lang: LanguageCode): TranslationStrings {
  return DICT[lang] ?? DICT.en;
}

export function getFruitName(lang: LanguageCode, tier: number): string {
  const names = getStrings(lang).fruitNames;
  const idx = Math.max(0, Math.min(names.length - 1, tier - 1));
  return names[idx] ?? `T${tier}`;
}

