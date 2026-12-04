# 🍉 Kế hoạch V2 — Game Drop & Merge Physics (Bản MVP-first)

> **Mục tiêu:** Một game 2D Physics **Drop & Merge** siêu nhẹ, mượt 60fps, chơi được trên PC & Mobile, nộp lên các sàn web (**Yandex Games ➔ GameDistribution ➔ CrazyGames**) rồi tái sử dụng code bọc **Capacitor + AdMob** lên Google Play.
> **Nguyên tắc V2:** (1) **Cảm giác chơi trước, art sau** → (2) **MVP nhỏ ra sàn sớm, mở rộng theo số liệu** → (3) **Không phụ thuộc vào thứ không kiểm soát được** (quảng cáo, localStorage, font ngoài, bản quyền).

---

## 0. Thay đổi so với V1

| # | Vấn đề ở V1 | Cách xử lý ở V2 |
| :-: | :--- | :--- |
| 1 | Bảng 11 cấp gần như trùng Suika Game gốc | Đổi bộ trái cây & thứ tự, đặt tên game/logo riêng (mục 2.3) |
| 2 | Làm art trước, thử vật lý sau | Thêm **Phase 0: prototype hình tròn xám** + so sánh Matter.js / Planck.js |
| 3 | Phạm vi quá rộng (3 mode, 5 theme, 4 khung, 5 adapter…) | Tách **MVP** và **Backlog** (mục 11) |
| 4 | Thiếu số liệu cân bằng | Thêm bảng spawn, điểm, Fever, Xu, giá (mục 2.4, 7) |
| 5 | Chưa có quy trình tạo asset & ngân sách dung lượng | Thêm Style Bible, pipeline, license log, budget (mục 3) |
| 6 | Âm thanh chỉ nói pentatonic | Bổ sung unlock autoplay, voice limit, ducking, danh sách SFX (mục 4) |
| 7 | "0 hướng dẫn" quá liều | Gợi ý tương tác nhẹ ở ván đầu (mục 5.3) |
| 8 | 6 điểm Rewarded + bong bóng quà dễ gây chạm nhầm | MVP chỉ 3 điểm Rewarded; Floating Gift dời sang Backlog có điều kiện (mục 8) |
| 9 | Tự đặt cooldown quảng cáo 90–120s | Để SDK sàn quyết định tần suất; game chỉ chặn ván đầu (mục 8.2) |
| 10 | Chưa có xử lý lỗi (ads, storage, mạng) | Thêm bảng xử lý lỗi, fallback lưu trữ (mục 5.6, 8.3) |
| 11 | Chưa nói về pháp lý Google Play / trẻ em | Thêm mục 12 |
| 12 | Con số "< 500 KB" mâu thuẫn với asset | Đặt ngân sách dung lượng cụ thể (mục 3.6) |

---

## 1. Chiến lược & Phạm vi

### 1.1 Chiến lược kiếm tiền (giữ nguyên hướng, siết lại thứ tự)
1. **Web trước** (chi phí 0đ): Yandex Games ➔ GameDistribution ➔ CrazyGames.
2. **Android sau** (Capacitor + AdMob) khi bản web đã có số liệu tốt.
3. Web demo trên Cloudflare Pages + clip TikTok/Shorts để kéo traffic.

### 1.2 Phạm vi MVP (ra sàn lần đầu)
- ✅ **Classic Mode** (vô tận) + auto-save
- ✅ **Fever Mode** + **Smart Magnetic Nudge** (2 điểm khác biệt chính)
- ✅ **Rewarded:** Revive, x2 Coins, Shake (lượt đầu miễn phí)
- ✅ **1 theme** (Fruits) + **1 khung hộp** + 3 nền chuyển theo tiến độ
- ✅ Ngôn ngữ **EN + RU** (VI làm nhanh vì chỉ là file chuỗi)
- ✅ Adapter: **Mock + Yandex** (rồi GD, CrazyGames)
- ⏳ Backlog (làm sau khi có số liệu): Daily Challenge, Blitz, Skin Shop, Missions, Discovery Book đầy đủ, Rank, Bomb/Upgrade/Rainbow Orb qua Ad, Floating Gift, Android/IAP

---

## 2. Concept & Core Loop

### 2.1 Vòng lặp cốt lõi
- Người chơi di chuyển chuột/ngón tay để canh vị trí, **thả vật thể tròn** vào hộp vật lý 2D.
- **2 vật thể cùng cấp chạm nhau ➔ hợp nhất** thành 1 vật thể cấp cao hơn, cộng điểm, bắn hạt + lực đẩy nhẹ xung quanh.
- **Combo:** merge liên tiếp trong cửa sổ **1.5 giây** tăng hệ số `x2, x3, x4…` (tối đa `x8`).
- **Game Over:** có vật thể nằm **ổn định** vượt vạch đỏ liên tục **3 giây** (xem 2.5).

### 2.2 Cơ chế khác biệt
- **🔥 Fever Mode:** mỗi merge nạp thanh Fever; đầy 100% ➔ **10 giây** điểm `x2`, nhạc tăng nhịp, nền sáng, tia lửa vàng.
- **🧲 Smart Magnetic Nudge:** lực hút rất nhẹ khi 2 quả cùng cấp ở sát nhau (chống kẹt 1mm). Có **giới hạn** để không gây rung (xem 2.6).
- **🌈 Rainbow Wild Orb** *(Backlog, nhưng thiết kế sẵn trong code)*: chạm quả nào sẽ đổi sang cùng cấp và merge ngay. Không tác dụng lên quả cấp cao nhất.

### 2.3 Tên game & Bộ 11 cấp độ đã chốt (khác hoàn toàn bản gốc, tối ưu tương phản màu)

- **Tên game chốt (Working Title):** **`Juicy Drop: Fever Merge`** *(phương án dự phòng nếu trùng trên store: `Fruity Pop: Fever Drop`, `Melon Rush: Juicy Merge` — kiểm tra lại trùng tên trên Yandex Games / CrazyGames / Google Play trước khi xuất marketing art).*
- **Nguyên tắc bảng màu:** Các cấp đứng cạnh nhau luôn **khác hẳn dải màu & hình dáng nhận diện** để người chơi phân biệt trong 0.1 giây và thân thiện với người mù màu.

