# Kế hoạch nâng cấp Juicy Drop: Fever Merge lên MVP

> **Mục đích tài liệu:** Bản kế hoạch này để bàn giao cho AI khác thực hiện. AI thực hiện đọc toàn bộ tài liệu trước khi bắt tay vào code, kiểm tra mã nguồn hiện tại, rồi triển khai theo đúng thứ tự ưu tiên và tiêu chí nghiệm thu dưới đây. Không tự ý thêm tính năng ngoài phạm vi MVP.
>
> **Ngôn ngữ tài liệu:** Tiếng Việt. Code, tên biến, comment trong code dùng tiếng Anh.

---

## 1. Bối cảnh sản phẩm

### 1.1. Sản phẩm hiện tại

- **Tên game:** Juicy Drop: Fever Merge
- **Thể loại:** Game hợp nhất trái cây kiểu Suika, chơi trên trình duyệt web
- **URL hiện tại:** `https://firstd0le.vercel.app/games/juicy-drop/index.html`
- **Hosting:** Vercel

### 1.2. Tính năng đã có (kết quả test thực tế ngày 05/12/2026)

- Chuỗi tiến hóa 11 cấp trái cây: Việt Quất → Cherry → Kiwi → Chanh → Mận → Cam → Đào → Dừa → Dứa → Dưa Hấu → cấp cuối.
- Cơ chế Combo: hợp nhất liên tiếp trong 1,5 giây, tối đa x8.
- Cơ chế FEVER: đầy thanh FEVER được x2 điểm trong 10 giây và 1 Wild Orb. Khi vào FEVER, nền game chuyển tông tối/đêm.
- Vật phẩm: Bom 100 xu, Nâng 80 xu, Băng 70 xu, Wild 120 xu.
- Nút "Lắc hũ FREE" (sau khi dùng đổi thành "Lắc hũ 🎬AD"), nút "?" mở bảng hướng dẫn, nút "🏆 Top" mở bảng xếp hạng.
- Chế độ Offline/Classic, tên người chơi tự sinh (ví dụ: "JuicyCitrus34"), không cần đăng nhập.
- Kết quả một ván test: ~55 quả đã thả, điểm cao nhất 1.062, quả lớn nhất tạo được là Cam, kích hoạt FEVER x2 và Combo x6, một lần cộng +384 điểm, kiếm được 20 xu.

### 1.3. Vấn đề đã phát hiện (bắt buộc xử lý ở MVP)

1. **Lỗi bấm nhanh:** Bấm chuột liên tục cách nhau ~0,17 giây thì không phải lần nào cũng thả được quả. Bấm cách nhau ~1 giây thì hoạt động bình thường.
2. **Bảng xếp hạng trống:** Hiển thị "Chưa có ván đấu nào được lưu", chưa có dữ liệu thật.
3. **Không lưu tiến trình:** Không có tài khoản, thoát trang là mất kỷ lục, xu, vật phẩm.
4. **Chưa có âm thanh** (cần xác nhận lại trong mã nguồn; nếu đã có thì kiểm tra đầy đủ).
5. **Chế độ Online chưa được kiểm chứng** — AI thực hiện cần kiểm tra trạng thái thực tế của chế độ này trong mã nguồn trước khi quyết định giữ hay tạm ẩn ở MVP.

### 1.4. Giả định cần xác nhận trước khi làm

- AI thực hiện tự kiểm tra mã nguồn để xác định: ngôn ngữ/framework đang dùng, cấu trúc thư mục, cách deploy lên Vercel, có backend/database hay chưa.
- Nếu chưa có backend: chọn giải pháp tối giản cho MVP (ví dụ: Firebase hoặc Supabase) và ghi rõ lựa chọn cùng lý do vào đầu quá trình thực hiện. Không tự ý chọn backend nặng, tốn chi phí.
- Mọi key, secret, cấu hình quảng cáo/thanh toán phải qua biến môi trường. Tuyệt đối không hardcode vào mã nguồn.

---

## 2. Mục tiêu của MVP

Sản phẩm đạt MVP khi thỏa **đồng thời** tất cả các điều sau:

