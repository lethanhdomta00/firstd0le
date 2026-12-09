# 🍉 Kế hoạch V3 — Nâng cấp Toàn diện *Juicy Drop: Fever Merge* (Full Launch, Online Firebase & Đa nền tảng)

> **Hiện trạng nền tảng (từ V2):** Đã hoàn thiện Core Gameplay (`Planck.js` 2D Physics, 11 cấp trái cây, Fever Mode, Combo x8, 5 Power-ups, 4 chế độ chơi), HUD Desktop/Mobile, đa ngôn ngữ (`EN/RU/VI/ZH`) và đã đóng gói nộp bản **CrazyGames Basic Launch**.
> **Mục tiêu V3:** (1) Vá triệt để lỗi i18n/test & tối ưu độ mượt vật lý → (2) Nâng cấp **CrazyGames Full Launch** (Ads + Cloud Data) → (3) Tích hợp **Login Online (Google, Facebook, X, Apple) + Firebase Cloud Save + Bảng xếp hạng thật** cho bản Web riêng & Mobile → (4) Mở rộng Meta-game & xuất bản đa sàn / Android.

---

## 0. Nguyên tắc Kiến trúc Phân tách theo Nền tảng (Bắt buộc)

Các cổng web game (đặc biệt là CrazyGames) **cấm tuyệt đối** nút đăng nhập ngoài (`Does not offer external login options` là Hard Requirement). Do đó, mọi tính năng Online/Auth trong V3 phải đi qua cờ năng lực của `IPlatformAdapter`:

| Target Build | Lệnh Build | Nút Login (Google/FB/X/Apple) | Lưu dữ liệu (Cloud Save) | Quảng cáo (Ads) | Bảng xếp hạng |
| :--- | :--- | :---: | :--- | :--- | :--- |
| **`web`** (Cloudflare / ERP Hub) | `npm run build:web` | ✅ **Bật (Firebase Auth)** | **Cloud Firestore** + `localStorage` | Tùy chọn / Không Ads | **Firestore Global Top 100** |
| **`capacitor`** (Android / iOS) | `npx cap sync` | ✅ **Bật (Firebase Auth)** | **Cloud Firestore** + `Preferences` | **AdMob** (Interstitial + Rewarded) | **Firestore Global Top 100** |
| **`crazygames`** | `npm run build:crazygames` | ❌ **Ẩn hoàn toàn** | `CrazyGames.SDK.data` + `localStorage` | **CrazyGames SDK v3** | Local / CrazyGames User |
| **`yandex`** | `npm run build:yandex` | ❌ **Ẩn hoàn toàn** | `ysdk.getPlayer().setData()` | **Yandex SDK (`ysdk.adv`)** | **Yandex Leaderboards** |
| **`gd`** (GameDistribution) | `npm run build:gd` | ❌ **Ẩn hoàn toàn** | `localStorage` | **GD SDK (`gdsdk`)** | Local |

---

## 1. Phase 1 (P0) — Vá lỗi tồn đọng & Làm mượt trải nghiệm lõi

> **Mục tiêu:** Sạch 100% lỗi ngôn ngữ, chạy xanh toàn bộ Unit Test, vật lý và F5 Resume mượt không tì vết.

### 1.1 Làm sạch Đa ngôn ngữ (`i18n.ts` Coverage 100%)
- **Vấn đề hiện tại:** Khi chọn tiếng Anh (`en`), các nút Power-up trong `src/ui/HudOverlay.ts` (`Bom`, `Nâng`, `Băng`, `100 Xu`...), hộp thoại xác nhận xóa dữ liệu, mục Privacy/Terms và một số câu Toast trong `src/game/GameEngine.ts` vẫn đang hardcode tiếng Việt.
- **Chi tiết thực hiện:**
  1. Bổ sung đầy đủ key vào interface `Translations` trong `src/config/i18n.ts` cho các mục: `powerUps` (tên, mô tả ngắn, đơn vị tiền `Coins`/`Xu`/`Монеты`/`金币`), `toast` (thông báo thiếu Xu, nâng cấp thành công, mở rương), `confirmResetData`, `privacyContent`, `termsContent`.
  2. Thay thế toàn bộ chuỗi tiếng Việt cứng trong `HudOverlay.ts` và `GameEngine.ts` bằng hàm đọc từ `i18n`.
  3. Viết script/test kiểm tra tự động đảm bảo khi `lang === 'en'` không tồn tại bất kỳ ký tự có dấu tiếng Việt nào xuất hiện trên DOM/Toast.

