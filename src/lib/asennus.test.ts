import { describe, expect, it } from 'vitest';
import { alusta } from './asennus';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';

describe('alusta', () => {
  it('iPhone on iOS', () => expect(alusta(IPHONE, true)).toBe('ios'));
  it('Macina esittäytyvä iPad on iOS, kun standalone on tunnettu', () => expect(alusta(IPAD_MAC, true)).toBe('ios'));
  /* Selaintestien WebKit ja oikea Mac: ei ohjetta. */
  it('Mac ilman standalonea ei ole iOS', () => expect(alusta(IPAD_MAC, false)).toBe('muu'));
  it('Android', () => expect(alusta(ANDROID, false)).toBe('android'));
  it('työpöytä', () => expect(alusta(WINDOWS, false)).toBe('muu'));
});
