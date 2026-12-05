// Firebase thật: Authentication (Email/Mật khẩu) + Realtime Database
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { getDatabase, ref, onValue, get, set, update, remove } from 'firebase/database';
import { firebaseConfig } from '../fbconfig.js';
import { ADMIN_USER, emailOf } from './db.js';

const app = getApps()[0] || initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const R = (p) => ref(db, p);

export default {
  onAuth: (cb) => onAuthStateChanged(auth, (u) => cb(u ? { email: u.email } : null)),
  async login(user, pass) {
    if (String(user).trim().toLowerCase() !== ADMIN_USER) throw Object.assign(new Error('bad-user'), { code: 'auth/bad-user' });
    const email = emailOf(user);
    try {
      await signInWithEmailAndPassword(auth, email, pass);
    } catch (err) {
      if (!/invalid-credential|invalid-login|user-not-found/.test(err.code || '')) throw err;
      // Lần đầu: chưa có tài khoản → tạo luôn với mật khẩu vừa nhập (đã có thì báo sai mật khẩu)
      await createUserWithEmailAndPassword(auth, email, pass);
    }
  },
  logout: () => signOut(auth),
  watch: (p, cb, onErr) => onValue(R(p), (s) => cb(s.val()), (e) => onErr?.(e)),
  get: async (p) => (await get(R(p))).val(),
  set: (p, v) => set(R(p), v),
  // Ghi nhiều chỗ cùng lúc: { 'wedding/a': 1, 'wedding/b/c': null }
  update: (paths) => update(ref(db), paths),
  remove: (p) => remove(R(p)),
};