### 1.2 Khôi phục & Mở rộng Unit Test (`Vitest`)
- **Vấn đề hiện tại:** Lệnh `npm test` báo `'vitest' is not recognized` do thiếu cài đặt/link binary trong môi trường local.
- **Chi tiết thực hiện:**
  1. Cài đặt lại `node_modules` sạch (`npm ci` hoặc `npm install`), xác nhận `npm run typecheck` (`tsc --noEmit`) và `npm test` (`vitest run`) chạy thành công.
  2. Giữ xanh 4 suite hiện có (`i18n.test.ts`, `mergeResolver.test.ts`, `spawnBag.test.ts`, `storageService.test.ts`).
  3. Bổ sung test cho `PowerUpManager` (trừ Xu, kiểm tra điều kiện dùng Bom/Nâng cấp/Đóng băng) và `DangerLine` (thời gian ân hạn 1.2s, đếm ngược 3s).

### 1.3 Tinh chỉnh Độ mượt Vật lý, Auto-Save & Mobile UX
- **Vật lý (`PhysicsWorld.ts`):** Tinh chỉnh tham số `allowSleep`, `linearDamping`, `angularDamping` và ngưỡng tắt **Smart Magnetic Nudge** khi có > 14 quả đang di chuyển để triệt tiêu hoàn toàn hiện tượng rung nhẹ khi xếp chồng > 30 quả.
- **F5 Auto-Save / Resume:** Lưu định kỳ (debounce 1s sau mỗi lần quả chạm hoặc merge) toàn bộ danh sách quả (`tier`, `x`, `y`, `vx`, `vy`), điểm, combo, phần trăm Fever vào `StorageService` để F5 khôi phục chính xác trạng thái ván đang chơi.
- **Tối ưu Mobile Touch:** Chống kéo-để-refresh (`overscroll-behavior: none`), khóa zoom đúp (`touch-action: manipulation`), căn chỉnh vùng chạm mượt khi kéo ngắm trên màn hình nhỏ.

### ✅ Definition of Done (Phase 1)
- [x] Giao diện EN / RU / VI / ZH sạch 100%, không còn chuỗi lẫn ngôn ngữ.
- [x] `npm run typecheck`, `npm test`, `npm run build` xanh 100%.
- [x] Chơi 30+ quả chồng nhau không rung, không xuyên tường, F5 khôi phục đúng ván.

---

## 2. Phase 2 (P1) — Nâng cấp CrazyGames Full Launch (Kiếm tiền Quảng cáo)

> **Mục tiêu:** Đạt toàn bộ tiêu chuẩn **Full Implementation Checklist** trên CrazyGames Developer Portal để bật chia sẻ doanh thu quảng cáo.

### 2.1 Hoàn thiện SDK v3 (`src/platform/CrazyGamesAdapter.ts`)
1. **Midgame Ads (`requestAd('midgame')`):**
   - Chỉ gọi khi người chơi bấm **Play Again** sau màn hình Game Over (hoặc chuyển mode).
   - Tuân thủ `skipInterstitialFirstRun: true`: không bao giờ hiện quảng cáo giữa ván hoặc ngay khi kết thúc ván đầu tiên.