1. **Chơi được:** Người chơi mới hiểu luật trong 60 giây, chơi 10 ván liên tiếp không gặp lỗi chặn (blocker), đạt 60fps trên điện thoại tầm trung.
2. **Giữ được:** Có lý do để quay lại ngày hôm sau (điểm danh, nhiệm vụ ngày, bảng xếp hạng).
3. **Kiếm được tiền (khung):** Có ít nhất một kênh doanh thu hoạt động được (quảng cáo xem để nhận thưởng) và khung mua hàng trong ứng dụng (IAP) đã tích hợp xong ở mức sandbox/test.
4. **Đo được:** Mọi hành vi quan trọng đều được ghi lại bằng analytics để đánh giá retention và funnel.
5. **Phát hành được:** Cài đặt được dưới dạng PWA trên điện thoại, chơi offline được chế độ Classic.

## 3. Nguyên tắc phạm vi MVP

- Ưu tiên theo thứ tự: P0 (bắt buộc) → P1 (giữ chân) → P2 (kiếm tiền) → P3 (nội dung) → P4 (phát hành & đo lường).
- Chỉ làm những gì phục vụ trực tiếp 5 mục tiêu ở mục 2.
- Mọi tính năng không phục vụ 5 mục tiêu trên đều đưa vào mục 8 (ngoài phạm vi MVP), không làm ở giai đoạn này.
- Không viết lại toàn bộ game. Giữ nguyên kiến trúc và gameplay hiện có, chỉ sửa/thêm theo danh sách dưới đây, trừ khi có lý do kỹ thuật bắt buộc và đã ghi rõ.

---

## 4. Danh sách công việc chi tiết

### P0 — Bắt buộc: sửa lỗi và nền tảng

#### P0-1. Sửa lỗi bấm nhanh không thả được quả

- **Vấn đề:** Bấm chuột liên tục cách nhau ~0,17 giây thì có lần không thả quả.
- **Yêu cầu:**
  - Hàng đợi thao tác (input queue): mọi lần bấm hợp lệ đều được xử lý theo thứ tự, không bỏ lệnh.
  - Giới hạn tốc độ thả tối thiểu phải đủ nhanh cho người chơi bấm liên tục (đề xuất: cho phép thả mỗi 150–250ms, test thực tế để chọn số phù hợp với nhịp rơi của quả).
  - Quả đang rơi chưa chạm hũ thì lần bấm tiếp theo vẫn được xếp hàng, không bị nuốt lệnh.
- **Nghiệm thu:** Bấm 10 lần liên tiếp trong 2 giây, cả 10 quả đều rơi xuống hũ theo đúng vị trí bấm. Test lặp lại 5 lần, không lỗi.

#### P0-2. Hoàn thiện luồng kết thúc ván (Game Over)

- **Yêu cầu:**
  - Khi trái cây tràn khỏi hũ: dừng game, hiển thị màn hình kết thúc với: điểm ván này, kỷ lục cá nhân, số xu kiếm được trong ván, số quả đã hợp nhất.
  - Các nút: "Chơi lại" (vào ván mới ngay), "Xem quảng cáo để hồi sinh 1 lần" (chỉ hiển thị khi đã tích hợp quảng cáo ở P2-1, trước đó ẩn nút này), "Về màn hình chính".
  - Hiệu ứng kết thúc rõ ràng (ví dụ: rung nhẹ, âm thanh), không để người chơi bối rối không biết ván đã hết.
- **Nghiệm thu:** Chơi tới khi tràn hũ, màn hình kết thúc hiển thị đầy đủ thông tin, nút "Chơi lại" hoạt động, không kẹt màn hình.

#### P0-3. Lưu tiến trình cục bộ (Local Save)

- **Yêu cầu:**
  - Lưu vào localStorage: kỷ lục điểm cao nhất, tổng xu, tổng số ván đã chơi, số quả lớn nhất từng tạo, cài đặt âm thanh, ngôn ngữ, tên người chơi.
  - Load lại khi mở trang: kỷ lục và xu còn nguyên sau khi tải lại trang hoặc đóng/mở trình duyệt.
  - Có cơ chế đồng bộ lên tài khoản sau khi đăng nhập (xem P1-1): dữ liệu local được đẩy lên cloud, lấy giá trị cao hơn khi có xung đột (kỷ lục lấy max, xu lấy tổng đã cộng dồn, không ghi đè làm mất).
- **Nghiệm thu:** Chơi 1 ván được 500 điểm, tải lại trang, kỷ lục vẫn là 500, xu không mất.

#### P0-4. Hiệu năng và responsive

