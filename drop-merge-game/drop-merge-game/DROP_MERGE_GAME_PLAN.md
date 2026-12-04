# 🍉 Kế hoạch Xây dựng Game Drop & Merge Physics (Suika-Style)

> **Mục tiêu:** Xây dựng 1 tựa game 2D Physics **Drop & Merge (thả bóng/trái cây hợp nhất)** siêu nhẹ, mượt 60fps, chơi được trên cả PC & Mobile.
> **Chiến lược kiếm tiền 0 đồng trước:** Nộp bản Web HTML5 lên các sàn **Yandex Games ➔ GameDistribution ➔ CrazyGames** (chi phí setup **0đ**, có sẵn traffic và doanh thu quảng cáo ngay khi duyệt), sau đó tái sử dụng **100% source code** bọc **Capacitor + Google AdMob** đẩy lên **Google Play Store** để nhân đôi doanh thu.

---

## 1. Concept & Vòng lặp Gameplay (Core Loop)

- **Lối chơi cốt lõi**:
  - Người chơi di chuyển chuột/ngón tay để canh vị trí và thả vật thể tròn từ trên xuống một chiếc hộp vật lý 2D.
  - Khi **2 vật thể cùng cấp** chạm nhau ➔ chúng hợp nhất (Merge) thành **1 vật thể cấp cao hơn**, cộng điểm, tạo hiệu ứng nổ hạt + lực đẩy nhẹ xung quanh.
  - Chuỗi hợp nhất liên tiếp trong thời gian ngắn tạo **Combo Multiplier (`x2`, `x3`, `x4`...)** đẩy điểm tăng vọt.
  - Thua cuộc (Game Over) khi có vật thể nằm vượt **vạch đỏ (Danger Line)** liên tục quá **3 giây** (tránh thua oan lúc vừa thả bóng nảy lên).
- **Cơ chế Đột phá (Khác biệt hoàn toàn với clone thường)**:
  - **🔥 Fever Mode (Chế độ Siêu Bùng Nổ)**: Mỗi lần hợp nhất tích thanh Fever ở mép hộp. Đầy 100% ➔ kích hoạt **10 giây FEVER** (điểm `x2`, nhạc tăng nhịp, nền sáng bừng rực rỡ, hiệu ứng tia lửa vàng cực kích thích).
  - **🌈 Rainbow Wild Orb (Quả Cầu Vồng hiếm)**: Thưởng khi đạt **Combo x4+** hoặc xem Rewarded Ad — chạm vào **bất kỳ quả nào** sẽ tự biến thành cùng cấp và lập tức hợp nhất, giải cứu những pha bị kẹt cực đã tay!
  - **🧲 Smart Magnetic Nudge (Vật lý chống ức chế)**: Thêm lực hút từ tính siêu nhẹ khi 2 quả cùng cấp nằm kề sát nhau chỉ cách vài pixel ➔ tránh cảnh kẹt 1mm khó chịu ở bản Suika gốc, cảm giác chơi mượt và "sướng" hơn hẳn.
- **3 Chế độ chơi (Tăng thời gian chơi & giữ người chơi quay lại mỗi ngày)**:
  1. **Classic Mode (Vô tận)**: Thư giãn, phá kỷ lục cá nhân & leo bảng xếp hạng.
  2. **Daily Challenge (Thử thách mỗi ngày)**: Mỗi ngày tự sinh 1 màn theo seed cố định (VD: *"Ghép 2 Dưa lưới trong 40 lượt thả"* hoặc hộp có chướng ngại vật mini). Hoàn thành nhận Xu + chuỗi **Daily Streak** kéo người chơi quay lại mỗi ngày (D1/D7 Retention).
  3. **Blitz 2 Phút (Đua điểm tốc độ)**: Chế độ cao trào ngắn, cực hợp quay clip kịch tính đăng TikTok/YouTube Shorts kéo traffic 0đ!
