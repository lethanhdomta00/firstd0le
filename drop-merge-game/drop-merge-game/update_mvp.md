# Đánh giá kế hoạch nâng cấp Juicy Drop: Fever Merge lên MVP

Ngày đánh giá: 05/12/2026. Đối tượng: file `juicy-drop-mvp-plan.md`.

## Kết luận

Khung kế hoạch tốt: ưu tiên rõ, có nghiệm thu từng mục, phạm vi gọn. Tuy nhiên **chưa ổn để bàn giao**. Có một số chỗ mâu thuẫn khiến tiêu chí nghiệm thu không thể đạt, và phần test còn thiếu khá nhiều.

## A. Mâu thuẫn làm tiêu chí nghiệm thu không thể đạt

1. **IAP không khớp với nền tảng.** Mục 7 loại trừ app native, nhưng P2-2 và phần Definition of Done (DoD) yêu cầu mua bằng tài khoản sandbox, Restore Purchase trên iOS, Google Play Billing. Những thứ này chỉ có khi đóng gói app, trên PWA thuần thì không test được. Cần chốt: hoặc đưa đóng gói Android (TWA) vào MVP, hoặc đổi nghiệm thu thành "cửa hàng hiển thị, chưa thu tiền".
2. **Điểm đặt quảng cáo số 4 (rương quà) không tồn tại.** P1-2 và P1-3 không định nghĩa rương, nhưng DoD yêu cầu 4 điểm đặt đều nhận thưởng. Hoặc thêm rương, hoặc giảm còn 3 điểm.
3. **Cooldown 30 phút xung đột với thiết kế.** Hồi sinh tối đa 1 lần/ván nhưng cooldown 30 phút khiến người chơi gần như không bao giờ hồi sinh được lần 2. Test "bấm xem ở cả 4 điểm" cũng vướng cooldown, nên cần cờ cấu hình rút ngắn cooldown ở môi trường test. Ngoài ra "nhân đôi xu cuối ván" chưa có nút nào trong màn Game Over (P0-2), và "mở khóa skin bằng quảng cáo" (P3-2) là điểm đặt thứ 5 chưa được tính.
4. **Thứ tự pháp lý sai.** Mục 8 nói phải có màn chọn tuổi và consent trước khi bật analytics và quảng cáo, nhưng P4-4 nằm ở M5, sau đăng nhập (M2) và quảng cáo (M3). Cần đưa màn chọn tuổi và consent lên M1/M2.
5. **Số xu/ván mâu thuẫn nội bộ.** Mục tiêu "5–7 ván mới mua được 1 vật phẩm" nhưng với 20 xu/ván thì Băng 70 xu chỉ cần 3,5 ván, còn nghiệm thu lại bảo 5 ván đủ mua Băng. Con số 20 xu/ván chỉ đến từ **một ván test duy nhất**, chưa đủ làm cơ sở. Điểm danh, nhiệm vụ và nhân đôi xu bằng quảng cáo cũng làm thay đổi bài toán này.
6. **Lỗi tham chiếu.** Mục 3 nói "đưa vào mục 8 (ngoài phạm vi)" nhưng đó là mục 7. M4 chứa P1-5 và P1-6 trong khi chúng thuộc nhóm P1. DoD thiếu nhiều hạng mục đã có nghiệm thu riêng: tutorial, âm thanh, mất mạng (P0-5), xóa tài khoản, màn chọn tuổi, cân bằng kinh tế.

## B. Lỗ hổng thiết kế dễ gây hậu quả thật

- **Xu và quyền "bỏ quảng cáo" đang tin vào client.** P0-3 lưu xu ở localStorage rồi đồng bộ lên cloud, còn cách gộp xu "lấy tổng cộng dồn" dễ bị cộng trùng khi đăng nhập nhiều thiết bị. Xu là tiền tệ tiêu được nên không gộp bằng max hay sum được. Nên để server là nguồn đúng (sổ giao dịch) và kiểm tra receipt phía server khi mua. Kế hoạch chưa nhắc tới receipt validation.
- **Múi giờ "0h giờ server" chưa xác định.** Nếu server chạy UTC thì reset lúc 7h sáng giờ Việt Nam. Cần chốt múi giờ (ví dụ Asia/Ho\_Chi\_Minh) cho điểm danh, nhiệm vụ và bảng xếp hạng tuần.
- **Chống gian lận chưa định lượng.** "Điểm tối đa hợp lý theo thời gian ván" chưa có công thức. Cần suy ra từ công thức tính điểm (combo x8, FEVER x2).
- **Độ tuổi.** Ngưỡng 13 tuổi theo COPPA, nhưng nếu thị trường mục tiêu là Việt Nam thì quy định bảo vệ dữ liệu cá nhân (Nghị định 13/2023 coi dưới 16 tuổi là trẻ em và yêu cầu cha mẹ đồng ý) có thể chặt hơn. Đây không phải tư vấn pháp lý, cần người có chuyên môn xác nhận. Tên hiển thị tự đặt trên bảng xếp hạng công khai cũng cần lọc từ ngữ.
- **P0-5 phụ thuộc P4-2.** "Offline chơi được" ở M1 nhưng service worker nằm ở M5, nên tải lại trang khi mất mạng sẽ không đạt ở M1.
- **Hồi sinh làm gì** (xóa hàng trên cùng? tặng bom?) chưa được định nghĩa nên không test được.

