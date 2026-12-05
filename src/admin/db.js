// Kết nối dữ liệu cho trang quản trị: đăng nhập (Firebase Authentication) + đọc/ghi Realtime Database.
// Tài khoản quản trị là tài khoản Email/Mật khẩu "<tên đăng nhập>@wedding.admin" trong Firebase Authentication;
// quyền ghi được khoá theo đúng email này trong database.rules.json. Mật khẩu không nằm trong code.
// Tài khoản tạo tay ở Firebase Console → Authentication → Users → Add user (trang này không tự tạo tài khoản,
// để người ngoài không chiếm được quyền quản trị; nên tắt luôn "Enable create (sign-up)" trong Authentication → Settings).
// Chạy thử trên máy không cần Firebase: npm run dev rồi mở /?admin&mock (tài khoản chixi / demo).

export const ADMIN_USER = 'chixi';
export const emailOf = (user) => `${String(user).trim().toLowerCase()}@wedding.admin`;

let backendP = null;
export function backend() {
  if (!backendP) {
    backendP = import.meta.env.DEV && new URLSearchParams(location.search).has('mock')
      ? import('./mock.js').then((m) => m.default)
      : import('./firebase-backend.js').then((m) => m.default);
  }
  return backendP;
}

// Thông báo lỗi dễ hiểu
export function authMessage(err) {
  const c = err?.code || err?.message || '';
  if (/wrong-password|invalid-credential|invalid-login|email-already-in-use|user-not-found|bad-user/.test(c)) return 'Sai tên đăng nhập hoặc mật khẩu.';
  if (/configuration-not-found|operation-not-allowed|admin-restricted/.test(c)) return 'Firebase chưa bật đăng nhập Email/Mật khẩu (Firebase Console → Authentication → Sign-in method → Email/Password).';
  if (/too-many-requests/.test(c)) return 'Thử sai nhiều lần quá, đợi vài phút rồi thử lại nhé.';
  if (/network/.test(c)) return 'Không có mạng, kiểm tra kết nối rồi thử lại.';
  if (/weak-password/.test(c)) return 'Mật khẩu cần ít nhất 6 ký tự.';
  return `Không đăng nhập được (${c}).`;
}

export function dbMessage(err) {
  const c = err?.code || err?.message || '';
  if (/permission|PERMISSION/.test(c)) return 'Firebase từ chối quyền ghi – bạn đã dán Rules mới (database.rules.json) lên Firebase chưa?';
  return c || 'Lỗi không rõ';
}