2. **Rewarded Ads (`requestAd('rewarded')`):**
   - Kết nối đủ 3 điểm thưởng chuẩn V2:
     - **Revive (Hồi sinh):** Xóa 40% quả ở tầng trên cùng (tối đa 2 lần/ván).
     - **x2 Coins:** Nhân đôi số Xu nhận được ở màn hình Game Over.
     - **Free Power-up / Shake:** Nạp lại lượt Shake hoặc đổi quả miễn phí khi hết Xu.
   - Bổ sung kiểm tra `isRewardedAvailable()` và disable nút xem Ad kèm thông báo rõ nếu bị AdBlock hoặc mất mạng.
3. **Audio & Input Lock tuyệt đối khi chạy Ad:**
   - Khi callback `adStarted` kích hoạt: ép `AudioManager.muteAll()` + đóng băng vòng lặp vật lý + chặn mọi sự kiện chuột/phím.
   - Khi `adFinished` hoặc `adError`: khôi phục trạng thái âm thanh trước đó và mở khóa game.
4. **Cloud Data (`sdk.data`):** Đồng bộ JSON tiến độ người chơi qua `CrazyGames.SDK.data.getItem / setItem` kết hợp fallback `localStorage`.

### ✅ Definition of Done (Phase 2)
- [x] Hoàn thiện `CrazyGamesAdapter.ts` (`adStarted` pause/mute, `midgame`/`rewarded`, `sdk.data` sync), `syncCloudMeta()` trong `GameEngine.ts`, chạy xanh `vitest` (15/15) & xuất `releases/juicy-drop-crazygames.zip` (715.3 KB).
- [ ] *(Mày tự thực hiện trên Portal)* Vượt qua toàn bộ bài test trên CrazyGames QA Tool ở chế độ **Full** (không có cảnh báo đỏ ở Log/Warnings).
- [ ] *(Mày tự thực hiện trên Portal)* Nộp bản cập nhật lên Developer Portal qua nút **Submit new version** và chuyển sang tab **Full**.

---

## 3. Phase 3 (P1.5) — Hệ thống Login Online (Google, FB, X, Apple) & Firebase Cloud Save

> **Mục tiêu:** Cho phép người chơi đăng nhập tài khoản thật trên Web riêng & Mobile, đồng bộ tiến độ đa thiết bị và đua top bảng xếp hạng thật.

### 3.1 Cấu hình Firebase Project & Auth Providers
1. Tạo project trên **Firebase Console**, kích hoạt **Authentication** với 5 phương thức:
   - **Google** (`GoogleAuthProvider`)
   - **Facebook** (`FacebookAuthProvider` — cấu hình App ID & OAuth Redirect URI)
   - **X / Twitter** (`TwitterAuthProvider` — cấu hình API Key & Callback URL)
   - **Apple** (`OAuthProvider('apple.com')` — yêu cầu Apple Developer Services ID cho Web & Bundle ID cho iOS)
   - **Anonymous (Guest)** (`signInAnonymously`) để người chơi vào thẳng game không cần đăng nhập ngay.
2. **Luồng Link Account (Chống mất dữ liệu Guest):**
   - Khi người dùng đang chơi ở trạng thái Guest bấm đăng nhập Google/FB/X/Apple, ưu tiên gọi `linkWithPopup` (hoặc `linkWithRedirect` trên Mobile) để giữ nguyên `uid` và toàn bộ Xu/kỷ lục hiện có. Nếu tài khoản mạng xã hội đó đã từng tồn tại từ trước (`auth/credential-already-in-use`), chuyển sang đăng nhập tài khoản cũ và kích hoạt quy trình gộp dữ liệu (Sync Merge).

### 3.2 Thiết kế Module & Giao diện (`src/auth/AuthService.ts` + `HudOverlay.ts`)
- Chỉ khởi tạo và hiển thị nút **Account / Sign In** khi `platformAdapter.supportsExternalLogin === true` (`web` và `capacitor`).
- Giao diện Modal Đăng nhập gọn nhẹ: hiển thị Avatar, Tên hiển thị, 4 nút OAuth (Google, Facebook, X, Apple), trạng thái đồng bộ Cloud (`Synced just now` / `Offline`), và nút **Sign Out**.