## C. Phần test: cần bổ sung để "test chuẩn"

### Tiêu chí mơ hồ cần số hóa

- **P0-1:** cho phép thả mỗi 150–250ms, nhưng nghiệm thu là 10 quả trong 2 giây (200ms/quả). Ở 250ms thì thả 10 quả mất 2,25 giây nên sẽ fail. Lỗi gốc xảy ra ở khoảng 170ms, nên cooldown phải nhỏ hơn rõ rệt. Cần yêu cầu tìm nguyên nhân gốc trước (cooldown, sự kiện pointer, hay vật lý) và test cả **cảm ứng thật**, không chỉ chuột.
- **P0-4:** vừa nói 60fps vừa nói "không dưới 50fps", hãy chọn một con số. Throttling trong DevTools không thay được máy thật, nên nêu rõ 1–2 thiết bị Android tầm trung chuẩn và 1 iPhone. Nghiệm thu chỉ có 2 kích thước màn hình dọc, trong khi yêu cầu có cả màn ngang. Test 5 phút quá ngắn để lộ rò rỉ bộ nhớ, nên cân nhắc khoảng 30 phút. Cần kiểm tra vật lý dùng bước thời gian cố định, nếu không kết quả sẽ khác nhau giữa màn 60Hz và 120Hz.
- **"Hiểu luật trong 60 giây"** với 3 người test chưa có tiêu chí đạt/trượt (ví dụ: cả 3 tự thả và hợp nhất được ít nhất 1 cặp trong 60 giây mà không cần hỏi).
- **"Không giật, không lag"** cần chỉ số cụ thể (frame time, số lần tụt khung).

### Thiếu hẳn hạ tầng test

- Chưa có ma trận trình duyệt/thiết bị (Chrome Android, Safari iOS, Firefox, desktop).
- Chưa có môi trường staging (Vercel preview) tách khỏi bản chính, và chưa có cách **giả lập thời gian server**. Các test "qua ngày hôm sau" và "thứ Hai 0h" không thể chờ 24 giờ hay 7 ngày thật.
- Chưa có bộ tài khoản test và dữ liệu mẫu cho bảng xếp hạng (cần ít nhất 2–3 tài khoản).
- Chưa có test tự động. Nên yêu cầu Playwright cho luồng bấm nhanh, game over, lưu local và đổi ngôn ngữ, cùng một bot chơi tự động cho test "10 ván liên tiếp".
- Mục 9 chỉ nói AI "tự kiểm tra". Nên yêu cầu bằng chứng cho mỗi item (ảnh chụp, log, video ngắn) và có bảng test case dạng ID / điều kiện / bước / kết quả mong đợi.

### Test âm tính còn thiếu

- **P1-4:** không có test gửi điểm giả (ví dụ 10⁹ điểm trong 5 giây phải bị từ chối).
- **P1-1 và P2-2:** không có test client sửa xu bằng tay thì server vẫn đúng.
- **P0-3:** localStorage bị tắt/đầy (Safari private), mở hai tab cùng lúc, xóa dữ liệu trình duyệt.
- **P4-4:** kiểm tra tab Network để chắc chắn **không có request analytics/quảng cáo nào** trước khi người chơi đồng ý, và xóa tài khoản thì xóa cả điểm trên bảng xếp hạng.
- **P4-1:** D30 không thể kiểm chứng lúc nghiệm thu, nên chỉ cần kiểm tra sự kiện và ID người dùng đủ để tính được retention.

## D. Nên chốt trước khi bàn giao

Thêm một mục "Quyết định cần chủ sản phẩm chốt", gồm:

- Nền tảng phát hành (web hay đóng gói app)
- Nhà cung cấp quảng cáo
- Backend (Firebase hay Supabase)
- Chế độ P3-1 (A hay B)
- Giá gói bỏ quảng cáo
- Múi giờ
- Thị trường mục tiêu
- Nội dung pháp lý

Hiện nhiều thứ đang giao cho AI tự chọn, trong khi chúng quyết định cả chi phí lẫn phạm vi test.
