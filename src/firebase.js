// Khởi tạo Firebase một lần, dùng chung cho thiệp (xác nhận tham dự, lời chúc) và tiệc 3D (network.js).
import { initializeApp, getApps } from 'firebase/app';
import { getDatabase } from 'firebase/database';
import { firebaseConfig } from './fbconfig.js';

export { ROOT, deviceUid } from './fbconfig.js';

export function getDb() {
  return getDatabase(getApps()[0] || initializeApp(firebaseConfig));
}
