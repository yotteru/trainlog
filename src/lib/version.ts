/** 版（commit の先頭7文字）と作った日時（日本時間）を、設定の一番下に出す文にする */
export function versionText(version: string, builtAtIso: string): string {
  const d = new Date(builtAtIso);
  if (Number.isNaN(d.getTime())) return `trainlog　版 ${version}`;
  // 日本時間（UTC+9。夏時間なし）で年月日と時刻を作る
  const j = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  const date = `${j.getUTCFullYear()}-${p(j.getUTCMonth() + 1)}-${p(j.getUTCDate())}`;
  return `trainlog　版 ${version}・${date} ${p(j.getUTCHours())}:${p(j.getUTCMinutes())} に作成`;
}
