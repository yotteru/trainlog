import { describe, expect, it } from 'vitest';
import { errorDetail, isNotReady } from './membership';

describe('isNotReady', () => {
  it('関数やスキーマが見つからないときは「準備前」', () => {
    expect(isNotReady({ code: 'PGRST202' })).toBe(true);
    expect(isNotReady({ code: 'PGRST106' })).toBe(true);
    expect(isNotReady({ code: '42883' })).toBe(true);
  });
  it('権限のエラーなどは「準備前」ではない', () => {
    expect(isNotReady({ code: '42501' })).toBe(false);
    expect(isNotReady({})).toBe(false);
  });
});

describe('errorDetail', () => {
  it('番号と文の先頭だけを出す', () => {
    expect(errorDetail({ code: 'PGRST202', message: 'Could not find the function' })).toBe('PGRST202 Could not find the function');
    expect(errorDetail({ message: 'x'.repeat(200) })).toHaveLength(80);
    expect(errorDetail(null)).toBe('');
  });
});
