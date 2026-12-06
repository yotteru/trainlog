// アプリのアイコン（public/*.png）を SVG から作る。デザインを変えたときだけ実行する。
//   node scripts/make-icons.mjs
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

// playwright はこのリポジトリの依存に入れていないので、グローバルに入っているものを使う
const require = createRequire(execSync('npm root -g').toString().trim() + '/');
const { chromium } = require('playwright');

// 暗い地にオレンジのバーベル（上がる矢印のように右上へ傾ける）
const svg = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" fill="#111315"/>
  <g transform="rotate(-20 50 50)" fill="#FF8A3D">
    <rect x="22" y="47" width="56" height="6" rx="3"/>
    <rect x="18" y="33" width="9" height="34" rx="3"/>
    <rect x="73" y="33" width="9" height="34" rx="3"/>
    <rect x="11" y="39" width="6" height="22" rx="3"/>
    <rect x="83" y="39" width="6" height="22" rx="3"/>
  </g>
</svg>`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0">${svg(size)}</body>`);
  writeFileSync(`public/${name}`, await page.screenshot({ omitBackground: false }));
}
await browser.close();
console.log('ok');