| Cấp | Tên | Màu chủ đạo (Hex) | Đặc điểm nhận diện | Bán kính (px) | Điểm Merge | Xuất hiện khi thả |
| :-: | :--- | :-: | :--- | :-: | :-: | :-: |
| 1 | **Blueberry** 🫐 | `#4263EB` | Xanh lam tím, cuống sao nhỏ trên đỉnh | 18 | +2 | Có |
| 2 | **Cherry** 🍒 | `#E03131` | Đỏ ruby bóng, cuống xanh cong nổi bật | 24 | +4 | Có |
| 3 | **Kiwi** 🥝 | `#5C940D` | Xanh rêu đậm, điểm vân lát xanh tươi + hạt | 32 | +8 | Có |
| 4 | **Lemon** 🍋 | `#FFE066` | Vàng chanh rực, 2 chóp bầu dục nhẹ | 40 | +16 | Có |
| 5 | **Plum** 🟣 | `#9C36B5` | Tím mận bóng, ánh phấn dịu + lá nhỏ | 50 | +32 | Có (hiếm) |
| 6 | **Orange** 🍊 | `#F76707` | Cam rực, vân vỏ sần nhẹ + 1 lá xanh | 62 | +64 | Chỉ khi Merge |
| 7 | **Peach** 🍑 | `#FF87AB` | Hồng đào phấn, rãnh đỉnh mềm + 2 lá | 75 | +128 | Chỉ khi Merge |
| 8 | **Green Pear** 🍐 | `#69DB7C` | Xanh cốm ngọc tươi, má ửng nhẹ + cuống gỗ | 88 | +256 | Chỉ khi Merge |
| 9 | **Pineapple** 🍍 | `#FAB005` | Vàng mật ong vân mắt lưới + vương miện lá | 104 | +512 | Chỉ khi Merge |
| 10 | **Coconut** 🥥 | `#8D5524` | Vỏ nâu sôcôla + viền trắng sữa tương phản | 122 | +1024 | Chỉ khi Merge |
| 11 | **Mega Melon** 🍉 | `#2B8A3E` | Xanh dưa hấu sọc đậm + viền hồng đỏ lấp lánh | 142 | **+2048** | Đích tối thượng |

Khung hộp chuẩn `420x620` logical units, mọi bán kính scale theo khung này để PC và Mobile cho vật lý giống nhau.

### 2.4 Cân bằng khởi điểm (tất cả nằm trong `config/balance.json`, **phải tinh chỉnh bằng playtest**)

| Thông số | Giá trị khởi điểm | Ghi chú |
| :--- | :-: | :--- |
| Tỉ lệ spawn cấp 1 / 2 / 3 / 4 / 5 | 40% / 30% / 18% / 9% / 3% | Dùng **"túi ngẫu nhiên"** (shuffle bag) để tránh chuỗi quá xui |
| 3 lượt thả đầu | Chỉ cấp 1–2 | Ván đầu dễ chịu |
| Cooldown giữa 2 lần thả | 0.45 s | Chống spam, tạo nhịp |
| Cửa sổ combo | 1.5 s | Reset sau mỗi merge |
| Hệ số combo tối đa | x8 | |
| Nạp Fever mỗi merge | `+4% × (cấp / 2)` | Khoảng 10–14 merge để đầy |
| Thời gian Fever | 10 s | Điểm `x2` |
| Gravity / Restitution / Friction | Chỉnh ở Phase 0 | Mục tiêu: nảy nhẹ, ít trượt, ít rung |

### 2.5 Danger Line công bằng
- Quả mới thả có **thời gian ân hạn 1.2 s** (không tính vào đếm).
- Chỉ tính quả **vận tốc thấp** (gần như nằm yên) và vượt vạch.
- Hiện đồng hồ `3… 2… 1` + vạch đỏ nhấp nháy; **hủy đếm** nếu quả rời khỏi vạch.

### 2.6 Smart Magnetic Nudge — ràng buộc an toàn
- Chỉ áp dụng khi khoảng cách bề mặt **≤ 6 px** và **cùng cấp**.
- Lực **bị chặn trên** (cap), giảm dần về 0 khi áp sát.
- **Tắt** với quả đang ngủ (sleeping) và khi có quá nhiều quả di chuyển cùng lúc (tránh phản hồi lan truyền).
- Có cờ bật/tắt trong config để so sánh cảm giác khi playtest.

### 2.7 Hàng chờ Merge (tránh lỗi nhân đôi / mất quả)
- Thu thập tất cả cặp va chạm trong 1 bước vật lý ➔ **khử trùng** (mỗi quả chỉ thuộc 1 cặp).
- Merge xử lý **sau** bước vật lý, theo thứ tự ổn định (ưu tiên cấp cao, rồi theo id).
- Quả mới sinh ra tại **trung điểm** 2 quả cũ, kế thừa một phần vận tốc.
- Merge liên tiếp (chain) được xếp hàng và tính vào combo.

### 2.5b Điều gì xảy ra ở cuối game?
- Khi 2 quả cấp 11 chạm nhau: **nổ Mega** (+2048, pháo giấy, banner "MEGA MELON!"), **cả hai biến mất** để giải phóng chỗ, **game tiếp tục** (endless).
- Hiện banner chiến thắng **một lần mỗi ván** và lưu mốc "đã đạt Mega".

### 2.8 Chế độ chơi
| Chế độ | Trạng thái | Quy tắc tóm tắt |
| :--- | :-: | :--- |
| **Classic** | MVP | Vô tận, phá kỷ lục |
| **Daily Challenge** | Backlog (v1.1) | Dãy quả sinh từ **RNG có seed theo ngày** (`mulberry32(YYYYMMDD)`), mục tiêu chọn từ 5–8 mẫu có sẵn (ví dụ "ghép 2 Green Pear trong 40 lượt"). Thưởng Xu + Daily Streak |
| **Blitz 2 phút** | Backlog (v1.2) | Đếm ngược 120 s, điểm x1.5, Fever nạp nhanh hơn, **không Revive**, kết thúc bằng thẻ điểm để chia sẻ |

---

## 3. Kiến trúc Kỹ thuật

### 3.1 Công nghệ
| Thành phần | Lựa chọn | Ghi chú |
| :--- | :--- | :--- |
| Ngôn ngữ/Build | **TypeScript (strict) + Vite** | Target build riêng cho từng sàn |
| Physics | **Matter.js** *(mặc định)* hoặc **Planck.js** | Chốt ở Phase 0 (xem 3.2) |
| Render | **Canvas 2D (HDPI, cap DPR = 2)** + Sprite Atlas WebP | Cache layer tĩnh vào offscreen canvas |
| UI/HUD | HTML/CSS nhẹ | Tiếng Anh/Nga/Việt qua `i18n.ts` |
| Audio | **Web Audio API** (synth + MP3/OGG nhẹ) | Xem mục 4 |
| Android | **Capacitor + AdMob** | Backlog |