- **Chủ đề (Theme) chuẩn quốc tế, không bản quyền**:
  - Mặc định: **Kawaii Fruits (Trái cây mặt biểu cảm dễ thương)** — dễ nhận diện toàn cầu, cực hợp thị hiếu cả PC lẫn Mobile.
  - Skin mở khóa (bằng Xu trong game hoặc Rewarded Ad): **Cosmic Planets (Hành tinh)**, **Cute Cats (Mèo tròn)**, **Sweet Bakery (Bánh ngọt)**, **Crystal Gems (Đá quý)**.

### Bảng 11 Cấp độ Tiến hóa (Evolution Tiers)

| Cấp | Tên (Fruit Theme) | Bán kính chuẩn (px) | Điểm Merge | Xuất hiện khi thả? |
| :-: | :--- | :-: | :-: | :-: |
| **1** | Cherry 🍒 | 18 | +2 | Có (tỷ lệ cao) |
| **2** | Strawberry 🍓 | 24 | +4 | Có |
| **3** | Grape 🍇 | 32 | +8 | Có |
| **4** | Dekopon / Orange 🍊 | 40 | +16 | Có |
| **5** | Persimmon / Apple 🍎 | 50 | +32 | Có (tỷ lệ thấp) |
| **6** | Pear 🍐 | 62 | +64 | Chỉ khi Merge |
| **7** | Peach 🍑 | 75 | +128 | Chỉ khi Merge |
| **8** | Pineapple 🍍 | 88 | +256 | Chỉ khi Merge |
| **9** | Melon 🍈 | 104 | +512 | Chỉ khi Merge |
| **10** | Coconut / Half-Melon 🥥 | 122 | +1024 | Chỉ khi Merge |
| **11** | **Giant Watermelon 🍉** | 142 | **+2048** | Đích tối thượng (2 quả cấp 11 nổ siêu điểm!) |

*(Tỷ lệ kích thước sẽ scale linh hoạt theo kích thước khung hộp chuẩn `420x620` logical units để đồng nhất vật lý 100% giữa màn hình PC và Mobile).*

---

## 2. Kiến trúc Kỹ thuật (Tech Stack Siêu nhẹ — Load dưới 1s)

> **Tại sao không dùng Unity WebGL?** Unity WebGL build ra nặng 20–50MB, load chậm trên điện thoại và dễ rớt 40–50% người chơi ngay màn hình loading. Dùng **TypeScript + HTML5 Canvas + Matter.js** tổng dung lượng game chỉ **< 500 KB**, mở phát chơi ngay trong 1–2 giây — cực ăn điểm duyệt trên CrazyGames & Yandex!

| Thành phần | Công nghệ lựa chọn | Lý do |
| :--- | :--- | :--- |
| **Ngôn ngữ & Build** | **TypeScript + Vite** | Build siêu nhanh, tách target build `.zip` riêng cho từng sàn chỉ bằng 1 lệnh. |
| **Physics Engine** | **`Matter.js`** | Vật lý va chạm tròn 2D cực mượt, hỗ trợ restitution (độ nảy), friction (ma sát), sleeping bodies nhẹ CPU. |
| **Render Graphics** | **HTML5 Canvas 2D (HDPI) + WebP Sprite Atlas** | Kết hợp **Sprite 2.5D minh họa chất lượng cao** (mọng nước, bóng bẩy, không bị thô kiểu vẽ hình tròn code) + hiệu ứng động realtime 60fps trên Canvas. |
| **UI / HUD / Modal** | **HTML/CSS nhẹ (hoặc Vue 3 mini)** | Màn hình gọn, tối giản, dễ làm responsive PC 16:9 & Mobile 9:16. |
| **Âm thanh (SFX/BGM)** | **Web Audio API** (Synthesizer + MP3 siêu nhẹ) | Tiếng "pop" tăng cao độ (pitch) theo chuỗi combo nghe cực đã tai, kiểm soát tắt/bật âm thanh tuyệt đối khi chạy quảng cáo. |
| **Đóng gói Android (Sau này)** | **Capacitor + `@capacitor-community/admob`** | Tái sử dụng 100% code web, thêm Google UMP Consent & xuất file `.aab` lên CH Play. |

