import { describe, expect, it } from 'vitest';
import { versionText } from './version';

describe('versionText', () => {
  it('日本時間で年月日と時刻を出す', () => {
    expect(versionText('a1b2c3d', '2026-12-06T07:58:00Z')).toBe('trainlog　版 a1b2c3d・2026-12-06 16:58 に作成');
  });
  it('日をまたぐ時刻も日本時間の日付になる', () => {
    expect(versionText('dev', '2026-12-31T15:05:00Z')).toBe('trainlog　版 dev・2027-01-01 00:05 に作成');
  });
  it('日時が読めないときは版だけ', () => {
    expect(versionText('dev', 'x')).toBe('trainlog　版 dev');
  });
});