- **Yêu cầu:**
  - Đạt 60fps khi chơi trên điện thoại Android tầm trung (test bằng Chrome DevTools với CPU throttling 4x, không tụt dưới 50fps trong lúc nhiều quả đang lăn).
  - Layout vừa màn hình dọc và ngang, không tràn, không cắt nút.
  - Nút bấm cảm ứng tối thiểu 44x44px. Vùng thả quả đủ rộng để chơi bằng ngón tay.
  - Tài nguyên hình ảnh nén tối ưu, tổng dung lượng tải lần đầu dưới 5MB (không tính quảng cáo).
- **Nghiệm thu:** Chơi 5 phút liên tục trên mobile, không giật, không lag, không vỡ layout ở 2 kích thước màn hình (390x844 và 768x1024).

#### P0-5. Xử lý lỗi tải và mất mạng

- **Yêu cầu:** Nếu tài nguyên (ảnh, âm thanh, script) tải lỗi hoặc mất mạng giữa chừng, game không trắng trang, hiển thị thông báo rõ ràng và cho chơi tiếp chế độ Offline/Classic.
- **Nghiệm thu:** Chặn mạng giữa ván, game vẫn chơi được, không crash.

---

### P1 — Giữ chân người chơi

#### P1-1. Tài khoản tối giản và lưu đám mây

- **Yêu cầu:**
  - Đăng nhập bằng Google (ưu tiên số 1). Thêm Apple và Facebook chỉ khi chi phí thấp, không bắt buộc ở MVP.
  - Người chơi chưa đăng nhập vẫn chơi được dưới dạng khách (Guest) với ID lưu local.
  - Khi khách đăng nhập lần đầu: dữ liệu local (kỷ lục, xu) được đồng bộ lên tài khoản, không mất.
  - Trang cá nhân tối giản: tên hiển thị (cho phép đổi 1 lần miễn phí), avatar mặc định theo trái cây, kỷ lục, tổng số ván.
  - Nút đăng xuất rõ ràng.
- **Nghiệm thu:** Chơi khách được 1.000 điểm, đăng nhập Google, kỷ lục 1.000 còn nguyên trên tài khoản. Đăng xuất, đăng nhập lại, dữ liệu còn.

#### P1-2. Điểm danh hằng ngày

- **Yêu cầu:**
  - Mỗi ngày vào game nhận 1 phần quà, 7 ngày liên tiếp quà tăng dần (ngày 7 quà lớn).
  - Quà: xu, vật phẩm, hoặc lượt lắc hũ miễn phí. Ghi rõ bảng quà 7 ngày trong code và hiển thị trong game.
  - Mất chuỗi thì tính lại từ ngày 1. Hiển thị số ngày liên tiếp hiện tại.
  - Chống gian lận giờ hệ thống ở mức cơ bản: đối chiếu ngày theo giờ server (lấy từ backend), không tin hoàn toàn vào đồng hồ máy người chơi.
- **Nghiệm thu:** Điểm danh ngày 1 nhận quà, qua ngày hôm sau (theo giờ server) nhận quà ngày 2. Đổi giờ máy không nhận được quà sớm.

#### P1-3. Nhiệm vụ ngày (Daily Quest)

- **Yêu cầu:** Mỗi ngày có 3 nhiệm vụ đơn giản, tự động làm mới lúc 0h (giờ server). Ví dụ:
  - Chơi 3 ván.
  - Đạt Combo x4 trong 1 ván.
  - Hợp nhất 1 quả Cam trở lên.
- **Yêu cầu thêm:** Mỗi nhiệm vụ thưởng xu, hiển thị tiến độ theo thời gian thực, có nút "Nhận thưởng" khi hoàn thành.
- **Nghiệm thu:** Hoàn thành 1 nhiệm vụ, nhận đúng số xu đã cấu hình, nhiệm vụ mới xuất hiện ngày hôm sau.

#### P1-4. Bảng xếp hạng thật

- **Yêu cầu:**
  - 2 bảng: "Tuần này" (tính lại mỗi thứ Hai 0h giờ server) và "Mọi thời đại".
  - Top 100, hiển thị: hạng, tên, điểm cao nhất, avatar.
  - Vị trí của người chơi hiện tại luôn hiển thị (kể cả khi ngoài top 100).
  - Điểm chỉ được ghi nhận khi ván kết thúc hợp lệ (chơi đủ ván, không dùng tool can thiệp — kiểm tra cơ bản phía server: điểm tối đa hợp lý theo thời gian ván, tần suất gửi điểm).
  - Nút "🏆 Top" hiện có phải mở bảng này, không còn trạng thái trống.
