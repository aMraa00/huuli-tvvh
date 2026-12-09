const KEY = 'sa_guest_key';

/** Зочин хэрэглэгчийн тоглоом, шалгалтыг ялгах санамсаргүй түлхүүр (хувийн мэдээлэл агуулахгүй). */
export function getGuestKey(): string {
  try {
    let k = localStorage.getItem(KEY);
    if (!k || !/^[A-Za-z0-9_-]{16,64}$/.test(k)) {
      const bytes = new Uint8Array(18);
      crypto.getRandomValues(bytes);
      k = `g_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
      localStorage.setItem(KEY, k);
    }
    return k;
  } catch {
    return 'g_session_only_fallback_key';
  }
}

export function newClientId(prefix = 'c'): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return `${prefix}_${Date.now().toString(36)}_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`.slice(0, 60);
}