### 3.2 Quyết định vật lý ở Phase 0 (tiêu chí đo & bộ thông số khởi điểm)
Dựng cùng một kịch bản thử (thả 200 quả, quả lớn rơi nhanh từ đỉnh hộp, xếp đầy 35+ quả chồng nhau) với cả hai engine rồi chấm vào bảng:

| Tiêu chí | Ngưỡng ĐẠT (Pass) | Matter.js | Planck.js (Box2D) |
| :--- | :--- | :-: | :-: |
| Độ rung khi xếp chồng 35+ quả | Quả tự ổn định/ngủ trong ≤ 2 s, không rung giật | *(đo ở Phase 0)* | *(đo ở Phase 0)* |
| Xuyên tường / xuyên quả (tunneling) | 0 lần xuyên ở quả cấp 1 & cấp 11 thả tốc độ tối đa | *(đo ở Phase 0)* | *(đo ở Phase 0)* |
| FPS trên máy Android tầm thấp | ≥ 55 FPS ổn định | *(đo ở Phase 0)* | *(đo ở Phase 0)* |
| Dung lượng gzip | ≤ 45 KB | ~25 KB | ~40 KB |
| Độ dễ tinh chỉnh cảm giác (nảy, lăn) | Dễ chỉnh qua `balance.json` | *(đo ở Phase 0)* | *(đo ở Phase 0)* |

**Thông số vật lý khởi điểm cho Phase 0:**
- **Matter.js:** `gravity.y = 1.6`, `restitution = 0.18`, `friction = 0.08`, `frictionAir = 0.008`, `slop = 0.01`, `positionIterations = 10`, `velocityIterations = 8`, `enableSleeping = true`.
- **Planck.js (scale 1m = 60px):** `gravity.y = 22`, `restitution = 0.18`, `friction = 0.15`, `linearDamping = 0.2`, `angularDamping = 0.35`, `velocityIterations = 8`, `positionIterations = 4`, `allowSleep = true`.

➔ **Quy tắc chốt:** Nếu **Matter.js** đạt đủ 0 lần xuyên + không rung + ≥ 55 FPS ➔ chốt Matter.js (nhẹ hơn). Nếu Matter.js bị rung chồng hoặc xuyên tường ➔ chuyển ngay sang **Planck.js** (ổn định chuẩn Box2D) trước khi sang Phase 1.

### 3.3 Vòng lặp game
- **Fixed timestep 60 Hz** với accumulator (giới hạn tối đa 5 bước bù mỗi frame), **nội suy** khi vẽ.
- Màn hình 120/144 Hz vẫn chạy cùng tốc độ logic.
- Khi tab ẩn: dừng vòng lặp, **không cộng dồn thời gian**.

### 3.4 Chất lượng tự thích ứng (`QualityManager`)
- Đo thời gian frame trung bình; nếu **> 20 ms trong 2 s** ➔ giảm một bậc: tắt bokeh ➔ giảm hạt ➔ bỏ glass sheen ➔ hạ DPR.
- Cho phép người chơi chọn **Chất lượng: Cao / Vừa / Thấp** trong Settings.

### 3.5 Lưu trữ (`StorageService`)
- Lưu theo **phiên bản dữ liệu** (`schemaVersion`) để cập nhật game không phá save cũ.
- Thứ tự: SDK cloud save ➔ `localStorage` ➔ **bộ nhớ tạm** nếu bị chặn (iframe/Safari/riêng tư). **Không bao giờ crash** vì lỗi storage.
- Auto-save sau mỗi lượt thả: vị trí/cấp từng quả, điểm, combo, trạng thái Fever.

### 3.5b Font & tài nguyên ngoài
- **Tự host font** (subset `woff2`, chỉ ký tự cần cho EN/RU/VI). **Không** tải font/script từ CDN ngoài (vừa chậm, vừa có thể bị sàn chặn).

### 3.6 Ngân sách dung lượng (mục tiêu ban đầu, điều chỉnh sau Phase 1)

| Hạng mục | Ngân sách |
| :--- | :-: |
| JS (code + engine, gzip) | ≤ 150 KB |
| Sprite atlas 11 quả + icon | ≤ 350 KB |
| 3 hình nền (WebP) | ≤ 600 KB |
| Khung hộp + UI | ≤ 200 KB |
| Âm thanh (SFX + 1 BGM) | ≤ 500 KB |
| Font (subset) | ≤ 60 KB |
| **Tổng tải ban đầu** | **≤ ~2 MB** (mục tiêu chơi được trong ~2 s trên 4G) |

Tải **lazy** những thứ chưa cần (nền hoàng hôn/đêm, skin phụ).

---

## 4. Âm thanh

### 4.1 Nguyên tắc kỹ thuật
- **Unlock AudioContext** ở lần chạm/nhấn đầu tiên (`resume()`), vì trình duyệt chặn tự phát.
- Xử lý **iOS** (chế độ im lặng, ngắt khi chuyển app).
- **Giới hạn 10 voice** phát cùng lúc, ưu tiên SFX quan trọng (merge cao, Fever).
- **Ducking:** hạ BGM khi có SFX lớn (Mega, Game Over).
- **Hai kênh âm lượng riêng** (SFX / BGM) + nút mute lưu lại giữa các phiên.
- **Tự mute 100%** khi quảng cáo hiện hoặc khi tab ẩn, khôi phục đúng trạng thái trước đó.

### 4.2 Danh sách SFX tối thiểu
| Sự kiện | Ghi chú |
| :--- | :--- |
| Thả quả | Âm nhẹ |
| Va chạm quả–quả / quả–đáy | **Âm lượng theo lực va chạm**, có throttle |
| **Merge** | Pop **ngũ cung tăng dần theo combo** (Đô ➔ Rê ➔ Mi ➔ Sol ➔ La ➔ Đô cao) |
| Âm sắc theo cấp | Quả to nghe "dày/trầm" hơn quả nhỏ |
| Combo ≥ x4 | Âm thưởng |
| Fever bắt đầu / kết thúc | Âm tăng nhịp / hạ nhịp |
| Cảnh báo Danger | Nhịp đếm 3-2-1 |
| Mega Melon | Fanfare + pháo giấy |
| Game Over / Revive | Rõ ràng, không gắt |
| UI (bấm nút, mua, nhận thưởng) | Ngắn, đồng bộ phong cách |