- **Nghiệm thu:** Chơi 1 ván 1.200 điểm, điểm xuất hiện trên cả 2 bảng. 2 tài khoản khác nhau có thứ hạng đúng theo điểm.

#### P1-5. Hướng dẫn tương tác cho người mới (Tutorial)

- **Yêu cầu:**
  - Lần đầu chơi: hướng dẫn 3 bước ngay trong ván đầu tiên (kéo/di chuyển để chọn vị trí → bấm để thả → hai quả giống nhau sẽ hợp nhất).
  - Người chơi làm theo từng bước thì hướng dẫn biến mất, không chặn chơi.
  - Nút "Bỏ qua" luôn hiển thị. Nút "?" hiện có giữ nguyên để xem lại hướng dẫn và công dụng vật phẩm.
  - Người chơi mới phải hiểu luật trong 60 giây (kiểm chứng bằng test với 3 người chưa từng chơi).
- **Nghiệm thu:** Mở game lần đầu ở trình duyệt sạch, tutorial xuất hiện, làm theo 3 bước xong thì chơi bình thường, tải lại trang không hiện lại tutorial.

#### P1-6. Âm thanh

- **Yêu cầu:**
  - Nhạc nền nhẹ, lặp lại, có nút bật/tắt trong game và trong cài đặt.
  - Hiệu ứng âm thanh: thả quả, hợp nhất (âm cao dần theo cấp quả), Combo, kích hoạt FEVER, kết thúc ván, nhận thưởng.
  - Tôn trọng chế độ im lặng của trình duyệt/thiết bị (không tự phát nhạc khi trình duyệt đang mute).
  - Âm thanh tải lười (lazy-load), không làm chậm lần tải đầu.
- **Nghiệm thu:** Chơi 1 ván nghe đủ hiệu ứng ở các sự kiện trên, tắt nhạc thì im hoàn toàn, tải lại trang vẫn nhớ cài đặt.

---

### P2 — Kiếm tiền (khung MVP)

#### P2-1. Quảng cáo xem để nhận thưởng (Rewarded Ads)

- **Yêu cầu:**
  - Các điểm đặt quảng cáo thưởng:
    1. Hồi sinh 1 lần sau khi thua (mỗi ván tối đa 1 lần).
    2. Nhân đôi xu nhận được cuối ván.
    3. Lắc hũ miễn phí thêm 1 lượt (nút "Lắc hũ 🎬AD" hiện có).
    4. Mở rương quà (nếu có rương ở P1-2/P1-3).
  - Giới hạn tần suất: mỗi điểm đặt có cooldown tối thiểu 30 phút, tránh người chơi xem quảng cáo liên tục để farm.
  - Tách lớp quảng cáo (Ads abstraction layer): gameplay gọi hàm chung (ví dụ: `showRewardedAd(placement)`), không gọi trực tiếp SDK trong code game. Sau này đổi nhà cung cấp quảng cáo chỉ sửa 1 file.
  - Lựa chọn SDK theo nền tảng phát hành:
    - Nếu phát hành web: dùng quảng cáo H5 (ví dụ: AdSense for Games hoặc SDK của nền tảng phát hành như Poki/CrazyGames nếu đăng game lên đó).
    - Nếu đóng gói app mobile: dùng AdMob.
    - Ghi rõ lựa chọn vào đầu quá trình thực hiện và thống nhất với chủ sản phẩm trước khi tích hợp.
  - Trường hợp quảng cáo tải lỗi hoặc không có quảng cáo: báo "Hiện chưa có quảng cáo, thử lại sau" và không trừ lượt của người chơi.
- **Nghiệm thu:** Bấm xem quảng cáo ở cả 4 điểm đặt, xem xong nhận đúng thưởng. Tắt mạng, bấm xem quảng cáo thì báo lỗi lịch sự, không mất lượt.

#### P2-2. Mua hàng trong ứng dụng (IAP) — khung tích hợp

