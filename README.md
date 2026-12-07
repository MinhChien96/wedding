# 💌 Thiệp cưới online Chiến & Xim

Thiệp cưới online một cột kiểu điện thoại (React + Vite), dùng chung cho nhà trai và nhà gái. Có trang quản trị để sửa mọi thứ trên thiệp, xem khách xác nhận tham dự và gửi thiệp riêng cho từng khách. Dữ liệu lưu ở Firebase Realtime Database, deploy trên Vercel.

## Thiệp (trang khách mở)

- **Bì thư mở đầu**: "Thân gửi <tên khách>", chạm để mở (lần chạm này cũng bật nhạc nền).
- **Bìa**: tên cô dâu chú rể, ảnh cưới trong khung vòm (tự đổi qua các ảnh album), ngày cưới, tên khách.
- **Lời mời**: chữ Hỷ, bố mẹ hai họ, tên cô dâu chú rể, tên khách, tiệc của khách (giờ | thứ – ngày – tháng | năm, âm lịch tự tính, nơi tổ chức, nút Chỉ đường, Xác nhận tham dự, Lưu vào lịch).
  Hai nhà tổ chức tiệc khác giờ, khác nơi: link khách nhà trai / nhà gái chỉ ghi tiệc bên đó; link chung ghi đủ tiệc của cả hai nhà.
- **Save the Date** (ảnh + lịch tháng có tim ở các ngày cưới), **đếm ngược**, **lịch trình ngày cưới**.
- **Album**: lưới 2 cột đều nhau, ảnh thường khung dọc 3:4, ảnh "to" chiếm cả hàng (4:5). Ảnh lẻ cuối nhóm tự thành ảnh to để lưới không hở. Chỉ để ngắm, không mở ảnh lớn.
- **Xác nhận tham dự**: đến hay không, mấy người, khách nhà nào, lời chúc gửi Dâu Rể → `wedding/rsvp`.
- **Hộp mừng cưới**: thẻ ngân hàng + mã VietQR + nút sao chép số tài khoản (mỗi bên một tài khoản).
- **Nhạc nền**: phát file nhạc trong `public/music/` (chạy được cả trong Zalo / Messenger trên iPhone); không có file thì dùng tiếng video YouTube (khung ẩn, tự bỏ qua trong Zalo / Messenger trên iPhone vì video sẽ bật toàn màn hình); lỗi hết thì dùng nhạc tự sinh. Thêm bài mới: chép file vào `public/music/` (nên nén AAC ~112 kbps: `afconvert -f m4af -d aac -b 112000 bai.mp3 public/music/bai.m4a`), rồi điền đường dẫn `/music/bai.m4a` ở ô File nhạc trong trang quản trị.
- **Thiệp riêng từng khách** (`?g=<mã>`): bì thư và lời mời ghi đúng tên, tự đổi "Kính / Thân" theo xưng hô, lời nhắn riêng, chỉ hiện lễ của bên mời. Link cũ `?to=Tên&side=trai` vẫn dùng được.
- **Ô xem trước khi gửi link** (Zalo, Messenger, Facebook): ảnh `public/og.jpg`; với link riêng, `middleware.js` (Vercel) điền tên khách, giờ và nơi tiệc vào tiêu đề / mô tả.

## Trang quản trị: `/?admin`

Đăng nhập bằng tài khoản quản trị (tên đăng nhập `chixi`). Mật khẩu không nằm trong code: tài khoản là tài khoản Email/Mật khẩu `chixi@wedding.admin` của Firebase Authentication; tài khoản tạo tay ở Firebase Console → Authentication → Users → **Add user** (trang quản trị không tự tạo tài khoản). Đổi mật khẩu / xoá tài khoản ở Firebase Console → Authentication → Users.

- **💌 Xác nhận**: tổng số người sẽ đến, theo nhà trai / nhà gái / cả hai bên, số không đến; danh sách từng khách kèm lời chúc, lọc, tìm kiếm, xuất Excel, xoá.
- **📝 Nội dung**: tên cô dâu chú rể, thứ bậc, ngày cưới chính, bố mẹ & địa chỉ hai nhà, các lễ / tiệc (thêm, xoá, sắp xếp; giờ, nơi, địa chỉ, link Google Maps), mọi câu chữ trên thiệp, câu thơ album, tài khoản mừng cưới (chọn ngân hàng → mã QR tự đúng), nhạc nền (file nhạc hoặc YouTube), ẩn / hiện từng phần.
- **🖼️ Hình ảnh**: tải ảnh lên (tự thu nhỏ trên máy: rộng 1440px + ảnh nhỏ rộng 720px, nét trên điện thoại; ảnh tải lên bản cũ cỡ nhỏ có dấu ⚠️ → "Thay bằng ảnh nét hơn" giữ nguyên vị trí, hoặc "Dùng ảnh có sẵn" khi trùng ảnh trong album có sẵn), chọn ảnh bìa / Save the Date / ảnh cảm ơn, thêm – bớt – sắp xếp album, bật "ảnh to", **chỉnh vị trí ảnh**: kéo ảnh trong khung đúng tỉ lệ trên thiệp + thanh phóng to.
- **👥 Khách mời**: thêm khách (xưng hô, tên, mời kèm, nhà trai / gái, lời nhắn riêng), nhập nhiều khách từ Excel, copy lời mời / gửi qua Zalo – Messenger, mã QR in kèm thiệp giấy, theo dõi đã gửi / đã xem / đã xác nhận, xuất Excel, mẫu tin nhắn sửa được.
- Thanh dưới đáy: **Xem thử** (mở thiệp với bản đang sửa, chưa lưu), **Lưu** (khách mở thiệp thấy ngay bản mới).