### 4.3 Nhạc nền
- Chỉ dùng nhạc **tự tạo hoặc CC0/được cấp phép**; ghi nguồn vào `ASSETS_LICENSE.md`.
- Loop mượt (không "click" ở điểm nối), ~1 bài chính; trong Fever **tăng tempo/lớp thêm** thay vì đổi bài.

---

## 5. Lối chơi, Điều khiển & Tính khả dụng

### 5.1 Điều khiển
- **PC:** di chuột để canh, **click/Space** để thả; phím **← →** để dịch; `P`/`Esc` để pause; `M` để mute.
- **Mobile:** chạm giữ và kéo; **thả khi nhấc tay**. Quả đang giữ hiển thị **lệch lên trên đầu ngón tay** để không bị che; có vùng đệm tránh chạm nhầm vào nút.
- Có tùy chọn **thuận tay trái** (đổi vị trí nút Power-up).

### 5.2 Cảm giác thả
- Hiển thị **quả kế tiếp** (và tùy chọn quả sau nữa).
- **Đường ngắm** nét đứt + bóng preview.
- Squash & Stretch khi chạm, **Game Over có chuyển động** (thở, mờ dần) thay vì dừng đột ngột.
- Gợi ý "sắp thắng/sắp thua" bằng mắt hoảng hốt, rung nhẹ vạch đỏ.

### 5.3 Hướng dẫn nhẹ (không màn hình dài dòng)
- Ván đầu: **bàn tay chỉ** thao tác thả; khi có 2 quả giống nhau cạnh nhau ➔ **mũi tên + chữ "Cùng loại sẽ ghép!"**.
- Tự tắt sau lần merge đầu tiên, không bao giờ hiện lại.

### 5.4 Responsive & Thiết bị
- **Safe area** (tai thỏ iPhone) bằng `env(safe-area-inset-*)`.
- **Xoay màn hình / resize / ultrawide:** bố cục tính lại, không kéo giãn hộp vật lý.
- **PC 16:9:** hộp giữa, hai bên là điểm/next/Fever/Power-up. **Mobile 9:16:** toàn màn hình, không thanh cuộn.
- `overscroll-behavior: none`, `touch-action: none`, chặn zoom đúp, chọn chữ, menu chuột phải, cuộn bằng phím mũi tên/Space khi iframe đang focus.

### 5.5 Tiếp cận (Accessibility)
- Tùy chọn hiển thị **số cấp** trên quả (hỗ trợ mù màu).
- Mỗi cấp có **viền màu/hình dáng** đủ khác nhau (đặc biệt cặp dễ nhầm như Lemon/Orange).
- Công tắc **Giảm rung màn hình** và **Giảm hiệu ứng**.
- Cỡ chữ đủ lớn, độ tương phản cao.

### 5.6 Xử lý lỗi & tình huống biên
| Tình huống | Hành vi |
| :--- | :--- |
| Storage bị chặn | Dùng bộ nhớ tạm, vẫn chơi bình thường |
| Mất mạng giữa ván | Game vẫn chạy; Rewarded ẩn đi |
| Chuyển tab / khóa màn hình | Tự pause, tự mute |
| SDK sàn lỗi khi `init()` | Rơi về chế độ không quảng cáo, không crash |
| Save cũ khác version | Migrate hoặc bỏ qua an toàn |

---

## 6. Hình ảnh & Art Direction (Ưu tiên số 1)

> **Vẫn giữ tiêu chuẩn Studio Casual của V1** (không hình tròn phẳng, không nền trơn, không khung kẻ thô). **V2 thêm quy trình** để biến yêu cầu đó thành việc làm được.

### 6.1 Style Bible chuẩn (dùng trực tiếp để tạo `docs/ART_BIBLE.md`)
- **Phong cách tổng thể:** *Glossy 2.5D Painted / Juicy Casual* (kiểu game top-chart di động — bề mặt bóng mịn mọng nước, màu sắc tươi sáng có độ khối rõ, dễ nhìn ngay ở kích thước nhỏ).
- **Quy tắc Ánh sáng & Viền:**
  - **Key Light:** cố định từ góc **trên-trái 45°**, có 1 đốm specular highlight bóng tròn mềm.
  - **Rim Light:** ánh phản quang mỏng phía **dưới-phải** để tách quả khỏi nền và các quả khác.
  - **Viền (Outline):** dùng màu **cùng tông đậm hơn 35–40%** (colored soft outline), **tuyệt đối KHÔNG dùng viền đen `#000000`** gây cứng và cũ.
- **Quy tắc Khuôn mặt (vẽ bằng `FaceLayer.ts` — KHÔNG vẽ cố định lên Sprite):**
  - Sprite trái cây xuất ra là **trái cây sạch không có mắt/miệng** (để khi quả lăn tròn, khuôn mặt trên Canvas vẫn luôn thẳng đứng và chớp/liếc được!).
  - Tỉ lệ mắt: ~11–13% đường kính quả, có 1 chấm sáng nhỏ trong tròng mắt, má hồng phấn opacity `0.35`.
  - 4 trạng thái: `idle` (cười mỉm + chớp mắt ngẫu nhiên), `aiming` (mắt liếc theo hướng chuột/ngón tay), `happy` (mắt cong/sao khi vừa merge hoặc Fever), `panic` (mắt mở to + giọt mồ hôi khi sát vạch đỏ).
- **Quy tắc Hình nền & Khung hộp:**
  - **Nền Sáng (`bg_morning.webp`):** Vườn trái cây nắng ấm pastel (`#FFF4E6` → `#FFE8CC`), làm mờ nhẹ (`blur 3–4px`) + vignette dịu phía sau hộp chơi.
  - **Nền Hoàng hôn (`bg_sunset.webp`):** Cam đào vàng dịu (`#FFD8A8` → `#FFA94D`), ánh bokeh ấm bay chậm.
  - **Nền Đêm sao (`bg_night.webp`):** Tím lam sâu (`#2B2D6E` → `#4C3F91`), sao nhỏ nhấp nháy + tia sáng vàng khi Fever.
  - **Khung Hũ Gỗ Mật Ong (`frame_honey_wood`):** Thành gỗ bo tròn dày `14px` màu mật ong (`#D9822B` / `#F3B562`), viền nổi bevel sáng ở mép trên, bóng đổ mềm xuống nền, phủ 1 vệt phản quang kính chéo opacity `0.12` ở mặt trước.