- **Yêu cầu:**
  - 3 gói xu (nhỏ / vừa / lớn) với giá tăng dần và ưu đãi tăng theo gói.
  - 1 gói "Bỏ quảng cáo vĩnh viễn" (giá đề xuất: tương đương 3–5 USD, chốt với chủ sản phẩm trước khi cấu hình).
  - Cửa hàng hiển thị giá theo tiền tệ địa phương của người chơi.
  - Tích hợp mua hàng qua store khi đóng gói app (Google Play Billing / App Store StoreKit). Trên web thuần: hiển thị cửa hàng nhưng ghi rõ phương thức thanh toán sẽ tích hợp theo thị trường mục tiêu (đề xuất thị trường Việt Nam: Momo, ZaloPay, VietQR) — không tự ý tích hợp cổng thanh toán khi chưa có tài khoản merchant.
  - Khôi phục giao dịch đã mua (Restore Purchase) bắt buộc có trên iOS.
  - Sau khi mua: xu cộng ngay, gói bỏ quảng cáo có hiệu lực ngay và được lưu trên tài khoản (không chỉ local).
- **Nghiệm thu:** Mua gói xu bằng tài khoản test/sandbox, xu cộng đúng số, tải lại trang vẫn còn. Mua gói bỏ quảng cáo, quảng cáo không còn hiển thị. Test khôi phục giao dịch thành công.

#### P2-3. Cân bằng kinh tế (Economy Tuning)

- **Yêu cầu:**
  - Lập 1 bảng cân bằng kinh tế trong file riêng (ví dụ: `docs/economy.md`), ghi rõ:
    - Số xu trung bình người chơi kiếm được mỗi ván (dựa trên dữ liệu test: ~20 xu/ván ở mức chơi trung bình).
    - Giá vật phẩm hiện tại: Bom 100 xu, Nâng 80 xu, Băng 70 xu, Wild 120 xu — đánh giá lại theo số xu/ván, điều chỉnh sao cho người chơi free phải chơi khoảng 5–7 ván mới mua được 1 vật phẩm (đủ "thèm", không quá dễ, không quá nản).
    - Tỷ lệ rơi xu, thưởng nhiệm vụ, thưởng điểm danh theo ngày.
    - Giá gói xu quy đổi ra tiền thật.
  - Mọi con số kinh tế (giá, thưởng, tỷ lệ) phải nằm trong 1 file cấu hình duy nhất, không rải rác trong code gameplay. Muốn chỉnh giá chỉ sửa 1 file.
- **Nghiệm thu:** Chơi 5 ván trung bình, tổng xu đủ mua 1 vật phẩm rẻ nhất (Băng 70 xu) nhưng chưa đủ mua vật phẩm đắt nhất (Wild 120 xu). File cấu hình chứa toàn bộ số liệu kinh tế.

---

### P3 — Nội dung và chiều sâu (giới hạn ở MVP)

#### P3-1. Thêm 1 chế độ chơi (chọn 1 trong 2, không làm cả 2)

- **Lựa chọn A — Chế độ tính giờ 60 giây:** Trong 60 giây, thả và hợp nhất càng nhiều càng tốt, hết giờ tính điểm. Phù hợp chơi nhanh.
- **Lựa chọn B — Thử thách ngày:** Mỗi ngày 1 màn với seed cố định (thứ tự quả rơi giống nhau cho mọi người chơi), có bảng xếp hạng riêng theo ngày.
- **Yêu cầu:** Chủ sản phẩm chọn 1 chế độ trước khi làm. Chế độ mới dùng chung vật lý và vật phẩm với Classic, không làm vật lý riêng.
- **Nghiệm thu:** Chơi được chế độ mới từ đầu tới cuối, điểm được ghi nhận đúng bảng xếp hạng tương ứng.

#### P3-2. Khung skin (tối giản)

- **Yêu cầu:**
  - 1 bộ skin trái cây thay thế (ví dụ: bộ "Mặt cười khác" hoặc bộ theo mùa) và 2 màu hũ tùy chọn.
  - Mở khóa bằng xu hoặc xem quảng cáo. Skin chỉ đổi hình ảnh, không đổi chỉ số gameplay.
  - Xây dựng theo dạng khung (skin system): thêm skin mới sau này chỉ cần thêm file ảnh + 1 dòng cấu hình, không sửa code gameplay.
- **Nghiệm thu:** Đổi skin, vào ván mới thấy skin mới áp dụng. Skin khóa thì không chọn được, bấm vào hiển thị cách mở khóa.

---

### P4 — Phát hành, đo lường và pháp lý

#### P4-1. Analytics (đo lường)

