// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const src = path.join(root, 'scripts', 'hooks', 'pre-commit');
const dstDir = path.join(root, '.git', 'hooks');
const dst = path.join(dstDir, 'pre-commit');

if (!fs.existsSync(dstDir)) {
  console.log('SKIP (.git/hooks absent)');
  process.exit(0);
}

fs.copyFileSync(src, dst);
try {
  fs.chmodSync(dst, 0o755);
} catch {
  /* Windows ACLs ignore POSIX chmod */
}
console.log('OK (pre-commit hook installed)');