- **Template Prompt Style-Lock (khi tạo Sprite AI để đồng bộ 100%):**
  ```text
  Single glossy 2.5D hand-painted [FRUIT_NAME], cute casual mobile game asset style, juicy vibrant colors, plump spherical silhouette fitting inside a circle, soft top-left studio lighting with clean glossy specular highlight, subtle warm rim light, smooth colored soft outline (no black outline), NO face, NO eyes, centered composition, pure solid transparent/white isolated background, crisp edges, ultra clean vector-like shading, 512x512
  ```
  - **Negative Prompt:** `face, eyes, mouth, text, watermark, multiple fruits, cropped, drop shadow on floor, noisy texture, photorealistic, harsh black outline, jagged edges`
  - **Kiểm tra đồng bộ trước khi sản xuất hàng loạt:** Bắt buộc tạo thử **3 quả đại diện** (**Blueberry cấp 1**, **Orange cấp 6**, **Mega Melon cấp 11**), đặt cạnh nhau trên nền `#FFF4E6` kiểm tra độ dày viền, góc sáng, độ bão hòa màu khớp 100% rồi mới sinh 8 quả còn lại.

### 6.2 Quy trình asset & bản quyền
1. **Phác placeholder** (hình tròn màu + số) ➔ dùng cho Phase 0–1.
2. **Tạo bản final** (tự vẽ / thuê / AI) theo Style Bible.
3. **Xử lý:** tách nền sạch, không viền trắng/răng cưa, xuất PNG 512 px ➔ gói **atlas WebP**.
4. **Ghi vào `ASSETS_LICENSE.md`:** nguồn, công cụ, điều khoản thương mại, ngày tạo cho **mọi** asset hình/âm/font.
5. Nếu dùng AI: kiểm tra điều khoản **dùng thương mại** của công cụ trước khi nộp sàn.

### 6.3 Sprite 11 cấp
- Kích thước nguồn **512×512** (đủ nét cho màn Retina), render nhỏ lại theo bán kính.
- **Contact shadow** mềm vẽ bằng canvas (không bake vào sprite) để tạo cảm giác trọng lượng.
- **Khuôn mặt/mắt vẽ ở lớp riêng trên sprite và LUÔN thẳng đứng** (không xoay theo vật lý), tránh nhìn rối.
- **Interactive Eyes:** quả đang cầm liếc theo tay; quả trong hộp chớp ngẫu nhiên; mắt sao khi combo; hoảng hốt khi sát vạch đỏ.
- **Aura** nhẹ cho cấp 8–11; **cầu vồng** viền ánh sắc cho Rainbow Orb.

### 6.4 Nền nhiều lớp & chuyển cảnh
| Giai đoạn | Cấp | Chủ đề |
| :-: | :-: | :--- |
| Sáng | 1–7 | Vườn quả nắng nhẹ / quầy nước ép ấm |
| Hoàng hôn | 8–9 | Cam vàng dịu |
| Đêm sao | 10–11 & Fever | Sao lung linh, ánh lễ hội |

- Cross-fade mượt; lớp động rất nhẹ (mây, bokeh, sao); **vignette** quanh hộp để 11 màu trái cây nổi bật.
- Nền hoàng hôn/đêm **tải lazy** khi gần tới.

### 6.5 Khung hộp & UI
- **Khung 3 lớp** (nền mờ + viền gỗ/pha lê có bevel + lớp phản quang kính). MVP: **1 khung Hũ Gỗ Mật Ong**.
- UI đồng chất liệu: bảng điểm, ô `NEXT`, **vòng tiến hóa (Evolution Ring)** để người chơi nhìn rõ thứ tự 11 cấp, thanh `FEVER`, nút bấm có độ dày và hiệu ứng lún.
- Font bo tròn (`Fredoka`/`Nunito`) **tự host**; số điểm có viền mềm.
- Pop-up dùng glassmorphism + tia sáng xoay + spring pop-in.
- **Màn loading/splash** tối giản có logo + thanh tiến độ; hiện ngay lập tức (không để màn trắng).

### 6.6 Hiệu ứng (VFX) — kèm giới hạn hiệu năng
- Splash giọt nước, shockwave, chữ điểm bay, rung màn hình (cấp 7+), confetti Mega Melon.
- **Giới hạn số hạt** theo bậc chất lượng (mục 3.4); dùng object pool để tránh GC giật.

### 6.7 Cổng duyệt hình ảnh (Visual Sign-off)
Chỉ duyệt **sau khi** gameplay Phase 0–1 đã ổn; xem trên **máy thật** (PC + điện thoại) chứ không chỉ trình duyệt desktop.

### 6.8 Marketing art
- Thumbnail `1920×1080`, `800×470`, icon `512×512`: hiển thị rõ Mega Melon + hiệu ứng ghép, tương phản cao, đọc hiểu trong 1 giây.
- Video gameplay 15–30 s, 60fps (combo + ghép ra Mega Melon) cho cả sàn và TikTok/Shorts.

---

## 7. Meta-Progression & Kinh tế mềm

> MVP chỉ cần: **điểm cao, Xu, Discovery cơ bản**. Phần còn lại vào Backlog nhưng **dữ liệu và API đã sẵn trong `ProgressionManager`**.

### 7.1 Juicy Coins (số khởi điểm — cần tinh chỉnh)
| Nguồn Xu | Số lượng |
| :--- | :-: |
| Hết ván (theo điểm) | ~ `điểm / 50`, tối thiểu 5 |
| Lần đầu ghép cấp 6–11 (Discovery) | 20 / 30 / 50 / 80 / 120 / 200 |
| Mission nhỏ *(Backlog)* | 20–50 |
| Daily Streak *(Backlog)* | 30 → ngày 7: skin đặc biệt |

| Nơi tiêu Xu | Giá |
| :--- | :-: |
| Shake (sau lượt free) | 60 |
| Bomb *(Backlog)* | 100 |
| Skin quả / khung hộp *(Backlog)* | 300–1000 |

> **Quy tắc:** Xu phải **có chỗ tiêu thật** từ đầu (ít nhất Shake), nếu không nút "x2 Coins" mất sức hấp dẫn.