---

## 3. Tiêu chuẩn Hình ảnh & Art Direction (Ưu tiên số 1 — Chuẩn Studio Casual)

> **Nguyên tắc sống còn:** Lối chơi cực kỳ đơn giản, vào chơi ngay trong 2 giây — nhưng **hình ảnh, hình nền, khung viền và UI phải đẹp chuẩn Studio Casual (mọng nước, có chiều sâu, đồng bộ chất liệu, nhìn là muốn bấm chơi)**. Tuyệt đối **KHÔNG** vẽ hình tròn phẳng, nền trơn 1 màu hay khung viền 3 đường kẻ thô kiểu "dev tự vẽ".

### A. Bộ Sprite 11 Cấp độ (Studio-Grade 2.5D Illustrated Assets)
- **Chất lượng & Đồng bộ tuyệt đối**:
  - Toàn bộ 11 quả được tạo theo **Style-Lock Art Direction duy nhất** (*Glossy 2.5D Painted / Juicy Kawaii*), thống nhất hướng sáng (ánh sáng chính từ góc trên-trái), độ dày viền mềm, vân vỏ, cuống lá, và điểm nhấn bóng (specular highlight).
  - Xử lý tách nền cực sạch (không dính viền răng cưa/viền trắng), thêm **Contact Shadow** (bóng tiếp xúc mềm) giữa các quả khi tựa vào nhau để tạo cảm giác có trọng lượng thật.
  - Đóng gói thành **WebP Texture Atlas** độ phân giải cao (hỗ trợ màn hình Retina/4K) nhưng dung lượng nhẹ (`< 350 KB`), load dưới 1 giây.
- **Biểu cảm tương tác sống động (Canvas Layer đè trên Sprite)**:
  - **Interactive Eyes**: Quả đang cầm phía trên **liếc mắt nhìn theo hướng di chuyển** của chuột/ngón tay; các quả trong hộp tự chớp mắt ngẫu nhiên, mắt sao lấp lánh khi combo, mặt đổ mồ hôi/hoảng hốt khi sát vạch đỏ.

### B. Hình nền có Chiều sâu (Multi-Layer Illustrated & Dynamic Background)
- **Không dùng nền trơn đơn điệu**: Dùng **hình nền minh họa 2.5D chất lượng cao** (nén WebP) kết hợp các lớp chuyển động nhẹ phía sau (mây trôi chậm, hạt nắng bokeh lơ lửng, ánh sao nhấp nháy tùy theme).
- **Chuyển cảnh mượt (Cross-fade) theo tiến độ ván chơi**:
  1. **Sáng sớm trong lành (Cấp 1–7)**: Tông vườn quả nắng nhẹ / Cozy Juice Bar ấm áp.
  2. **Hoàng hôn rực rỡ (Cấp 8–9)**: Ánh cam vàng dịu mắt tạo cảm giác cao trào.
  3. **Đêm sao lễ hội (Cấp 10–11 & Fever Mode)**: Bầu trời sao lung linh + ánh sáng rực rỡ.
- **Tối ưu thị giác (Contrast Guard)**: Phủ lớp vignette & làm dịu nhẹ vùng xung quanh hộp để hình nền vừa đẹp lung linh vừa giúp **11 màu trái cây bật lên sắc nét**, không bao giờ bị rối mắt.

