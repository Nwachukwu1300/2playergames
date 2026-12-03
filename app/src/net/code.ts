// Local room codes. Four characters (the moodboard's code tiles) carry the host's last IP number and a 12 bit secret,
// so a phone on the same network can find the host without any discovery service.
// 12 bits can be guessed, so the QR code carries a long key instead, and the referee can turn the typed code off.

/** No 0/O or 1/I, so a code read across the table can't be mistyped. 32 symbols = 5 bits each. */
export const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 4;
export const SCHEME = 'twoplayergames';

/** `secret` is 0 to 4095, from a secure random source. */
export function makeCode(lastIpNumber: number, secret: number): string {
  let n = ((lastIpNumber & 255) << 12) | (secret & 4095);
  let s = '';
  for (let i = 0; i < CODE_LENGTH; i++, n >>= 5) s = ALPHABET[n & 31] + s;
  return s;
}

/** The host's last IP number, or null if this isn't a code. */
export function readCode(code: string): number | null {
  if (code.length !== CODE_LENGTH) return null;
  let n = 0;
  for (const ch of code) {
    const v = ALPHABET.indexOf(ch);
    if (v < 0) return null;
    n = n * 32 + v;
  }
  return n >> 12;
}

export const cleanCode = (typed: string) => typed.toUpperCase().replace(/[^A-Z0-9]/g, '');

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
export const isIPv4 = (ip: string) => IPV4.test(ip) && ip.split('.').every((p) => Number(p) <= 255) && ip !== '0.0.0.0';

/** The room key in the QR code: 128 random bits as hex, far too many to guess. */
export const KEY_LENGTH = 32;
export const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/** The QR code holds the full address and the long key, so scanning works on any network shape and can't be guessed. */
export const qrValue = (ip: string, key: string) => `${SCHEME}://local/${ip}/${key}`;

export function readQr(text: string): { ip: string; key: string } | null {
  const m = text.match(new RegExp(`^${SCHEME}://local/([\\d.]+)/([0-9a-f]{${KEY_LENGTH}})$`));
  return m && isIPv4(m[1]) ? { ip: m[1], key: m[2] } : null;
}

/**
 * Where the host is, from a typed code and this phone's own address.
 * shortcut: assumes both phones share the first three IP numbers (a /24 network, true for home WiFi and phone
 * hotspots); the QR code has no such limit. Add Bonjour discovery if bigger networks matter.
 */
export function hostFromCode(code: string, myIp: string): string | null {
  const last = readCode(code);
  if (last === null || !isIPv4(myIp)) return null;
  return [...myIp.split('.').slice(0, 3), last].join('.');
}

/** Interfaces that face the other phone: WiFi (en, wlan) and this phone's own hotspot (bridge on iOS, ap/swlan on Android). */
const LOCAL_IFACE = /^(en|wlan|ap|swlan|bridge)/;

/** This phone's address on the shared WiFi or hotspot, from every interface's IPv4 address; null if there is none. */
export function pickLocalIp(list: { name: string; ip: string }[]): string | null {
  return list.find((a) => LOCAL_IFACE.test(a.name) && isIPv4(a.ip))?.ip ?? null;
}

/** Online room codes: 6 symbols, 30 bits, since anyone on the internet could guess. */
export const ONLINE_CODE_LENGTH = 6;

/** The room code in an invite link (https://…/j/CODE, or twoplayergames://online/CODE when the app opens from one); null for anything else. */
export function inviteCode(text: string): string | null {
  const m = text.trim().match(new RegExp(`/(?:j|online)/([A-Za-z0-9]{${ONLINE_CODE_LENGTH}})$`));
  return m ? m[1].toUpperCase() : null;
}