### 7.2 Backlog meta
Discovery Book đầy đủ, Missions, Daily Streak, Rank (Đồng ➔ Kim Cương) / Leaderboard Yandex, Skin Shop với 4 theme quả (**Cosmic Planets**, **Cute Cats**, **Sweet Bakery**, **Crystal Gems**) và 4 khung hộp (**Hũ Gỗ Mật Ong**, **Hũ Pha Lê Kem**, **Khung Đá Cẩm Thạch Vàng**, **Khung Phi Thuyền Neon**).

---

## 8. Quảng cáo & Kiếm tiền

### 8.1 Rewarded Ads — MVP chỉ 3 điểm chạm
| # | Điểm chạm | Điều kiện hiện |
| :-: | :--- | :--- |
| 1 | **❤️ Revive** | Ngay khi Game Over (tối đa 1–2 lần/ván); xóa ~40% quả tầng trên, **giữ nguyên điểm** |
| 2 | **✨ x2 Coins** | Màn kết thúc ván |
| 3 | **🫨 Shake** | Lượt đầu miễn phí/ván; sau đó dùng Xu hoặc xem Ad |

**Backlog:** Bomb, Magic Upgrade, Rainbow Orb qua Ad; **Mystery Floating Gift** chỉ thêm lại nếu bong bóng bay ở vùng **không che lối chơi**, tốc độ chậm, nằm ngoài vùng thao tác chính, **kèm nhãn rõ ràng** là quà xem quảng cáo, và được duyệt theo chính sách sàn.

### 8.2 Interstitial & Banner
- **Interstitial:** chỉ chèn ở **điểm ngắt tự nhiên** (sau Game Over, khi bấm Chơi lại), **miễn ván đầu**. **Tần suất do SDK/sàn quản lý**; game chỉ cần gọi đúng thời điểm và chịu trách nhiệm pause/mute.
- **Banner:** chỉ ở cột phụ PC hoặc vùng đáy mobile, cách xa vùng chạm chơi.
- **IAP (Android, Backlog):** Remove Ads (**$2.99**) và VIP Skin Bundle (**$1.99**).

### 8.3 Xử lý lỗi quảng cáo
| Tình huống | Hành vi |
| :--- | :--- |
| Không có Ad (no-fill) | **Ẩn/làm mờ** nút Rewarded, hiện gợi ý "thử lại sau" |
| Người chơi đóng sớm | **Không trao thưởng**, trả lại quyền điều khiển |
| Ad lỗi / mất mạng | Khôi phục game, âm thanh và trạng thái cũ, **không treo** |
| Trao thưởng | **Chỉ** khi SDK xác nhận đã xem xong |
| Mọi ad | Game **pause + mute** trước khi hiện, **khôi phục chính xác** sau đó |

### 8.4 Analytics (nhẹ)
`game_start`, `game_over_score`, `highest_tier_reached`, `session_length`, `merge_count`, `fever_triggered`, `rewarded_offered/clicked/completed` (kèm loại), `revive_used`, `restart`, `first_session_quit_point`. Gửi qua SDK nền tảng/Firebase; **không thu thập dữ liệu cá nhân**.

---

## 9. Kiến trúc Đa Nền tảng (`PlatformAdapter`)

```mermaid
flowchart TD
    CORE["Game Core (Physics + Render + Audio + UI)"] --> ADAPTER["IPlatformAdapter"]
    ADAPTER --> P1["MockAdapter (Local / Cloudflare Web)"]
    ADAPTER --> P2["YandexAdapter"]
    ADAPTER --> P3["GameDistributionAdapter"]
    ADAPTER --> P4["CrazyGamesAdapter"]
    ADAPTER --> P5["AdMobCapacitorAdapter (Android)"]
```

### Interface `IPlatformAdapter` (V2)
- `init(): Promise<void>` — khởi tạo SDK; **thất bại ➔ chạy không ads**.
- `loadingStart()` / `loadingStop()` / `markReady()` — báo trạng thái tải theo yêu cầu từng sàn.
- `gameplayStart()` / `gameplayStop()` — báo trạng thái chơi.
- `showMidgameAd(): Promise<void>` — tự pause + mute và khôi phục.
- `isRewardedAvailable(): boolean` — để ẩn/hiện nút.
- `showRewardedAd(): Promise<boolean>` — `true` chỉ khi xem xong.
- `saveData(key, data)` / `loadData(key)` — cloud save hoặc localStorage/bộ nhớ.
- `getLanguage(): 'en' | 'ru' | 'vi'`
- `onPause(cb)` / `onResume(cb)` — nhận sự kiện từ sàn (đổi tab, quảng cáo hệ thống).
- `submitScore?(score)` / `getLeaderboard?()` — tùy chọn (Yandex).
- `track(event, params)` — analytics.

### Lệnh build
`build:web`, `build:yandex`, `build:crazygames`, `build:gd` (xuất `.zip`, `base: './'`), `build:android` (Capacitor `.aab`).

> ⚠️ **Quy định từng sàn thay đổi theo thời gian.** Trước mỗi lần nộp, **đọc lại tài liệu SDK và checklist hiện hành** của Yandex Games, CrazyGames (SDK v3), GameDistribution (loading API, banner, rewarded, ngôn ngữ bắt buộc, kích thước gói, yêu cầu ảnh).

---

## 10. Cấu trúc Thư mục (V2)

