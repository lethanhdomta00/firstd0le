# Art Bible — Juicy Drop: Fever Merge

> **Tiêu chuẩn:** Studio Casual (không hình tròn phẳng, không nền trơn, không khung kẻ thô). Mọi asset hình ảnh ở Phase 1+ phải bám sát 100% tài liệu này.

---

## 1. Phong cách tổng thể
- **Style:** *Glossy 2.5D Painted / Juicy Casual* (kiểu game top-chart di động — bề mặt bóng mịn mọng nước, màu sắc tươi sáng có độ khối rõ, dễ nhìn ngay ở kích thước nhỏ).
- **Working Title:** `Juicy Drop: Fever Merge` *(dự phòng: `Fruity Pop: Fever Drop`, `Melon Rush: Juicy Merge`)*.

## 2. Quy tắc Ánh sáng & Viền
- **Key Light:** cố định từ góc **trên-trái 45°**, có 1 đốm specular highlight bóng tròn mềm.
- **Rim Light:** ánh phản quang mỏng phía **dưới-phải** để tách quả khỏi nền và các quả khác.
- **Viền (Outline):** dùng màu **cùng tông đậm hơn 35–40%** (*colored soft outline*), **tuyệt đối KHÔNG dùng viền đen `#000000`** gây cứng và cũ.

## 3. Bộ 11 Trái Cây & Bảng Màu Tương Phản

| Cấp | Tên | Màu chủ đạo (Hex) | Đặc điểm nhận diện | Bán kính (px) |
| :-: | :--- | :-: | :--- | :-: |
| 1 | **Blueberry** 🫐 | `#4263EB` | Xanh lam tím, cuống sao nhỏ trên đỉnh | 18 |
| 2 | **Cherry** 🍒 | `#E03131` | Đỏ ruby bóng, cuống xanh cong nổi bật | 24 |
| 3 | **Kiwi** 🥝 | `#5C940D` | Xanh rêu đậm, điểm vân lát xanh tươi + hạt | 32 |
| 4 | **Lemon** 🍋 | `#FFE066` | Vàng chanh rực, 2 chóp bầu dục nhẹ | 40 |
| 5 | **Plum** 🟣 | `#9C36B5` | Tím mận bóng, ánh phấn dịu + lá nhỏ | 50 |
| 6 | **Orange** 🍊 | `#F76707` | Cam rực, vân vỏ sần nhẹ + 1 lá xanh | 62 |
| 7 | **Peach** 🍑 | `#FF87AB` | Hồng đào phấn, rãnh đỉnh mềm + 2 lá | 75 |
| 8 | **Green Pear** 🍐 | `#69DB7C` | Xanh cốm ngọc tươi, má ửng nhẹ + cuống gỗ | 88 |
| 9 | **Pineapple** 🍍 | `#FAB005` | Vàng mật ong vân mắt lưới + vương miện lá | 104 |
| 10 | **Coconut** 🥥 | `#8D5524` | Vỏ nâu sôcôla + viền trắng sữa tương phản | 122 |
| 11 | **Mega Melon** 🍉 | `#2B8A3E` | Xanh dưa hấu sọc đậm + viền hồng đỏ lấp lánh | 142 |

## 4. Quy tắc Khuôn mặt (vẽ bằng `FaceLayer.ts` — KHÔNG bake lên Sprite)
- Sprite trái cây xuất ra là **trái cây sạch không có mắt/miệng** (để khi quả lăn tròn, khuôn mặt trên Canvas vẫn luôn thẳng đứng và chớp/liếc được).
- Tỉ lệ mắt: ~11–13% đường kính quả, có 1 chấm sáng nhỏ trong tròng mắt, má hồng phấn opacity `0.35`.
- 4 trạng thái:
  - `idle`: cười mỉm + chớp mắt ngẫu nhiên.
  - `aiming`: mắt liếc theo hướng chuột/ngón tay.
  - `happy`: mắt cong/sao khi vừa merge hoặc Fever.
  - `panic`: mắt mở to + giọt mồ hôi khi sát vạch đỏ.

## 5. Quy tắc Hình nền & Khung hộp
- **Nền Sáng (`bg_morning.webp`):** Vườn trái cây nắng ấm pastel (`#FFF4E6` → `#FFE8CC`), làm mờ nhẹ (`blur 3–4px`) + vignette dịu phía sau hộp chơi.
- **Nền Hoàng hôn (`bg_sunset.webp`):** Cam đào vàng dịu (`#FFD8A8` → `#FFA94D`), ánh bokeh ấm bay chậm.
- **Nền Đêm sao (`bg_night.webp`):** Tím lam sâu (`#2B2D6E` → `#4C3F91`), sao nhỏ nhấp nháy + tia sáng vàng khi Fever.
- **Khung Hũ Gỗ Mật Ong (`frame_honey_wood`):** Thành gỗ bo tròn dày `14px` màu mật ong (`#D9822B` / `#F3B562`), viền nổi bevel sáng ở mép trên, bóng đổ mềm xuống nền, phủ 1 vệt phản quang kính chéo opacity `0.12` ở mặt trước.

## 6. Template Prompt Style-Lock (AI Sprite Generation)
```text
Single glossy 2.5D hand-painted [FRUIT_NAME], cute casual mobile game asset style, juicy vibrant colors, plump spherical silhouette fitting inside a circle, soft top-left studio lighting with clean glossy specular highlight, subtle warm rim light, smooth colored soft outline (no black outline), NO face, NO eyes, centered composition, pure solid transparent/white isolated background, crisp edges, ultra clean vector-like shading, 512x512
```
- **Negative Prompt:** `face, eyes, mouth, text, watermark, multiple fruits, cropped, drop shadow on floor, noisy texture, photorealistic, harsh black outline, jagged edges`
- **Kiểm tra đồng bộ trước khi sản xuất hàng loạt:** Bắt buộc tạo thử **3 quả đại diện** (**Blueberry cấp 1**, **Orange cấp 6**, **Mega Melon cấp 11**), đặt cạnh nhau trên nền `#FFF4E6` kiểm tra độ dày viền, góc sáng, độ bão hòa màu khớp 100% rồi mới sinh 8 quả còn lại.

