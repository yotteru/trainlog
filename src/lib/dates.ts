const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

/** 日本時間の「12月6日（日）」 */
export function jpDateLabel(d: Date): string {
  const j = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  return `${j.getUTCMonth() + 1}月${j.getUTCDate()}日（${WEEKDAYS[j.getUTCDay()]}）`;
}