```text
drop-merge-game/
├── public/assets/
│   ├── sprites/            # Atlas WebP: 11 quả + icon
│   ├── backgrounds/        # 3 nền WebP (lazy load)
│   ├── audio/              # SFX + 1 BGM
│   ├── fonts/              # Fredoka/Nunito subset woff2 (tự host)
│   └── marketing/          # 1920x1080, 800x470, icon 512x512
├── docs/
│   ├── ART_BIBLE.md        # Style bible
│   ├── ASSETS_LICENSE.md   # Nguồn & giấy phép mọi asset
│   └── QA_CHECKLIST.md
├── src/
│   ├── main.ts
│   ├── config/
│   │   ├── tiers.ts        # 11 cấp (bán kính, điểm, sprite, màu)
│   │   ├── balance.json    # Spawn, combo, Fever, Xu, giá
│   │   ├── themes.ts
│   │   └── i18n.ts         # EN, RU, VI
│   ├── core/
│   │   ├── Rng.ts          # mulberry32 có seed
│   │   ├── StorageService.ts
│   │   ├── SettingsManager.ts
│   │   ├── QualityManager.ts
│   │   └── Telemetry.ts
│   ├── game/
│   │   ├── GameEngine.ts       # Fixed timestep, state machine
│   │   ├── PhysicsWorld.ts     # Engine wrapper, magnet, shake
│   │   ├── MergeResolver.ts    # Hàng chờ merge, chain, combo
│   │   ├── SpawnBag.ts         # Túi ngẫu nhiên
│   │   ├── DangerLine.ts
│   │   ├── FeverManager.ts
│   │   ├── PowerUpManager.ts
│   │   ├── DailyChallengeManager.ts   # Backlog
│   │   └── ProgressionManager.ts
│   ├── render/
│   │   ├── AssetLoader.ts
│   │   ├── Renderer.ts
│   │   ├── FaceLayer.ts        # Mắt/miệng, luôn thẳng
│   │   ├── Background.ts
│   │   └── ParticleSystem.ts   # Object pool
│   ├── audio/AudioManager.ts
│   ├── platform/               # types, index, Mock, Yandex, CrazyGames, GD, AdMob
│   ├── ui/                     # HudOverlay, Modals, Tutorial, Settings
│   └── styles/main.css
├── tests/                      # Unit test: merge, combo, seed, save migration
├── scripts/zip-build.mjs
├── index.html
├── vite.config.ts
└── package.json
```

---

## 11. Roadmap có Cổng kiểm tra (Exit Criteria)

### Phase 0 — Prototype vật lý & Cảm giác (1–2 ngày tập trung)
- Hình tròn màu + số, **chưa art**. Thả, merge 11 cấp, Danger Line, điểm.
- So sánh **Matter.js vs Planck.js** (mục 3.2), chỉnh gravity/restitution/friction, thử Magnetic Nudge bật/tắt.
- **✅ Cổng:** ít rung, không xuyên, ≥ 55 FPS trên 1 máy yếu thật, nhờ 3–5 người thử và **muốn chơi thêm 1 ván**.

### Phase 1 — Vertical Slice (MVP đẹp)
- Style Bible + 11 sprite final + 1 nền + khung hộp + UI cơ bản.
- Fever, combo, Interactive Eyes, Squash & Stretch, Juice Splash, âm thanh ngũ cung + SFX tối thiểu.
- Auto-save, Settings, tutorial nhẹ, responsive PC/Mobile, safe area.
- **✅ Cổng Visual Sign-off:** xem trên máy thật, đạt chuẩn Studio Casual.

### Phase 2 — Kiếm tiền MVP & Tuân thủ
- 3 điểm Rewarded (Revive, x2 Coins, Shake), interstitial qua SDK, bảng xử lý lỗi ads.
- 3 nền chuyển cảnh, Mega Melon, EN/RU/VI, analytics, `MockAdapter` + `YandexAdapter`.
- **✅ Cổng:** chạy hết `QA_CHECKLIST.md` (mục 13), size ≤ ngân sách, không lỗi console.

### Phase 3 — Nộp sàn & Kéo traffic
1. **Yandex Games** ➔ 2. **GameDistribution** ➔ 3. **CrazyGames**.
4. Web demo trên Cloudflare Pages + clip TikTok/Shorts (Fever / Mega Melon).
- Làm thumbnail và video theo mục 6.8.

### Phase 4 — Mở rộng theo số liệu
- Dựa trên analytics để quyết định: **Daily Challenge** (nếu retention D1 thấp), **Blitz** (nếu cần clip lan truyền), **Shop/Skin**, Missions, Streak, Bomb/Upgrade/Rainbow qua Ad.

### Phase 5 — Android
- Google Play Console ($25), `AdMobCapacitorAdapter`, UMP, IAP, Closed Testing (12 tester / 14 ngày — **kiểm tra lại yêu cầu hiện hành** trước khi làm), bổ sung haptics + offline + icon/splash để tránh bị coi là bản "bọc web" giá trị thấp.

---

## 12. Pháp lý & Chính sách

- **IP:** bộ cấp độ, tên, logo khác biệt rõ với game gốc; không dùng tên/asset thương hiệu.
- **Giấy phép asset:** mọi hình/âm/font có dòng trong `ASSETS_LICENSE.md`; xác nhận quyền **thương mại**.
- **Trẻ em:** phong cách dễ thương có thể bị xem là hướng tới trẻ em ➔ trên Android cân nhắc **chính sách Families / COPPA** và loại quảng cáo phù hợp **trước khi** cấu hình AdMob.
- **Google Play:** privacy policy, Data Safety form, **UMP consent**, tuân thủ target API level hiện hành của Capacitor.
- **Bản web:** **không** có link ngoài (mạng xã hội, link CH Play) trong các build nộp Yandex/CrazyGames/GD.

---

## 13. Checklist QA (bắt buộc trước khi nộp)

### 13.1 Tuân thủ sàn
- [ ] Auto Pause + Mute 100% khi ads hiện hoặc `visibilityState === 'hidden'`
- [ ] Không có link ngoài / nút dẫn ra ngoài
- [ ] Hỗ trợ **EN + RU (bắt buộc cho Yandex) + VI**, tự nhận ngôn ngữ từ SDK
- [ ] `loadingStart/Stop`, `gameplayStart/Stop` gọi đúng lúc
- [ ] Rewarded chỉ thưởng khi xem xong; ẩn nút khi không có ad
- [ ] Interstitial không xuất hiện ở ván đầu

### 13.2 Hiệu năng & Thiết bị
- [ ] ≥ 55 FPS trên máy Android tầm thấp và iPhone đời cũ
- [ ] Màn 120/144 Hz không chạy nhanh hơn
- [ ] Tải ban đầu ≤ ~2 MB, chơi được trong ~2 s (mạng 4G)
- [ ] Không rò rỉ bộ nhớ sau 30 phút chơi
- [ ] Test: Chrome, Safari (iOS), Firefox, Edge, trình duyệt Yandex

### 13.3 Chức năng & Biên
- [ ] Auto-save/F5 khôi phục đúng ván (kể cả Fever, combo)
- [ ] Storage bị chặn: game vẫn chạy
- [ ] Merge không nhân đôi/mất quả trong chuỗi dài
- [ ] Danger Line không thua oan (quả mới thả, quả nảy)
- [ ] Xoay màn hình, resize, tai thỏ, ultrawide hiển thị đúng
- [ ] Không zoom đúp, không kéo-để-refresh, không cuộn khi chơi