### C. Khung viền Hộp chứa & Hệ thống UI đồng bộ (Premium Frames & Tactile UI)
- **Khung hộp chứa 3 lớp 2.5D (Layered Container)**:
  - **Lớp sau**: Mặt lưng hộp mờ nhẹ có chiều sâu và bóng đổ (ambient shadow) tách khỏi hình nền.
  - **Lớp khung viền**: Chất liệu gỗ mật ong / pha lê bo tròn 2.5D có vân texture, viền sáng cạnh trên (bevel highlight) và chân đế vững chắc — tuyệt đối không phải đường kẻ `strokeRect` thô.
  - **Lớp kính mặt trước**: Vệt phản quang chéo tinh tế (glass sheen) phủ nhẹ lên trên giúp cảm giác như đang thả trái cây vào chiếc hũ pha lê/gỗ thật.
  - **Container Skins (Mở khóa trong Shop)**: *Hũ Gỗ Mật Ong (Mặc định)*, *Hũ Pha Lê Kem*, *Khung Đá Cẩm Thạch Vàng*, *Khung Phi Thuyền Neon*.
- **Khung UI, Bảng điểm & Pop-up đồng bộ**:
  - Bảng điểm, ô `NEXT`, vòng tiến hóa, thanh `FEVER` và các nút Power-up đều thiết kế khung bo tròn 2.5D ăn khớp chất liệu với hộp chơi; nút bấm có độ dày nổi (nhấn lún mượt, có viền sáng nhẹ).
  - Font chữ bo tròn thân thiện (`Fredoka` / `Nunito`), số điểm có viền mềm rõ nét dễ đọc.
  - Pop-up (*NEW DISCOVERY!*, *GAME OVER*, *SKIN SHOP*) dùng nền kính mờ (glassmorphism) + tia sáng xoay (sunburst rays) phía sau phần thưởng + hiệu ứng bật nảy đàn hồi (spring pop-in).

### D. "Game Juice", VFX & Âm thanh Ngũ cung
1. **Instant Play**: Vào game thấy ngay khung hộp đẹp sẵn sàng thả — **0 màn hình đăng nhập, 0 hướng dẫn dài dòng**.
2. **Aiming Guide**: Đường ngắm nét đứt mảnh phát sáng dịu + bóng preview quả sắp thả + vòng tiến hóa trực quan.
3. **Squash & Stretch**: Quả mới hợp nhất hoặc rơi chạm đáy sẽ nảy đàn hồi (`scale 0.7 -> 1.15 -> 1.0`) cực mượt.
4. **Juice Splash & Shockwave**: Khi 2 quả ghép nhau ➔ bắn giọt nước trái cây đúng màu + vòng sóng ánh sáng + chữ điểm bay (`+64`, `COMBO x3!`) + rung màn hình nhẹ khi ghép cấp 7+.
5. **Aura cho quả cấp cao**: Quả cấp 8–11 có ánh sáng lấp lánh dịu quanh viền tạo cảm giác giá trị, kích thích người chơi cố ghép tới Dưa hấu cấp 11 (nổ pháo giấy chúc mừng).
6. **Fair Danger Timer**: Vạch đỏ phát sáng dạng sóng mượt kèm đồng hồ đếm `3... 2... 1` chỉ tính với quả **đã rơi ổn định vượt vạch**, tránh thua oan.
7. **Adaptive Pentatonic Audio**: Chuỗi Merge liên tiếp phát tiếng "pop" theo **thang âm ngũ cung tăng dần** (Đô ➔ Rê ➔ Mi ➔ Sol ➔ La ➔ Đô cao) ➔ combo x5 nghe như một giai điệu cực gây nghiện!

### E. Hình ảnh Marketing (Cover / Thumbnail kéo Click trên Sàn)
- Trên CrazyGames & Yandex, **50% lượt chơi đến từ ảnh Thumbnail**: thiết kế bộ ảnh bìa 2.5D rực rỡ (`1920x1080`, `800x470`, Icon `512x512`), độ tương phản cao, hiển thị rõ quả Dưa hấu kawaii + tia sáng ghép nối để người lướt nhìn 1 giây là hiểu ngay lối chơi và muốn bấm vào.