Chạy thử trang quản trị không cần Firebase: `npm run dev` rồi mở `/?admin&mock` (dữ liệu giả lưu trong trình duyệt, tài khoản `chixi` / `demo`). Chế độ này không có trong bản build.

## Cấu trúc

- `src/main.jsx`: điểm vào (`?admin` → trang quản trị, còn lại → thiệp).
- `src/config.js`: thông tin mặc định (dùng khi chưa sửa ở trang quản trị).
- `src/site.js`: cấu hình thiệp (mặc định + bản đã lưu `wedding/site`), ngày giờ, ảnh.
- `src/card/`: thiệp (`Card.jsx`, `Album.jsx`, `Rsvp.jsx`, `Gift.jsx`…), giao diện `src/card.css`.
- `src/admin/`: trang quản trị (`Admin.jsx` + các tab), kết nối Firebase `firebase-backend.js`.
- `src/guests.js`: xưng hô, tin nhắn mời, tiệc của từng bên (dùng chung cho thiệp, quản trị, middleware).
- `middleware.js`: ô xem trước cho link riêng của khách (Vercel).

## Ảnh có sẵn

Ảnh trong `public/album/` (tạo bằng script, chọn được ở trang quản trị cùng ảnh tải lên):

```bash
npm run album -- ~/Pictures/anh-cuoi          # thu nhỏ ảnh vào public/album + src/album.json
npm run album -- ~/Pictures/anh-cuoi --og     # tạo lại cả public/og.jpg (ảnh xem trước khi gửi link)
```

Mỗi ảnh được xuất 6 cỡ (rộng 360 → 1920px) × 3 định dạng (AVIF, WebP, JPEG) vào `public/album/v/`. Thiệp đo khung ảnh
thật trên màn hình (kể cả phần ảnh bị cắt cho vừa khung, độ phóng, hiệu ứng zoom ở bìa) rồi để trình duyệt chọn cỡ vừa đủ nét
với mật độ điểm ảnh của máy và định dạng nhẹ nhất máy đọc được (AVIF → WebP → JPEG cho iPhone đời cũ). Tên file có mã theo
nội dung ảnh nên `vercel.json` cho trình duyệt lưu ảnh 1 năm: khách mở thiệp lần sau không phải tải lại.
Mã hoá AVIF chậm: 13 ảnh mất khoảng 15–25 phút.

## Chạy & deploy

```bash
yarn install
yarn dev        # http://localhost:5173
yarn build      # ra thư mục dist
```

Vercel tự build khi push lên `main`. Ảnh xem trước cần đường dẫn tuyệt đối: trên Vercel tự lấy tên miền production, nơi khác đặt `VITE_SITE_URL=https://ten-mien` lúc build.

## Firebase (cần làm một lần)

1. **Bật đăng nhập**: Firebase Console → Authentication → Get started → Sign-in method → **Email/Password** → Enable → Save.
2. **Dán Rules**: Realtime Database → Rules → dán nội dung `database.rules.json` → Publish.
3. **Tạo tài khoản**: Authentication → Users → Add user → email `chixi@wedding.admin` + mật khẩu → Add user.
   Sau đó vào Authentication → Settings → User actions → **bỏ chọn "Enable create (sign-up)"** → Save, để không ai tự tạo thêm tài khoản được.
4. Mở `/?admin`, đăng nhập `chixi` + mật khẩu.

Dữ liệu dưới nhánh `wedding/`:

| Nhánh | Ai đọc | Ai ghi |
|---|---|---|
| `site` – nội dung thiệp | mọi người | quản trị |
| `media/<id>` – ảnh tải lên (ảnh lớn `f`, ảnh nhỏ `t`) | mọi người | quản trị |
| `admin/` – sổ khách mời đầy đủ, danh sách ảnh, mẫu tin nhắn | quản trị | quản trị |
| `rsvp/<máy>` – xác nhận tham dự | quản trị | khách (mỗi máy một dòng; chỉ quản trị xoá được) |
| `guests/<mã>` – tên khách để hiện thiệp | ai biết mã | quản trị |
| `views/<mã>` – lượt mở thiệp | ai biết mã | khách |

Ảnh tải lên nằm trong Realtime Database (gói miễn phí: 1 GB lưu trữ, 10 GB tải xuống / tháng), mỗi ảnh khoảng 150–300 KB. Ảnh có sẵn trong `public/album` tải từ Vercel nên không tính vào hạn mức này.
