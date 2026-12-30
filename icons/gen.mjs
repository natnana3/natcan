// Makes the app icons from the logo: node icons/gen.mjs <path to chromium headless shell>
import { execFileSync } from 'node:child_process'; import { writeFileSync, rmSync } from 'node:fs'; import { logo } from '../js/art.js'; import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path';
for (const [n, s, k] of [['icon-180', 180, .72], ['icon-192', 192, .72], ['icon-512', 512, .72], ['maskable-512', 512, .54]]) {
  writeFileSync('icons/t.html', `<base href="../"><body style="margin:0;background:#FDDDD3;display:grid;place-items:center;width:${s}px;height:${s}px;overflow:hidden">${logo(Math.round(s * k))}`);
  execFileSync(process.argv[2], ['--headless', '--hide-scrollbars', `--window-size=${s},${s}`, `--screenshot=${resolve('icons', n + '.png')}`, pathToFileURL(resolve('icons/t.html')).href], { stdio: 'ignore' });
}
rmSync('icons/t.html');
