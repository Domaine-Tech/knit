// @ts-check
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const appDir = path.join(root, 'knit-app');
const isWin = process.platform === 'win32';

const HELP_TEXT = `Knit — Lanceur de developpement local (Watch Mode)

Usage:
  node scripts/dev.mjs [desktop|web|test]
  node scripts/dev.mjs --mode <desktop|web|test>
  node scripts/dev.mjs --help

Modes:
  desktop  (defaut) Lance Tauri v2 avec Vite HMR + surveillance Rust (knit-app/src-tauri & knit-core)
  web      Lance uniquement le serveur Vite HMR sur http://localhost:5173
  test     Surveille knit-core/src, knit-app/src-tauri/src et knit-app/src et relance les tests cibles`;

/** @param {string[]} argv */
function parseArgs(argv) {
  let mode = 'desktop';
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') return { help: true, mode };
    if (arg === '--mode' && argv[i + 1]) {
      mode = argv[++i];
      continue;
    }
    if (arg.startsWith('--mode=')) {
      mode = arg.slice('--mode='.length);
      continue;
    }
    if (!arg.startsWith('-')) mode = arg;
  }
  return { help: false, mode };
}

/**
 * @param {string} cmd
 * @param {string[]} args
 * @param {string} cwd
 */
function runSyncCmd(cmd, args, cwd) {
  const useCmd = isWin && (cmd === 'npm' || cmd === 'npx');
  const execCmd = useCmd ? 'cmd.exe' : cmd;
  const execArgs = useCmd ? ['/d', '/s', '/c', [cmd, ...args].join(' ')] : args;
  return spawnSync(execCmd, execArgs, { cwd, stdio: 'inherit', shell: false });
}

function ensureNodeModules() {
  if (fs.existsSync(path.join(appDir, 'node_modules'))) return;
  console.log('[dev] Installation initiale des dependances npm dans knit-app...');
  const res = runSyncCmd('npm', ['install'], appDir);
  if (res.status !== 0) process.exit(res.status ?? 1);
}

/** @param {string} scriptPath @param {string[]} args */
function spawnNodeScript(scriptPath, args) {
  if (!fs.existsSync(scriptPath)) {
    console.error(`[dev] Script introuvable: ${scriptPath}`);
    process.exit(1);
  }
  const child = spawn(process.execPath, [scriptPath, ...args], {
    cwd: appDir,
    stdio: 'inherit',
    shell: false,
  });

  const forwardSignal = (/** @type {NodeJS.Signals} */ sig) => {
    if (!child.killed) child.kill(sig);
  };
  process.on('SIGINT', () => forwardSignal('SIGINT'));
  process.on('SIGTERM', () => forwardSignal('SIGTERM'));
  child.on('exit', (code, signal) => {
    if (signal) process.exit(1);
    process.exit(code ?? 0);
  });
}

function runDesktop() {
  const cargoCheck = spawnSync('cargo', ['--version'], { cwd: root, encoding: 'utf8', shell: false });
  if (cargoCheck.status !== 0) {
    console.error('[dev] Erreur: cargo (Rust) est introuvable dans le PATH.');
    process.exit(1);
  }
  ensureNodeModules();
  const tauriCli = path.join(appDir, 'node_modules', '@tauri-apps', 'cli', 'tauri.js');
  const knitCoreDir = path.join(root, 'knit-core');
  console.log('[dev] Mode Desktop Tauri v2 (Vite HMR + watch src-tauri & knit-core)...');
  spawnNodeScript(tauriCli, ['dev', '--additional-watch-folders', knitCoreDir]);
}

function runWeb() {
  ensureNodeModules();
  const viteBin = path.join(appDir, 'node_modules', 'vite', 'bin', 'vite.js');
  console.log('[dev] Mode Web Vite HMR (http://localhost:5173)...');
  spawnNodeScript(viteBin, []);
}

function runTestWatch() {
  ensureNodeModules();
  const watchTargets = [
    { dir: path.join(root, 'knit-core', 'src'), kind: /** @type {'rust'} */ ('rust') },
    { dir: path.join(appDir, 'src-tauri', 'src'), kind: /** @type {'rust'} */ ('rust') },
    { dir: path.join(appDir, 'src'), kind: /** @type {'ts'} */ ('ts') },
  ];

  let running = false;
  let pendingRust = false;
  let pendingTs = false;
  /** @type {NodeJS.Timeout | null} */
  let timer = null;

  const executeBatch = () => {
    if (running) return;
    const doRust = pendingRust;
    const doTs = pendingTs;
    pendingRust = false;
    pendingTs = false;
    if (!doRust && !doTs) return;

    running = true;
    const stamp = new Date().toLocaleTimeString();
    if (doTs) {
      console.log(`\n[dev:test ${stamp}] Execution des tests TypeScript...`);
      const res = runSyncCmd('npm', ['run', '--silent', 'test:unit'], appDir);
      console.log(res.status === 0 ? '[dev:test] Tests TS: OK' : '[dev:test] Tests TS: ECHEC');
    }
    if (doRust) {
      console.log(`\n[dev:test ${stamp}] Execution des tests Rust (workspace)...`);
      const res = runSyncCmd('cargo', ['test', '--workspace', '--quiet'], root);
      console.log(res.status === 0 ? '[dev:test] Tests Rust: OK' : '[dev:test] Tests Rust: ECHEC');
    }
    running = false;
    if (pendingRust || pendingTs) scheduleFlush();
  };

  const scheduleFlush = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(executeBatch, 350);
  };

  /** @param {'rust'|'ts'} kind @param {string|null} filename */
  const onFileChange = (kind, filename) => {
    if (!filename) return;
    const clean = filename.replace(/\\/g, '/');
    if (kind === 'rust' && clean.endsWith('.rs')) {
      pendingRust = true;
      console.log(`[watch] Rust modifie: ${clean}`);
      scheduleFlush();
    } else if (kind === 'ts' && (clean.endsWith('.ts') || clean.endsWith('.tsx'))) {
      pendingTs = true;
      console.log(`[watch] TS modifie: ${clean}`);
      scheduleFlush();
    }
  };

  console.log('[dev:test] Surveillance continue active (Ctrl+C pour arreter)...');
  const watchers = watchTargets
    .filter((t) => fs.existsSync(t.dir))
    .map((t) => fs.watch(t.dir, { recursive: true }, (_ev, file) => onFileChange(t.kind, file ? String(file) : null)));

  const shutdown = () => {
    if (timer) clearTimeout(timer);
    for (const w of watchers) w.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  pendingTs = true;
  pendingRust = true;
  executeBatch();
}

const parsed = parseArgs(process.argv.slice(2));
if (parsed.help) {
  console.log(HELP_TEXT);
  process.exit(0);
}

if (parsed.mode === 'desktop') runDesktop();
else if (parsed.mode === 'web') runWeb();
else if (parsed.mode === 'test') runTestWatch();
else {
  console.error(`[dev] Mode inconnu "${parsed.mode}". Attendus: desktop | web | test`);
  process.exit(2);
}