### 3.3 Đồng bộ Dữ liệu Cloud Firestore (`src/core/CloudSyncService.ts`)
- **Cấu trúc Document `users/{uid}`:**
  ```json
  {
    "displayName": "PlayerName",
    "photoURL": "https://...",
    "provider": "google.com",
    "bestScore": 24500,
    "coins": 1250,
    "megaMelonCount": 3,
    "unlockedTiers": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    "unlockedSkins": ["fruits", "space"],
    "activeSkin": "fruits",
    "dailyStreak": 5,
    "lastDailyDate": "2026-12-08",
    "updatedAt": "serverTimestamp"
  }
  ```
- **Chiến lược giải quyết xung đột (Conflict Resolution) khi đăng nhập máy mới:**
  - `bestScore`: lấy `Math.max(local.bestScore, cloud.bestScore)`.
  - `unlockedTiers` & `unlockedSkins`: hợp nhất tập hợp (`Set` union) hai bên.
  - `coins`: lấy giá trị mới hơn theo `updatedAt` (hoặc cộng chênh lệch nếu chơi offline).
- **Thời điểm ghi Firestore (tối ưu Read/Write Quota miễn phí):** Chỉ đẩy lên Cloud khi `Game Over`, đạt `Mega Melon`, mua item trong `MetaShop`, hoặc nhận thưởng `Daily`. Không ghi liên tục từng giây trong lúc chơi.

### 3.4 Bảng xếp hạng Online thật (Global Leaderboard) & Bảo mật
- **Collection `leaderboards/{mode}/entries/{uid}`** (hỗ trợ `classic`, `blitz`, `daily_YYYYMMDD`):
  - Lưu `{ uid, displayName, photoURL, score, megaMelonCount, updatedAt }`.
  - Query Top 50 theo `orderBy('score', 'desc').limit(50)` + hiển thị thứ hạng cá nhân.
- **Firestore Security Rules (Bắt buộc):**
  - User chỉ được đọc/ghi document `users/{uid}` khi `request.auth != null && request.auth.uid == uid`.
  - Chặn sửa điểm vô lý ở Rules (`score >= 0 && score <= 500000`, `score >= resource.data.score` với kỷ lục) và giới hạn rate-limit / validation kiểu dữ liệu.

### ✅ Definition of Done (Phase 3)
- [x] Đăng nhập thành công qua Google / Anonymous Guest trên bản `build:web` (Firebase `juicy-drop-merge-ebc92`, Firestore `asia-southeast1` + `firestore.rules` đã verify online).
- [x] Chơi xong 1 ván đồng bộ lên Firestore `users/{uid}` (hiển thị `☁️ Đã đồng bộ vừa xong` + dữ liệu khớp trên Firebase Console) và sẵn sàng ghi `leaderboards/{mode}/entries/{uid}` cho Global Leaderboard.
- [x] Khi chạy `npm run build:crazygames`, toàn bộ nút đăng nhập ngoài ẩn 100% và bundle không lỗi nếu thiếu cấu hình Firebase.

---

## 4. Phase 4 (P2) — Chiều sâu Meta-game, Retention & Audio Juice

> **Mục tiêu:** Tăng thời gian chơi trung bình (Session Length) và tỉ lệ quay lại ngày hôm sau (D1/D7 Retention).

1. **Mở rộng Skin Shop (`src/game/MetaShop.ts` & `src/render/`):**
   - Thêm ít nhất **2 bộ Skin mới** mở khóa bằng Xu hoặc chuỗi Daily Streak:
     - *Cosmic Planets* (Tiểu hành tinh → Trái Đất → Sao Thổ → Mặt Trời).
     - *Sweet Boba & Candy* (Trân châu → Macaron → Donut → Bánh kem khổng lồ).
   - Thêm **2–3 khung hộp (Frame)** và hiệu ứng nền chuyển động nhẹ theo cấp quả lớn nhất trên bàn.