---

## 4. Meta-Progression & Chiến lược Kiếm tiền (Tối ưu Retention + ARPU)

### A. Vòng lặp Giữ chân Người chơi (Meta-Progression)
Để người chơi không chỉ chơi 1 ván rồi thoát mà quay lại hàng ngày:
- **📖 Discovery Book (Sổ Sưu tầm)**: Lần đầu tiên ghép được quả cấp 6 ➔ 11 sẽ bật pop-up *"NEW DISCOVERY!"* rực rỡ kèm thưởng **Juicy Coins (Xu vàng)**.
- **🎯 Missions & Achievements (Nhiệm vụ ngắn)**: Các mục tiêu nhỏ dễ đạt (*"Đạt Combo x3"*, *"Ghép 5 quả Đào"*, *"Chơi Daily Challenge"*) thưởng Xu liên tục để kích thích dopamine.
- **🏅 Bảng Xếp Hạng & Rank Tier**: Kết nối **Yandex Leaderboard** (hoặc hệ thống Rank Đồng ➔ Bạc ➔ Vàng ➔ Bạch Kim ➔ Kim Cương) để tạo động lực phá kỷ lục.
- **🎁 Daily Streak**: Đăng nhập chuỗi 7 ngày nhận lượt Power-up miễn phí & Skin đặc biệt ngày thứ 7.

### B. Hệ thống Kinh tế Mềm (Juicy Coins) & Rewarded Ads (Nguồn thu chính 💰)
Người chơi kiếm **Juicy Coins** khi chơi (merge cấp cao, hoàn thành Mission/Daily Challenge) để mua Skin/Khung hộp/Power-up — kết hợp **Rewarded Ads** cực kỳ tự nhiên (không ép buộc):
1. **💥 Bomb (Xóa 1 quả)**: Chọn bất kỳ quả nhỏ nào đang kẹt phía trên để phá bỏ (mở khóa lối ghép).
2. **🫨 Shake (Lắc hộp)**: Rung lắc toàn bộ hộp để các quả tự trượt khớp lại với nhau (tặng 1 lượt free mỗi ván, các lượt sau dùng Xu hoặc xem Rewarded Ad).
3. **⬆️ Magic Upgrade / 🌈 Rainbow Orb**: Nâng trực tiếp 1 quả lên +1 cấp hoặc gọi ngay 1 Quả Cầu Vồng giải nguy.
4. **❤️ Revive (Hồi sinh khi Game Over)**: Xóa sạch **40% các quả nằm ở tầng trên cùng** và giữ nguyên kỷ lục đang có *(tối đa 1–2 lần/ván — điểm có tỷ lệ bấm xem ads cao nhất game!)*.
5. **✨ x2 Coins Reward**: Sau khi kết thúc ván hoặc xong Mission ➔ nút nổi bật *"Xem Video nhận x2 Xu"* (tỷ lệ chuyển đổi rất cao).
6. **🎈 Mystery Floating Gift**: Thỉnh thoảng có bong bóng quà bay ngang góc trên màn hình (không cản trở chơi) ➔ bấm vào xem Rewarded Ad để nhận ngay Rainbow Orb hoặc túi Xu.

### C. Midgame / Interstitial Ads & Banner Ads
- **Midgame / Interstitial**: Chỉ hiện khi bấm **Chơi lại (Restart)** sau Game Over, bắt buộc qua **Cooldown >= 90–120 giây** và miễn quảng cáo ở ván đầu tiên để giữ chân người chơi mới.
- **Banner Ads**: Chỉ đặt ở cột phụ PC hoặc vùng an toàn đáy màn hình Android, cách xa vùng chạm chơi game.
- **Mở rộng IAP (khi lên Google Play Android)**: Bổ sung 2 gói siêu gọn là **Remove Interstitial/Banner Ads (\$2.99)** và **VIP Skin Bundle (\$1.99)** để thu thêm từ nhóm người chơi chịu chi.

