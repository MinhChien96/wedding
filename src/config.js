// ====== Thông tin đám cưới mặc định ======
// Đây là bản gốc. Khi cô dâu chú rể sửa ở trang quản trị (?admin), bản đã sửa lưu trên Firebase (wedding/site)
// và được ưu tiên hơn bản này (xem src/site.js). Ngày âm lịch tự tính theo ngày dương.
// Thông tin lễ cưới theo thiệp giấy. ⚠️ CẦN BỔ SUNG = thông tin đang để tạm, cần cô dâu chú rể gửi lại.

const NHA_TRAI = 'Thôn Đại Bản, Xã Thuận An, TP. Hà Nội';
const NHA_GAI = 'Xóm Vinh Quang, TDP Thuần Xuyên, P. Đường Hào, Hưng Yên';

export const WEDDING = {
  groom: 'Chiến',
  bride: 'Xim',
  groomFull: 'Minh Chiến',
  brideFull: 'Nguyễn Xim',
  // Ngày giờ chính (giờ Việt Nam): bìa thiệp và đếm ngược khi link không ghi bên nào
  at: '2026-12-20T11:00',
  // Nhạc nền: file nhạc trong public/music (nếu có) → tiếng video YouTube (khung video ẩn) → nhạc tự sinh.
  music: { file: '/music/xung-doi-cuoi-thoi.m4a', youtube: 'https://youtu.be/BnfaIDwb-y0', title: 'Xứng đôi cưới thôi', volume: 100 },
  // Câu thơ trên album ảnh
  verse: 'Hôn nhân là chuyện cả đời,\nYêu người vừa ý, cưới người mình thương…',
  families: [
    // child: thứ bậc của con (Trưởng nam / Thứ nam / Út nữ…), để trống thì ghi "Chú rể" / "Cô dâu"
    { side: 'trai', title: 'Nhà trai', father: 'Ông Nguyễn Văn Chính', mother: 'Bà Bùi Thị Thu Hằng', address: NHA_TRAI, child: '' },
    { side: 'gai', title: 'Nhà gái', father: 'Ông Nguyễn Thành Chung', mother: 'Bà Đinh Thị Hoa', address: NHA_GAI, child: '' },
  ],
  // Các lễ & tiệc của hai bên. side: 'trai' | 'gai' | 'all' (khách nhà nào chỉ thấy lễ nhà đó và các lễ 'all').
  // kind: 'le' (lễ) | 'tiec' (tiệc – có nút xác nhận tham dự & mừng cưới). start/end: giờ Việt Nam YYYY-MM-DDTHH:mm.
  // mapUrl: link Google Maps chính xác (để trống thì tìm theo địa chỉ). ⚠️ CẦN BỔ SUNG mapUrl.
  events: [
    { side: 'gai', kind: 'tiec', name: 'Tiệc cưới nhà gái', start: '2026-12-19T18:00', end: '', place: 'Tư gia nhà gái', address: NHA_GAI, mapUrl: '' },
    { side: 'gai', kind: 'le', name: 'Lễ Vu Quy', start: '2026-12-20T08:00', end: '', place: 'Tư gia nhà gái', address: NHA_GAI, mapUrl: '' },
    { side: 'trai', kind: 'le', name: 'Lễ Thành Hôn', start: '2026-12-20T10:00', end: '', place: 'Tư gia nhà trai', address: NHA_TRAI, mapUrl: '' },
    { side: 'trai', kind: 'tiec', name: 'Tiệc cưới nhà trai', start: '2026-12-20T11:00', end: '', place: 'Nhà văn hóa thôn Đại Bản', address: NHA_TRAI, mapUrl: '' },
  ],
  // Mừng cưới: mỗi bên một tài khoản. bankId = mã BIN ngân hàng cho mã VietQR.
  gifts: [
    { side: 'trai', who: 'Chú rể', bank: 'GPBank', bankId: '970408', account: '08041996', owner: 'NGUYEN MINH CHIEN' },
    { side: 'gai', who: 'Cô dâu', bank: 'MBV', bankId: '970414', account: '19991996', owner: 'NGUYEN THI XIM' },
  ],
  // Ảnh ở từng chỗ trên thiệp (ảnh trong public/album, tạo bằng `npm run album -- <thư-mục-ảnh>`)
  photos: {
    cover: '/album/03.webp', // bìa: ảnh trong khung vòm
    saveDate: '/album/08.webp', // dải "Save the Date" tràn màn hình + lịch tháng
    thanks: '/album/09.webp', // ảnh trên lời cảm ơn cuối thiệp
  },
};

// Ngân hàng hay dùng (mã BIN cho mã QR chuyển khoản VietQR)
// Logo ngân hàng mới hơn logo trong ảnh mã QR của VietQR (VietQR vẫn dùng logo cũ): ngân hàng có ở đây thì thiệp
// lấy mã QR trơn (qr_only) đặt vào khung VietQR (public/banks/vietqr-frame.svg) với logo này. Logo lấy từ trang chính thức của ngân hàng.
export const BANK_LOGOS = {
  970408: { src: '/banks/gpbank.svg', name: 'GPBank' }, // gpbank.com.vn – logo cam mới
};

export const BANKS = [
  ['Vietcombank', '970436'], ['VietinBank', '970415'], ['BIDV', '970418'], ['Agribank', '970405'], ['Techcombank', '970407'],
  ['MB Bank', '970422'], ['MBV (OceanBank)', '970414'], ['ACB', '970416'], ['VPBank', '970432'], ['TPBank', '970423'], ['Sacombank', '970403'],
  ['HDBank', '970437'], ['VIB', '970441'], ['SHB', '970443'], ['Eximbank', '970431'], ['MSB', '970426'],
  ['OCB', '970448'], ['SeABank', '970440'], ['LPBank', '970449'], ['Nam A Bank', '970428'], ['Bac A Bank', '970409'],
  ['PVcomBank', '970412'], ['GPBank', '970408'], ['ABBANK', '970425'], ['KienlongBank', '970452'], ['Cake by VPBank', '546034'], ['Timo', '963388'],
];
