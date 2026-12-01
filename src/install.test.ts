import { describe, expect, it } from 'vitest';
import { detect, hintFor } from './install';

const UA = {
  iphoneSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1',
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0 Mobile Safari/537.36',
  macChrome: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  winEdge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0',
  winFirefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
  cros: 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
};

describe('detectare dispozitiv', () => {
  it('recunoaște sistemul și browserul', () => {
    expect(detect(UA.iphoneSafari)).toEqual({ platform: 'ios', browser: 'safari' });
    expect(detect(UA.iphoneChrome)).toEqual({ platform: 'ios', browser: 'chrome' });
    expect(detect(UA.ipad, 5)).toEqual({ platform: 'ios', browser: 'safari' });
    expect(detect(UA.ipad, 0)).toEqual({ platform: 'mac', browser: 'safari' });
    expect(detect(UA.android)).toEqual({ platform: 'android', browser: 'chrome' });
    expect(detect(UA.samsung)).toEqual({ platform: 'android', browser: 'samsung' });
    expect(detect(UA.macChrome)).toEqual({ platform: 'mac', browser: 'chrome' });
    expect(detect(UA.winEdge)).toEqual({ platform: 'windows', browser: 'edge' });
    expect(detect(UA.winFirefox)).toEqual({ platform: 'windows', browser: 'firefox' });
    expect(detect(UA.cros).platform).toBe('chromeos');
  });
  it('dă indicația potrivită când nu există instalare cu un click', () => {
    expect(hintFor('ios', 'safari')).toMatch(/Add to Home Screen/);
    expect(hintFor('ios', 'chrome')).toMatch(/Safari/);
    expect(hintFor('windows', 'firefox')).toMatch(/Chrome sau Edge/);
    expect(hintFor('mac', 'safari')).toMatch(/Add to Dock/);
  });
});
