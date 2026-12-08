import { describe, expect, it } from 'vitest';
import { defaultLoginMode } from './loginMode';

describe('defaultLoginMode', () => {
  it('ホーム画面のアプリでは、自動入力を使わない入力欄から始める', () => {
    expect(defaultLoginMode(true, null)).toBe('plain');
  });
  it('Safari では、ふだんの入力欄（自動入力が使える）', () => {
    expect(defaultLoginMode(false, null)).toBe('auto');
  });
  it('自分で切り替えたら、その選び方を使う', () => {
    expect(defaultLoginMode(true, 'auto')).toBe('auto');
    expect(defaultLoginMode(false, 'plain')).toBe('plain');
  });
  it('おかしな値は無視する', () => {
    expect(defaultLoginMode(true, 'x')).toBe('plain');
  });
});
