// Local room codes. Four characters (the moodboard's code tiles) carry the host's last IP number and a 12 bit secret,
// so a phone on the same network can find the host without any discovery service.

/** No 0/O or 1/I, so a code read across the table can't be mistyped. 32 symbols = 5 bits each. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 4;
export const SCHEME = 'twoplayergames';

export function makeCode(lastIpNumber: number, secret = Math.floor(Math.random() * 4096)): string {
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

/** The QR code holds the full address too, so scanning works on any network shape. */
export const qrValue = (ip: string, code: string) => `${SCHEME}://local/${ip}/${code}`;

export function readQr(text: string): { ip: string; code: string } | null {
  const m = text.match(new RegExp(`^${SCHEME}://local/([\\d.]+)/([A-Z2-9]{${CODE_LENGTH}})$`));
  return m && isIPv4(m[1]) ? { ip: m[1], code: m[2] } : null;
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
