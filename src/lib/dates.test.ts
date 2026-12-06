import { describe, expect, it } from 'vitest';
import { jpDateLabel } from './dates';

describe('jpDateLabel', () => {
  it('日本時間の月日と曜日', () => {
    expect(jpDateLabel(new Date('2026-12-06T07:00:00Z'))).toBe('12月6日（日）');
  });
  it('UTC では前の日でも、日本時間で日付を出す', () => {
    expect(jpDateLabel(new Date('2026-12-06T16:00:00Z'))).toBe('12月7日（月）');
  });
});
