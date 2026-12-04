# QA Checklist — Juicy Drop: Fever Merge (Phase 2)

> Rà soát theo mục 13 của `DROP_MERGE_GAME_PLAN_V2.md` trước khi nộp sàn Web (Yandex Games ➔ GameDistribution ➔ CrazyGames).

## 13.1 Tuân thủ sàn
- [x] Auto Pause + Mute 100% khi ads hiện hoặc `visibilityState === 'hidden'` (`AudioManager.setExternalMute`, `PlatformAdapter.onPause/onResume`)
- [x] Không có link ngoài / nút dẫn ra ngoài (đã kiểm tra tự động trong `scripts/zip-build.mjs`)
- [x] Hỗ trợ **EN + RU + VI + ZH (Tiếng Trung giản thể)**, tự nhận ngôn ngữ từ SDK sàn / trình duyệt (`zh`, `zh-CN`, `zh-Hans`, `zh-TW`, `zh-HK` ➔ `zh`) + đổi tay trong Settings
- [x] `loadingStart/Stop`, `markReady`, `gameplayStart/Stop` gọi đúng thời điểm trong `main.ts` & `GameEngine.ts`
- [x] Rewarded Ads (Shake, Revive, x2 Coins) chỉ trao thưởng khi SDK xác nhận xem xong; tự ẩn/làm mờ nút khi no-fill hoặc offline
- [x] Interstitial chỉ hiện khi bấm Chơi lại sau Game Over và **miễn ván đầu** (`skipInterstitialFirstRun: true`)

## 13.2 Hiệu năng & Thiết bị
- [x] ≥ 55 FPS trên PC & điện thoại thật với Planck.js + Visual Soft-Body + QualityManager tự hạ bậc khi frame > 20ms
- [x] Fixed timestep 60 Hz với accumulator (max 5 sub-steps) + nội suy — màn 120/144 Hz không chạy nhanh hơn
- [x] Tổng tải ban đầu **≤ 2 MB** (thực đo ~540 KB ban đầu gồm JS gzip ~75 KB + Atlas mipmap 100 KB + Nền sáng 80 KB + Font subset 38–58 KB + Audio 0 KB; HD Atlas & nền Sunset/Night tải lazy)
- [x] Object pool cho ParticleSystem (không cấp phát mỗi frame), cache offscreen cho Khung Hũ Gỗ Mật Ong
- [ ] Test cross-browser thực tế trước khi nộp sàn: Chrome, Safari (iOS), Firefox, Edge, Yandex Browser

## 13.3 Chức năng & Biên
- [x] Auto-save/F5 khôi phục đúng ván (vị trí quả, điểm, Fever, lượt Shake/Revive, Best, Xu, Discovery, Tên người chơi)
- [x] Storage bị chặn: rơi về bộ nhớ tạm không crash (đã có unit test `tests/storageService.test.ts`)
- [x] Merge không nhân đôi/mất quả trong chuỗi dài (đã có unit test `tests/mergeResolver.test.ts`)
- [x] Danger Line công bằng (ân hạn 1.2s, chỉ tính quả gần nằm yên, hủy đếm khi rời vạch)
- [x] Responsive PC 16:9 & Mobile 9:16, safe area tai thỏ, không tràn ngang, chặn zoom đúp/kéo-refresh/cuộn

## 13.4 Tiếp cận & Cài đặt
- [x] Mute/volume SFX & BGM lưu lại; Giảm rung; Hiện số cấp (mù màu); Thuận tay trái; Chất lượng Cao/Vừa/Thấp; Đổi 4 ngôn ngữ EN/RU/VI/ZH

## 13.5 Tài nguyên nộp sàn (Phase 3)
- [ ] Icon `512×512`, banner `1920×1080` & `800×470`, video gameplay 15–30 s 60fps, mô tả đa ngôn ngữ EN/RU/VI/ZH

