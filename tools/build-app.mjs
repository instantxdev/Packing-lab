// 웹 파일 중 앱에 필요한 것만 www/ 로 복사 (이후 cap sync 가 android/ 로 옮긴다)
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
const root = join(import.meta.dirname, '..'), out = join(root, 'www');
rmSync(out, { recursive: true, force: true });
for (const p of ['index.html', 'style.css', 'favicon.svg', 'js', 'vendor', 'assets']) {
  mkdirSync(dirname(join(out, p)), { recursive: true });
  cpSync(join(root, p), join(out, p), { recursive: true });
}
console.log('www/ 준비 완료');
