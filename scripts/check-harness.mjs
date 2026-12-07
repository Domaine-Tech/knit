// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

/** @type {string[]} */
const errors = [];
const countLines = (txt) => (txt.length === 0 ? 0 : txt.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n').length);

function extractFrontmatter(txt) {
  const m = txt.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  /** @type {Record<string, string>} */
  const map = {};
  let currentKey = '';
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
    if (kv) {
      currentKey = kv[1];
      map[currentKey] = kv[2].trim();
    } else if (currentKey && /^\s+/.test(line)) {
      map[currentKey] = `${map[currentKey]} ${line.trim()}`.trim();
    }
  }
  return map;
}

// 1. Vérification AGENTS.md (< 90 lignes, sans date volatile)
const agentsPath = path.join(root, 'AGENTS.md');
let permBytes = 0;
if (!fs.existsSync(agentsPath)) {
  errors.push('AGENTS.md manquant à la racine.');
} else {
  const txt = fs.readFileSync(agentsPath, 'utf8');
  permBytes += Buffer.byteLength(txt, 'utf8');
  const lc = countLines(txt);
  if (lc >= 90) errors.push(`AGENTS.md dépasse 89 lignes (${lc} lignes).`);
  if (/\b202\d-\d{2}-\d{2}\b/.test(txt)) errors.push('AGENTS.md contient une date volatile (casse le cache de préfixe).');
}

// 2. Vérification .agents/rules/*.md (frontmatter YAML + always_on <= 1)
const rulesDir = path.join(root, '.agents', 'rules');
const validTriggers = new Set(['glob', 'model_decision', 'manual', 'always_on']);
let alwaysOnCount = 0;
if (!fs.existsSync(rulesDir)) {
  errors.push('.agents/rules/ manquant.');
} else {
  for (const f of fs.readdirSync(rulesDir).filter((n) => n.endsWith('.md'))) {
    const txt = fs.readFileSync(path.join(rulesDir, f), 'utf8');
    const fm = extractFrontmatter(txt);
    if (!fm || !fm.trigger) {
      errors.push(`.agents/rules/${f}: frontmatter YAML ou clé "trigger" manquant.`);
      continue;
    }
    if (!validTriggers.has(fm.trigger)) {
      errors.push(`.agents/rules/${f}: trigger invalide "${fm.trigger}".`);
    }
    if (!fm.description) {
      errors.push(`.agents/rules/${f}: clé "description" manquante.`);
    }
    if (fm.trigger === 'always_on') {
      alwaysOnCount++;
      permBytes += Buffer.byteLength(txt, 'utf8');
    }
  }
}
if (alwaysOnCount > 1) errors.push(`Trop de règles always_on (${alwaysOnCount} > 1).`);
const permTokens = Math.ceil(permBytes / 4);
if (permTokens >= 800) errors.push(`Budget tokens permanent dépassé (${permTokens}/800 tokens).`);

// 3. Vérification .agents/agents/*.md
const agentsDir = path.join(root, '.agents', 'agents');
if (!fs.existsSync(agentsDir)) {
  errors.push('.agents/agents/ manquant.');
} else {
  for (const f of fs.readdirSync(agentsDir).filter((n) => n.endsWith('.md'))) {
    const txt = fs.readFileSync(path.join(agentsDir, f), 'utf8');
    const fm = extractFrontmatter(txt);
    if (!fm || !fm.name || !fm.tier || !('tools' in fm)) {
      errors.push(`.agents/agents/${f}: frontmatter incomplet (requis: name, tier, tools).`);
    }
  }
}

// 4. Vérification .agents/skills/*/SKILL.md (< 100 lignes, description < 40 mots)
const skillsDir = path.join(root, '.agents', 'skills');
if (!fs.existsSync(skillsDir)) {
  errors.push('.agents/skills/ manquant.');
} else {
  for (const d of fs.readdirSync(skillsDir, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    const sp = path.join(skillsDir, d.name, 'SKILL.md');
    if (!fs.existsSync(sp)) {
      errors.push(`.agents/skills/${d.name}/SKILL.md manquant.`);
      continue;
    }
    const txt = fs.readFileSync(sp, 'utf8');
    const lc = countLines(txt);
    if (lc >= 100) errors.push(`.agents/skills/${d.name}/SKILL.md dépasse 99 lignes (${lc} L).`);
    const fm = extractFrontmatter(txt);
    if (!fm || !fm.name || !fm.description) {
      errors.push(`.agents/skills/${d.name}/SKILL.md: frontmatter name/description manquant.`);
    } else {
      const cleanDesc = fm.description.replace(/^>-\s*/, '').trim();
      const words = cleanDesc.split(/\s+/).filter(Boolean).length;
      if (words > 35) errors.push(`.agents/skills/${d.name}/SKILL.md: description trop longue (${words}/35 mots).`);
    }
  }
}

// 5. Absence de configs d'IDE tiers à la racine du dépôt
const legacyRoot = ['.cursorrules', '.cursor', 'CLAUDE.md', '.windsurfrules', '.clinerules', '.github/copilot-instructions.md'];
for (const rel of legacyRoot) {
  if (fs.existsSync(path.join(root, rel))) {
    errors.push(`Reliquat d'IDE tiers présent à la racine: ${rel}`);
  }
}

// 6. Fraîcheur de .aiignore
const aiignorePath = path.join(root, '.aiignore');
if (!fs.existsSync(aiignorePath)) {
  errors.push('.aiignore manquant.');
} else {
  const ai = fs.readFileSync(aiignorePath, 'utf8');
  for (const req of ['Cargo.lock', 'package-lock.json', 'node_modules/', 'target/', 'dist/', '.env', '*.key']) {
    if (!ai.includes(req)) errors.push(`.aiignore ne couvre pas "${req}".`);
  }
}

// 7. Cohérence CODEBASE_MAP.md & 6 sources de version
const mapCheck = spawnSync('node', ['scripts/generate-map.mjs', '--check'], { cwd: root, encoding: 'utf8' });
if (mapCheck.status !== 0) errors.push(`CODEBASE_MAP.md invalide: ${(mapCheck.stderr || mapCheck.stdout).trim()}`);

const verCheck = spawnSync('node', ['scripts/check-version.js'], { cwd: root, encoding: 'utf8' });
if (verCheck.status !== 0) errors.push('Désalignement des 6 sources de version (check-version.js).');

if (errors.length > 0) {
  console.error(`[CHECK-HARNESS FAIL] ${errors.length} erreur(s) :`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`OK (check-harness: 0 errors | permanent=${permTokens}/800 tok | always_on=${alwaysOnCount})`);