### 13.4 Tiếp cận & Cài đặt
- [ ] Mute/volume lưu lại; giảm rung; chế độ số cấp; thuận tay trái

### 13.5 Tài nguyên nộp sàn
- [ ] Icon `512×512`, banner `1920×1080` & `800×470`, video 15–30 s, mô tả đa ngôn ngữ

---

## 14. Rủi ro & Giảm thiểu

| Rủi ro | Mức | Giảm thiểu |
| :--- | :-: | :--- |
| Vật lý rung/xuyên làm hỏng cảm giác | Cao | Phase 0 test + chọn engine bằng số đo |
| Art không đồng bộ / chậm | Cao | Style Bible, placeholder trước, ghi license |
| Bị đánh giá là clone | Trung bình | Đổi bộ cấp, tên, logo; nhấn Fever + Nudge |
| Phạm vi lan man | Cao | MVP khóa cứng; Backlog chỉ làm theo số liệu |
| Ads gây chạm nhầm/khó chịu | Trung bình | 3 điểm Rewarded, không Floating Gift ở MVP |
| Quy định sàn đổi | Trung bình | Đọc lại tài liệu trước mỗi lần nộp |
| Android bị từ chối (bọc web / trẻ em) | Trung bình | Thêm haptics/offline, kiểm tra Families policy |

---

## 15. Mẫu cấu hình sẵn & Việc cần làm ngay

### 15.1 Mẫu `src/config/balance.json` (sẵn dùng ngay khi khởi tạo project)
```json
{
  "schemaVersion": 1,
  "board": {
    "logicalWidth": 420,
    "logicalHeight": 620,
    "dangerLineY": 110,
    "dangerGraceSec": 1.2,
    "dangerHoldSec": 3.0,
    "dangerMaxSpeed": 0.65
  },
  "physics": {
    "engine": "matter",
    "fixedHz": 60,
    "maxSubSteps": 5,
    "gravityY": 1.6,
    "restitution": 0.18,
    "friction": 0.08,
    "frictionAir": 0.008,
    "slop": 0.01,
    "positionIterations": 10,
    "velocityIterations": 8,
    "enableSleeping": true
  },
  "magnet": {
    "enabled": true,
    "maxSurfaceGapPx": 6,
    "maxForce": 0.00035,
    "disableWhenMovingCountOver": 14
  },
  "spawn": {
    "dropCooldownSec": 0.45,
    "openingDropsCount": 3,
    "openingAllowedTiers": [1, 2],
    "weightsByTier": {
      "1": 40,
      "2": 30,
      "3": 18,
      "4": 9,
      "5": 3
    },
    "shuffleBagSize": 20
  },
  "combo": {
    "windowSec": 1.5,
    "maxMultiplier": 8
  },
  "fever": {
    "chargeBasePercent": 4,
    "chargeTierDivisor": 2,
    "durationSec": 10,
    "scoreMultiplier": 2
  },
  "economy": {
    "endGameScorePerCoin": 50,
    "endGameMinCoins": 5,
    "discoveryBonusByTier": {
      "6": 20,
      "7": 30,
      "8": 50,
      "9": 80,
      "10": 120,
      "11": 200
    },
    "powerUpPrices": {
      "shake": 60,
      "bomb": 100
    },
    "freeShakePerRun": 1,
    "maxRevivePerRun": 2,
    "reviveClearTopRatio": 0.4
  },
  "ads": {
    "skipInterstitialFirstRun": true
  }
}
```

### 15.2 Mẫu `docs/ASSETS_LICENSE.md` (sẵn dùng ngay khi khởi tạo project)
```markdown
# Assets & License Registry — Juicy Drop: Fever Merge

> Mọi hình ảnh, âm thanh và font chữ đóng gói trong bản build bắt buộc phải có 1 dòng khai báo quyền sử dụng thương mại tại đây trước khi nộp sàn.

| ID | Đường dẫn file | Loại | Nguồn / Công cụ tạo | Giấy phép thương mại | Ngày thêm | Ghi chú |
| :-: | :--- | :-: | :--- | :--- | :-: | :--- |
| F-01 | `public/assets/fonts/fredoka-subset.woff2` | Font | Google Fonts (Fredoka) | SIL Open Font License 1.1 (Commercial OK) | YYYY-MM-DD | Subset EN/RU/VI |
| S-01 | `public/assets/sprites/fruits-atlas.webp` | Sprite | *(Điền công cụ/tác giả)* | *(Xác nhận Commercial OK)* | YYYY-MM-DD | 11 quả 512px |
| B-01 | `public/assets/backgrounds/bg_morning.webp` | BG | *(Điền công cụ/tác giả)* | *(Xác nhận Commercial OK)* | YYYY-MM-DD | Nền sáng |
| A-01 | `public/assets/audio/bgm_main.ogg` | Audio | *(CC0 / Tự tạo)* | *(CC0 / Commercial OK)* | YYYY-MM-DD | Loop mượt |
```

### 15.3 Checklist triển khai thực tế (Đã chốt spec — Sẵn sàng code)
- [x] **Chốt tên game & bộ 11 trái cây tương phản màu** (mục 2.3: *Juicy Drop: Fever Merge*, 11 cấp không trùng màu liền kề).
- [x] **Chốt tiêu chí & thông số benchmark Matter.js vs Planck.js** (mục 3.2).
- [x] **Chốt nội dung Style Bible & Prompt Style-Lock** (mục 6.1).
- [x] **Chốt cấu trúc mẫu `balance.json` & `ASSETS_LICENSE.md`** (mục 15.1 & 15.2).
- [ ] **Bước thực thi 1:** Tạo thư mục dự án `/home/domixi/Downloads/Project/SOURCE/drop-merge-game` (copy sẵn `balance.json`, `ART_BIBLE.md`, `ASSETS_LICENSE.md`).
- [ ] **Bước thực thi 2:** Code **Phase 0** (hình tròn màu + số) chạy benchmark thực tế **Matter.js vs Planck.js** trên trình duyệt PC & điện thoại thật.
- [ ] **Bước thực thi 3:** Sinh thử **3 quả mẫu** (Blueberry, Orange, Mega Melon) + nền sáng + khung Hũ Gỗ Mật Ong để duyệt mắt (Visual Sign-off).
- [ ] **Bước thực thi 4:** Playtest với 3–5 người, tinh chỉnh `balance.json` rồi mới build full Phase 1 ➔ Phase 2 ➔ Nộp Yandex Games.