- **Yêu cầu:** Gắn analytics và ghi lại tối thiểu các sự kiện sau:
  - `game_start`, `game_over` (kèm điểm, thời lượng ván, số quả đã thả, quả lớn nhất).
  - `fever_triggered`, `combo_max` (combo cao nhất trong ván).
  - `item_used` (loại vật phẩm), `ad_watched` (vị trí đặt quảng cáo), `purchase` (gói, giá trị).
  - `tutorial_completed` / `tutorial_skipped`, `daily_reward_claimed`, `quest_completed`.
  - Tính được các chỉ số: Retention D1/D7/D30, số ván trung bình/người/ngày, tỷ lệ hoàn thành tutorial, tỷ lệ xem quảng cáo, tỷ lệ mua hàng.
- **Nghiệm thu:** Chơi 1 ván đầy đủ, kiểm tra dashboard analytics thấy đủ các sự kiện trên với đúng dữ liệu.

#### P4-2. PWA (cài đặt được trên điện thoại)

- **Yêu cầu:**
  - Manifest đầy đủ: tên, icon 192x192 và 512x512, màu nền, chế độ hiển thị.
  - Service Worker cache tài nguyên game để chơi offline chế độ Classic.
  - Hiển thị nút/hướng dẫn "Cài đặt" khi trình duyệt hỗ trợ.
  - Cập nhật phiên bản: khi có bản mới, người chơi được báo và tải lại, không kẹt bản cũ.
- **Nghiệm thu:** Mở bằng Chrome trên Android, trình duyệt đề xuất cài đặt, cài xong mở từ màn hình chính chơi được offline.

#### P4-3. Đa ngôn ngữ (i18n)

- **Yêu cầu:**
  - 2 ngôn ngữ ở MVP: Tiếng Việt và Tiếng Anh.
  - Toàn bộ text trong game (nút, hướng dẫn, thông báo, vật phẩm) đi qua file ngôn ngữ, không hardcode text trong code.
  - Ngôn ngữ mặc định theo trình duyệt, cho phép đổi trong cài đặt và nhớ lựa chọn.
  - Thêm ngôn ngữ mới sau này chỉ cần thêm 1 file dịch.
- **Nghiệm thu:** Đổi sang tiếng Anh, toàn bộ giao diện chuyển sang tiếng Anh, không còn chữ Việt sót. Tải lại trang vẫn giữ tiếng Anh.

#### P4-4. Pháp lý tối thiểu

- **Yêu cầu:**
  - Trang "Chính sách bảo mật" và "Điều khoản sử dụng" truy cập được từ trong game (nội dung do chủ sản phẩm cung cấp hoặc soạn thảo, AI thực hiện chỉ tạo trang và gắn link).
  - Màn hình chọn độ tuổi khi mở game lần đầu (dưới 13 / 13–17 / 18+). Người chơi dưới 13 tuổi không được thu thập dữ liệu cá nhân và không hiển thị quảng cáo cá nhân hóa.
  - Tuân thủ cơ bản GDPR/COPPA ở mức: có nút xóa tài khoản và xóa dữ liệu, có đồng ý (consent) trước khi bật analytics/quảng cáo cá nhân hóa.
- **Nghiệm thu:** Mở game lần đầu thấy màn hình chọn tuổi, 2 trang pháp lý mở được, tài khoản test xóa được và dữ liệu bị xóa.

---

## 5. Thứ tự thực hiện đề xuất (Milestones)

| Milestone | Nội dung | Kết quả bàn giao |
|---|---|---|
| M1 — Nền tảng | P0-1, P0-2, P0-3, P0-4, P0-5 | Game chơi mượt, không lỗi chặn, có lưu local và màn hình kết thúc đầy đủ |
| M2 — Giữ chân | P1-1, P1-2, P1-3, P1-4 | Có tài khoản, điểm danh, nhiệm vụ ngày, bảng xếp hạng thật |
| M3 — Kiếm tiền | P2-1, P2-2, P2-3 | Quảng cáo thưởng và IAP chạy được ở môi trường test, bảng kinh tế hoàn chỉnh |
| M4 — Nội dung | P3-1, P3-2, P1-5, P1-6 | Thêm 1 chế độ chơi, khung skin, tutorial, âm thanh |
| M5 — Phát hành | P4-1, P4-2, P4-3, P4-4 | Analytics đầy đủ, PWA cài được, 2 ngôn ngữ, trang pháp lý |

- Mỗi milestone kết thúc phải có 1 bản build chơi được từ đầu tới cuối để chủ sản phẩm test.
- Không bắt đầu milestone sau khi milestone trước chưa đạt tiêu chí nghiệm thu của nó.

