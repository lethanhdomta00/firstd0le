# Assets & License Registry — Juicy Drop: Fever Merge

> Mọi hình ảnh, âm thanh và font chữ đóng gói trong bản build bắt buộc phải có 1 dòng khai báo quyền sử dụng thương mại tại đây trước khi nộp sàn.

| ID | Đường dẫn file | Loại | Nguồn / Công cụ tạo | Giấy phép thương mại | Ngày thêm | Ghi chú |
| :-: | :--- | :-: | :--- | :--- | :-: | :--- |
| S-01 | `public/assets/sprites/fruits-atlas.webp` | Sprite Atlas | Antigravity AI Image Generator (Google DeepMind) + Pillow 10.2 packing | Commercial OK (AI-generated original asset; kiểm tra lại điều khoản công cụ trước khi xuất bản thương mại) | 2026-12-03 | Full 11 quả 512×512 (Blueberry, Cherry, Kiwi, Lemon, Plum, Orange, Peach, Green Pear, Pineapple, Coconut, Mega Melon) — 243.1 KB |
| S-02 | `public/assets/sprites/fruits-atlas-sm.webp` | Sprite Mipmap | Downscale LANCZOS từ `fruits-atlas.webp` bằng Pillow 10.2 | Commercial OK (derived from S-01) | 2026-12-03 | Pre-scaled 256×256 mipmap cho quả nhỏ & Evolution Ring — 97.3 KB |
| S-03 | `public/assets/sprites/fruits-atlas.json` | Metadata | Tự sinh bởi script đóng gói atlas | Proprietary / Project-owned | 2026-12-03 | Tọa độ lưới 4×3 của 11 quả |
| B-01 | `public/assets/backgrounds/bg_morning.webp` | BG | Antigravity AI Image Generator (Google DeepMind) + Pillow WebP optimize | Commercial OK (AI-generated original asset) | 2026-12-03 | Nền Sáng (cấp 1–7), 1600×900 WebP — 79.5 KB |
| B-02 | `public/assets/backgrounds/bg_sunset.webp` | BG | Color-grade & atmospheric lighting từ B-01 bằng Pillow 10.2 | Commercial OK (derived from B-01) | 2026-12-03 | Nền Hoàng hôn (cấp 8–9, lazy load), 1600×900 WebP — 68.0 KB |
| B-03 | `public/assets/backgrounds/bg_night.webp` | BG | Twilight color-grade + sao & đèn hội từ B-01 bằng Pillow 10.2 | Commercial OK (derived from B-01) | 2026-12-03 | Nền Đêm sao (cấp 10–11 & Fever, lazy load), 1600×900 WebP — 46.1 KB |
| A-01 | `src/audio/AudioManager.ts` (Procedural Web Audio) | Audio (SFX + BGM) | Tự lập trình tổng hợp bằng Web Audio API (Kalimba BGM + Pentatonic SFX) | 100% Original / Commercial OK | 2026-12-03 | 0 KB dung lượng tải, loop mượt, tăng nhịp trong Fever |
| F-01 | `public/assets/fonts/nunito-700-latin.woff2` | Font | Google Fonts (Nunito Bold) | SIL Open Font License 1.1 (Commercial OK) | 2026-12-03 | Tự host EN subset — 38.2 KB |
| F-02 | `public/assets/fonts/nunito-700-vietnamese.woff2` | Font | Google Fonts (Nunito Bold) | SIL Open Font License 1.1 (Commercial OK) | 2026-12-03 | Tự host VI subset — 12.8 KB |
| F-03 | `public/assets/fonts/nunito-700-cyrillic.woff2` | Font | Google Fonts (Nunito Bold) | SIL Open Font License 1.1 (Commercial OK) | 2026-12-03 | Tự host RU subset — 20.3 KB |
| F-04 | System CJK Fallback (`PingFang SC / Microsoft YaHei / Noto Sans CJK SC`) | Font | OS Built-in | OS Built-in / Commercial OK | 2026-12-03 | Dùng cho ZH (0 KB tải thêm) |
