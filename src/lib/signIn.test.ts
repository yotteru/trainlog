import { describe, expect, it } from 'vitest';
import { looksLikeEmail, normalizeEmail } from './signIn';

describe('normalizeEmail', () => {
  it('前後の空白を取り、小文字にする', () => {
    expect(normalizeEmail('  Me@Example.COM ')).toBe('me@example.com');
  });
});

describe('looksLikeEmail', () => {
  it('ふつうのメールアドレスは通す', () => {
    expect(looksLikeEmail('me@example.com')).toBe(true);
    expect(looksLikeEmail(' me@example.com ')).toBe(true);
  });
  it('@ や . が無いもの、空白を含むものは通さない', () => {
    expect(looksLikeEmail('')).toBe(false);
    expect(looksLikeEmail('me.example.com')).toBe(false);
    expect(looksLikeEmail('me@example')).toBe(false);
    expect(looksLikeEmail('m e@example.com')).toBe(false);
  });
});