2. **Hoàn thiện Discovery Book & Missions:**
   - Bảng sưu tập 11 cấp độ: sáng icon khi đã từng ghép tới, hiển thị tổng số lần ghép và thưởng Xu mốc lần đầu (cấp 6 → 11).
   - Hệ thống **3 Nhiệm vụ ngày** (ví dụ: *Ghép 5 quả Cam*, *Đạt Fever 2 lần*, *Chơi 1 ván Blitz*) + thưởng Xu + **Daily Streak**.
3. **Âm thanh & Tiếp cận (Accessibility):**
   - Thêm **Nhạc nền (BGM)** nhẹ nhàng dạng loop mượt (OGG/WebM dung lượng thấp), tự động tăng tempo/pitch nhẹ khi vào **Fever Mode**.
   - Tùy chọn trong Settings: bật **Số cấp (1–11)** đè góc quả hỗ trợ người mù màu, nút **Giảm rung màn hình**, và **Chế độ thuận tay trái/phải** cho bảng Power-up trên Mobile.

---

## 5. Phase 5 (P3) — Mở rộng Đa sàn Web & Đóng gói Mobile (Android / iOS)

1. **Phát hành lên Yandex Games & GameDistribution:**
   - Hoàn thiện `YandexAdapter.ts` (gọi `ysdk.features.LoadingAPI.ready()`, `ysdk.adv.showFullscreenAdv`, `showRewardedVideo`, và `ysdk.getLeaderboards()`), test trên Yandex Draft, build bằng `npm run build:yandex` và nộp.
   - Kiểm tra `GameDistributionAdapter.ts`, build bằng `npm run build:gd` và nộp.
2. **Triển khai Web Demo & Bọc Mobile (`Capacitor + AdMob`):**
   - Deploy bản `build:web` (kèm Firebase Auth + Global Leaderboard) lên **Cloudflare Pages** hoặc tích hợp sâu vào hệ thống hiện tại.
   - Cài đặt **Capacitor** (`@capacitor/core`, `@capacitor/android`, `@capacitor/haptics`, `@capacitor-community/admob`), gắn rung Haptics nhẹ khi merge cấp cao / nổ Mega Melon, cấu hình **AdMob** (Test IDs trước khi ra Production IDs) và rà soát chính sách **Google Play Families** trước khi xuất `.aab` lên CH Play.

---

## 6. Lộ trình Triển khai Đề xuất (Từng bước thực hiện)

| Thứ tự | Công việc | Thời gian dự kiến | Đầu ra kiểm chứng |
| :---: | :--- | :---: | :--- |
| **Bước 1** | Phase 1 (P0): Sửa sạch `i18n` + fix `vitest` + tinh chỉnh vật lý & F5 Resume | 1–2 buổi | `npm test` & `build` xanh, bản EN sạch 100% |
| **Bước 2** | Phase 2 (P1): Hoàn thiện `CrazyGamesAdapter` bản Full + QA Test | 1 buổi | Nộp bản Full trên CrazyGames Portal |
| **Bước 3** | Phase 3 (P1.5): Cài Firebase Auth (Google/FB/X/Apple) + Firestore Sync + Global Leaderboard | 2–3 buổi | Login & đồng bộ đa thiết bị trên `build:web` |
| **Bước 4** | Phase 4 (P2): Thêm 2 Skin mới + BGM + Missions + Accessibility | 2–3 buổi | Shop hoạt động, giữ chân người chơi |
| **Bước 5** | Phase 5 (P3): Nộp Yandex/GD + Bọc Capacitor Android (AdMob) | 2–3 buổi | Xuất bản đa kênh Web + Mobile |
