import { useEffect, useState } from 'react';
import { authApi } from '../api/auth';

// Gọi #44 một lần cho cả phiên; lỗi (Backend cũ chưa có #44) thì coi như mọi chức năng tắt.
const OFF = { passwordReset: false, googleLogin: false, googleClientId: null };
let cache = null;

export function useFeatures() {
  const [features, setFeatures] = useState(cache || OFF);
  useEffect(() => {
    if (!cache) cache = authApi.features().catch(() => OFF);
    let alive = true;
    Promise.resolve(cache).then((f) => { cache = f; if (alive) setFeatures(f); });
    return () => { alive = false; };
  }, []);
  return features;
}
