// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '../../../..');

const estTokens = (bytes) => Math.ceil(bytes / 4);
const countLines = (txt) => (txt.length === 0 ? 0 : txt.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n').length);

function parseFrontmatter(content) {
  const m = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return {};
  /** @type {Record<string, string>} */
  const out = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
    if (kv) out[kv[1]] = kv[2].trim();
  }
  return out;
}

const agentsPath = path.join(root, 'AGENTS.md');
const agentsTxt = fs.existsSync(agentsPath) ? fs.readFileSync(agentsPath, 'utf8') : '';
const agentsBytes = Buffer.byteLength(agentsTxt, 'utf8');
const agentsLines = countLines(agentsTxt);
const agentsTok = estTokens(agentsBytes);

const rulesDir = path.join(root, '.agents', 'rules');
const ruleFiles = fs.existsSync(rulesDir) ? fs.readdirSync(rulesDir).filter((f) => f.endsWith('.md')) : [];
/** @type {Record<string, number>} */
const triggers = { always_on: 0, glob: 0, model_decision: 0, manual: 0, missing: 0 };
let alwaysOnBytes = 0;

for (const rf of ruleFiles) {
  const txt = fs.readFileSync(path.join(rulesDir, rf), 'utf8');
  const fm = parseFrontmatter(txt);
  const tr = fm.trigger || 'missing';
  triggers[tr] = (triggers[tr] || 0) + 1;
  if (tr === 'always_on') alwaysOnBytes += Buffer.byteLength(txt, 'utf8');
}

const permTokens = agentsTok + estTokens(alwaysOnBytes);

function walkFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'target', 'dist', '.git', 'gen', 'icons'].includes(ent.name)) continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(p, acc);
    else acc.push(p);
  }
  return acc;
}

const srcFiles = [...walkFiles(path.join(root, 'knit-core', 'src')), ...walkFiles(path.join(root, 'knit-app', 'src'))];
const over400 = [];
for (const sf of srcFiles) {
  const lc = countLines(fs.readFileSync(sf, 'utf8'));
  if (lc > 400) over400.push({ rel: path.relative(root, sf).replace(/\\/g, '/'), lc });
}
over400.sort((a, b) => b.lc - a.lc);

const aiignoreTxt = fs.existsSync(path.join(root, '.aiignore')) ? fs.readFileSync(path.join(root, '.aiignore'), 'utf8') : '';
const hasLockShield = aiignoreTxt.includes('Cargo.lock') && aiignoreTxt.includes('package-lock.json');
const mapExists = fs.existsSync(path.join(root, 'docs', 'CODEBASE_MAP.md'));

const status = permTokens < 800 && agentsLines < 90 && triggers.always_on <= 1 && triggers.missing === 0 && hasLockShield ? 'OK' : 'WARN';

console.log(`[HARNESS-AUDIT] STATUS=${status} | PERMANENT_BUDGET=${permTokens}/800 tok`);
console.log(`  AGENTS.md      : ${agentsLines}/90 lines | ${agentsBytes} B (~${agentsTok} tok)`);
console.log(`  Rules (${ruleFiles.length})      : always_on=${triggers.always_on}, glob=${triggers.glob}, model_decision=${triggers.model_decision}, missing=${triggers.missing}`);
console.log(`  Shield/Map     : .aiignore_locks=${hasLockShield} | CODEBASE_MAP=${mapExists}`);
console.log(`  Files > 400L   : ${over400.length} total (top 5: ${over400.slice(0, 5).map((x) => `${path.basename(x.rel)}:${x.lc}L`).join(', ') || 'none'})`);
if (status !== 'OK') process.exitCode = 1;
