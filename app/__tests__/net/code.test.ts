import { pickLocalIp } from '../../src/net/code';

test('picks the WiFi or hotspot address and never the mobile data one', () => {
  expect(pickLocalIp([{ name: 'en0', ip: '192.168.1.20' }])).toBe('192.168.1.20');
  expect(pickLocalIp([{ name: 'bridge100', ip: '172.20.10.1' }])).toBe('172.20.10.1'); // iPhone hotspot
  expect(pickLocalIp([{ name: 'ap0', ip: '10.115.4.1' }])).toBe('10.115.4.1'); // Android hotspot
  expect(pickLocalIp([{ name: 'pdp_ip0', ip: '10.64.2.9' }, { name: 'rmnet0', ip: '10.1.1.1' }, { name: 'wlan0', ip: '192.168.0.7' }])).toBe('192.168.0.7');
  expect(pickLocalIp([{ name: 'pdp_ip0', ip: '10.64.2.9' }])).toBeNull();
  expect(pickLocalIp([])).toBeNull();
});