### D. Analytics nhẹ tối ưu Doanh thu
- Gắn log sự kiện nhẹ (`game_start`, `highest_tier_reached`, `game_over_score`, `rewarded_ad_clicked_type`, `daily_challenge_complete`) qua SDK nền tảng / Firebase (khi lên Mobile) để biết chính xác nút Rewarded nào kiếm tiền tốt nhất và tinh chỉnh độ khó liên tục.

---

## 5. Kiến trúc Đa Nền tảng (`PlatformAdapter`)

Thiết kế 1 interface chung giúp **code 1 lần — build ra gói chuẩn cho mọi sàn & CH Play**:

```mermaid
flowchart TD
    CORE["Game Core (Physics + Render + Audio + UI)"] --> ADAPTER["PlatformAdapter Interface"]
    ADAPTER --> P1["MockAdapter (Local / Cloudflare Web Demo)"]
    ADAPTER --> P2["YandexAdapter (Yandex Games SDK)"]
    ADAPTER --> P3["GameDistributionAdapter (GD SDK)"]
    ADAPTER --> P4["CrazyGamesAdapter (CrazyGames SDK v3)"]
    ADAPTER --> P5["AdMobCapacitorAdapter (Android Google Play)"]
```

### Interface chuẩn `IPlatformAdapter`
- `init(): Promise<void>` — Khởi tạo SDK của sàn.
- `gameplayStart(): void` / `gameplayStop(): void` — Báo trạng thái chơi (bắt buộc trên CrazyGames & Yandex).
- `showMidgameAd(): Promise<void>` — Tự động **Pause game + Mute âm thanh** trước khi hiện, và khôi phục sau khi đóng.
- `showRewardedAd(): Promise<boolean>` — Trả về `true` chỉ khi người chơi xem xong toàn bộ video.
- `saveData(key, data)` / `loadData(key)` — Lưu điểm cao & skin (Cloud Save trên Yandex/CrazyGames, `localStorage` ở local).
- `getLanguage(): 'en' | 'ru' | 'vi'` — Tự nhận diện ngôn ngữ từ SDK sàn.

### Lệnh Build tự động theo từng sàn
- `npm run build:web` ➔ Bản Web tĩnh (deploy miễn phí lên Cloudflare Pages để kéo traffic từ TikTok/Shorts).
- `npm run build:yandex` ➔ Xuất file `dist-yandex.zip` kèm SDK Yandex, tối ưu đường dẫn tương đối (`base: './'`).
- `npm run build:crazygames` ➔ Xuất file `dist-crazygames.zip` kèm CrazyGames SDK v3.
- `npm run build:gd` ➔ Xuất file `dist-gd.zip` kèm GameDistribution SDK.
- `npm run build:android` ➔ Đồng bộ Capacitor build Android `.aab` gắn Google AdMob.

---

## 6. Cấu trúc Thư mục Dự án (Dự kiến)

Đặt tách biệt tại `/home/domixi/Downloads/Project/SOURCE/drop-merge-game`:

```text
drop-merge-game/
├── public/
│   └── assets/
│       ├── sprites/                 # Texture Atlas WebP (11 quả 2.5D sắc nét + skin + icons)
│       ├── audio/                   # SFX nén nhẹ + BGM chill
│       └── marketing/               # Cover 1920x1080, 800x470, Icon 512x512 nộp sàn
├── src/
│   ├── main.ts                      # Entry point & khởi tạo PlatformAdapter
│   ├── config/
│   │   ├── tiers.ts                 # Cấu hình 11 cấp độ (radius, score, sprite rect, colors)
│   │   ├── themes.ts                # Bộ skin: Fruit / Cosmic / Cat
│   │   └── i18n.ts                  # Đa ngôn ngữ: EN (mặc định), RU, VI
│   ├── game/
│   │   ├── GameEngine.ts            # Vòng lặp game (fixed timestep), quản lý Mode & State
│   │   ├── PhysicsWorld.ts          # Wrapper Matter.js (walls, collision, shake, micro-magnet)
│   │   ├── AssetLoader.ts           # Preload Texture Atlas WebP + font siêu nhanh (< 0.8s)
│   │   ├── Renderer.ts              # Canvas 2D HDPI: Sprite 2.5D, Dynamic BG, mắt liếc theo tay
│   │   ├── ParticleSystem.ts        # Juice splash, shockwave ring, Fever aura, confetti
│   │   ├── AudioManager.ts          # Web Audio ngũ cung (Pentatonic combo) + auto mute
│   │   ├── FeverManager.ts          # Thanh tích Fever Mode (x2 điểm, hiệu ứng bùng nổ)
│   │   ├── PowerUpManager.ts        # Logic Bomb, Shake, Upgrade, Rainbow Orb, Revive
│   │   ├── DailyChallengeManager.ts # Sinh seed thử thách hàng ngày + kiểm tra điều kiện thắng
│   │   └── ProgressionManager.ts    # Juicy Coins, Discovery Book, Missions, Daily Streak, Rank
│   ├── platform/
│   │   ├── types.ts                 # Interface IPlatformAdapter
│   │   ├── index.ts                 # Factory chọn adapter theo biến VITE_PLATFORM
│   │   ├── MockAdapter.ts
│   │   ├── YandexAdapter.ts
│   │   ├── CrazyGamesAdapter.ts
│   │   ├── GameDistributionAdapter.ts
│   │   └── AdMobCapacitorAdapter.ts
│   ├── ui/
│   │   ├── HudOverlay.ts            # Điểm số, High Score, Next item, nút Power-up & Mute
│   │   └── Modals.ts                # Game Over (Revive/Restart), Skin Shop, Settings
│   └── styles/
│       └── main.css                 # Responsive 16:9 PC & 9:16 Mobile, touch-action: none
├── scripts/
│   └── zip-build.mjs                # Script nén tự động thư mục dist thành .zip nộp sàn
├── index.html
├── vite.config.ts
└── package.json
```

---

## 7. Checklist Tuân thủ Bắt buộc để Đậu Duyệt Sàn (QA Compliance)

- [ ] **Auto Mute & Pause**: Game tự tạm dừng và tắt 100% âm thanh khi quảng cáo hiển thị hoặc khi người chơi chuyển tab trình duyệt (`document.visibilityState === 'hidden'`).
- [ ] **Không có External Links**: Tuyệt đối không gắn link mạng xã hội, link tải CH Play, hay nút dẫn ra ngoài trang trong các bản build nộp cho Yandex / CrazyGames / GameDistribution.
- [ ] **Responsive tuyệt đối**:
  - PC (`16:9` / `1280x720`): Khung hộp ở giữa, hai bên là bảng điểm, vòng tiến hóa, và các nút Power-up.
  - Mobile (`9:16` / portrait): Toàn màn hình vừa khít, không bị thanh cuộn, chặn kéo-để-refresh (`overscroll-behavior: none`, `touch-action: none`).
- [ ] **Đa ngôn ngữ tự động**: Hỗ trợ tối thiểu **Tiếng Anh (EN)** + **Tiếng Nga (RU - bắt buộc để ăn đề xuất lớn trên Yandex Games)** + **Tiếng Việt (VI)**.
- [ ] **Khôi phục ván chơi (Auto-Save)**: Tự động lưu trạng thái các quả hiện có sau mỗi lượt thả để người chơi lỡ F5 không bị mất điểm.
- [ ] **Tài nguyên nộp sàn (Store Assets)**:
  - Icon vuông `512x512` (nổi bật, chữ to dễ nhìn).
  - Banner ngang `1920x1080` & `800x470`.
  - Video gameplay ngắn 15–30s (60fps, quay cảnh ghép combo + ghép ra quả Dưa hấu cuối) — dùng chung luôn để đăng **TikTok / YouTube Shorts** kéo traffic 0đ!

