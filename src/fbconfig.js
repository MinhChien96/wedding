// Cấu hình Firebase dùng chung – không import SDK, để thiệp và middleware (Vercel) đọc nhanh qua REST.
export const firebaseConfig = {
  apiKey: 'AIzaSyCACOtPmdFAb73y0QWaB3wofi385k-s-xA',
  authDomain: 'wedding-f08d3.firebaseapp.com',
  databaseURL: 'https://wedding-f08d3-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'wedding-f08d3',
  storageBucket: 'wedding-f08d3.firebasestorage.app',
  messagingSenderId: '525677830386',
  appId: '1:525677830386:web:19039c5fd13ebc1549b06b',
};

export const ROOT = 'wedding';

// Đường dẫn REST của một nút trong Realtime Database, ví dụ rest('wedding/guests/abc') → https://…/wedding/guests/abc.json
export const rest = (path) => `${firebaseConfig.databaseURL}/${path}.json`;

// id cố định theo thiết bị (mỗi máy một dòng xác nhận / bảng xếp hạng)
export function deviceUid() {
  try {
    let uid = localStorage.getItem('wedding-uid');
    if (!uid) { uid = `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`; localStorage.setItem('wedding-uid', uid); }
    return uid;
  } catch { return `u${Math.random().toString(36).slice(2, 12)}`; }
}