## 6. Tiêu chí nghiệm thu tổng thể (Definition of Done cho MVP)

MVP được coi là đạt khi tất cả các điểm sau đều đúng:

- [ ] Chơi 10 ván liên tiếp không lỗi, không crash, không kẹt màn hình.
- [ ] Bấm nhanh 10 lần trong 2 giây, cả 10 quả đều rơi.
- [ ] Ván kết thúc hiển thị đúng điểm, kỷ lục, xu; nút "Chơi lại" hoạt động.
- [ ] Tải lại trang không mất kỷ lục và xu.
- [ ] Đăng nhập Google được, dữ liệu khách được đồng bộ lên tài khoản.
- [ ] Điểm danh và nhiệm vụ ngày hoạt động đúng theo giờ server.
- [ ] Bảng xếp hạng tuần và mọi thời đại hiển thị đúng thứ hạng.
- [ ] Xem quảng cáo thưởng ở 4 điểm đặt đều nhận đúng thưởng (môi trường test).
- [ ] Mua gói xu bằng tài khoản sandbox, xu cộng đúng; gói bỏ quảng cáo có hiệu lực.
- [ ] Chơi được chế độ mới (tính giờ hoặc thử thách ngày).
- [ ] Analytics ghi đủ sự kiện, xem được Retention D1 trên dashboard.
- [ ] Cài được PWA trên Android, chơi offline được chế độ Classic.
- [ ] Đổi sang tiếng Anh, toàn bộ giao diện chuyển ngôn ngữ.
- [ ] Đạt 60fps trên điện thoại tầm trung, không vỡ layout ở màn hình dọc và ngang.
- [ ] Trang Chính sách bảo mật và Điều khoản sử dụng mở được từ trong game.

## 7. Ngoài phạm vi MVP (làm sau, không làm ở giai đoạn này)

- PvP thời gian thực, thách đấu bạn bè, bảng bạn bè, chat trong game.
- Battle Pass, mùa giải, hệ thống clan/guild.
- Nhiều chế độ chơi phức tạp, nhiều bộ skin, cửa hàng vật phẩm mở rộng.
- Tính năng xã hội: chia sẻ điểm lên mạng xã hội, mời bạn nhận thưởng.
- Phiên bản iOS/Android native (trước mắt chỉ làm PWA + web, đóng gói store sau khi MVP được kiểm chứng).

## 8. Rủi ro và lưu ý cho bên thực hiện

1. **Thể loại Suika có rất nhiều bản clone.** Điểm khác biệt của game là Combo và FEVER — khi làm thêm tính năng, ưu tiên làm nổi bật 2 cơ chế này thay vì sao chép tính năng của game khác.
2. **Chọn SDK quảng cáo sớm.** Quảng cáo trên web và trên app mobile dùng SDK khác nhau. Quyết định nền tảng phát hành chính trước khi tích hợp P2-1 để tránh làm lại.
3. **Cân bằng kinh tế quyết định doanh thu.** Không chỉnh giá vật phẩm và thưởng theo cảm tính. Mọi thay đổi phải cập nhật vào file `docs/economy.md` và test lại hành vi người chơi free.
4. **Chống gian lận tối thiểu ở MVP:** Kiểm tra điểm phía server ở mức cơ bản (điểm tối đa hợp lý theo thời lượng ván). Chống gian lận nâng cao để sau MVP.
5. **Không thu thập dữ liệu trẻ em dưới 13 tuổi** và phải có màn hình chọn tuổi trước khi bật analytics/quảng cáo.
6. **Mọi thay đổi về giá tiền, tỷ lệ quảng cáo, phần thưởng** phải được chủ sản phẩm xác nhận trước khi đưa lên bản chính thức.

---

## 9. Cách bàn giao

- AI thực hiện làm theo từng Milestone (mục 5), mỗi work item (P0-1, P1-2...) làm xong phải tự kiểm tra theo tiêu chí nghiệm thu của item đó rồi mới chuyển sang item tiếp theo.
- Mỗi milestone bàn giao gồm: code đã merge, bản build chạy được, danh sách file thay đổi, ghi chú những gì đã test và kết quả test.
- Nếu trong quá trình làm phát hiện yêu cầu nào không khả thi với mã nguồn hiện tại, báo lại cho chủ sản phẩm kèm phương án thay thế, không tự ý cắt tính năng.