---

## 8. Lộ trình Triển khai (Roadmap ra tiền nhanh nhất)

### Phase 1: Visual Art Bible, Assets & Core Prototype (Chơi mượt 60fps trên Local)
- Tạo trọn bộ tài nguyên đồ họa đồng bộ chuẩn Studio:
  - **11 Sprite trái cây 2.5D** sắc nét, tách nền sạch, nén **WebP Texture Atlas**.
  - **3 Hình nền minh họa 2.5D** (Sáng sớm / Hoàng hôn / Đêm sao) + hiệu ứng hạt nắng/mây chuyển động.
  - **Khung hộp 3 lớp 2.5D** (nền kính, viền gỗ nổi bevel, vệt phản quang kính phía trước) + bộ **Khung UI/Nút bấm** đồng bộ chất liệu.
- **✅ Cổng kiểm duyệt hình ảnh (Visual Sign-off)**: Chạy bản preview trên trình duyệt để duyệt mắt toàn bộ hình ảnh, màu sắc, khung viền ưng ý 100% trước khi phát triển sâu.
- Dựng project Vite + TypeScript + `Matter.js` + Canvas 2D HDPI: hoàn thiện vật lý thả, **Smart Magnetic Nudge**, hợp nhất 11 cấp, đường ngắm, bảng điểm, và bộ đếm thua 3 giây công bằng.

### Phase 2: Visual Polish, Fever Twist & Power-ups
- Nâng cấp **Dynamic Background** (sáng ➔ hoàng hôn ➔ sao đêm), **Interactive Eyes** (mắt liếc theo tay, chớp mắt, hoảng hốt), Squash & Stretch, **Juice Splash + Shockwave Ring + Confetti Dưa hấu**, và **Âm thanh ngũ cung tăng dần theo Combo**.
- Thêm cơ chế đột phá **Fever Mode** + **Rainbow Wild Orb** + 4 Power-up kiếm tiền (**Shake, Bomb, Upgrade, Revive**).

### Phase 3: Meta-Progression, Game Modes & Multi-Platform SDK
- Hoàn thiện **Daily Challenge**, **Blitz 2 Phút**, **Juicy Coins**, **Discovery Book**, **Missions**, **Daily Streak**, **Skin Shop** + đa ngôn ngữ **EN / RU / VI** + Responsive PC/Mobile.
- Code hoàn chỉnh `YandexAdapter` (kèm Leaderboard), `CrazyGamesAdapter`, `GameDistributionAdapter`, `MockAdapter` + test Auto-Mute/Pause + script xuất `.zip` chuẩn từng sàn.

### Phase 4: Nộp Sàn 0đ & Kéo Traffic TikTok/Shorts
1. Nộp trước lên **Yandex Games** (dễ duyệt nhất, lấy những đồng doanh thu đầu tiên sớm nhất).
2. Nộp tiếp lên **GameDistribution** & **CrazyGames** (nâng eCPM thị trường US/EU).
3. Deploy 1 bản Web chơi thử miễn phí lên **Cloudflare Pages** + quay clip gameplay chế độ **Blitz / Fever Mode** (*"99% không ghép nổi Dưa hấu"*) đăng TikTok / YouTube Shorts kéo thêm người chơi miễn phí.

### Phase 5 (Mở rộng doanh thu): Google Play Store + AdMob + IAP
- Khi đã có doanh thu hoặc sẵn sàng mở rộng, đăng ký **Google Play Console (\$25 đóng 1 lần)**.
- Kích hoạt `AdMobCapacitorAdapter` + Google UMP Consent + gói IAP **Remove Ads (\$2.99)**, chạy Closed Testing (12 tester / 14 ngày) và public bản Android lên CH Play.

