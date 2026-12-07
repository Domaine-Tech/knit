// @ts-check
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const mode = process.argv[2] || 'all';
const isWin = process.platform === 'win32';

/**
 * @param {string} label
 * @param {string} cmd
 * @param {string[]} args
 * @param {string} [cwd]
 */
function runStep(label, cmd, args, cwd = root) {
  const useCmdWrapper = isWin && (cmd === 'npm' || cmd === 'npx');
  const execCmd = useCmdWrapper ? 'cmd.exe' : cmd;
  const execArgs = useCmdWrapper ? ['/d', '/s', '/c', [cmd, ...args].join(' ')] : args;
  const res = spawnSync(execCmd, execArgs, {
    cwd,
    encoding: 'utf8',
    shell: false,
    env: { ...process.env, CARGO_TERM_COLOR: 'never', FORCE_COLOR: '0' },
  });
  if (res.status === 0) return null;

  const raw = `${res.stdout || ''}\n${res.stderr || ''}`;
  const filtered = raw
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter(
      (l) =>
        l.length > 0 &&
        !/^\s*(Compiling|Checking|Finished|Downloading|Downloaded|Blocking|Running unittests|Doc-tests)\b/.test(l)
    );
  const tail = filtered.slice(-45).join('\n');
  return `[FAIL:${label}]\n${tail || `Exit code ${res.status}`}`;
}

const appDir = path.join(root, 'knit-app');

/** @type {Record<string, Array<[string, string, string[], string?]>>} */
const SUITES = {
  version: [['version', 'node', ['scripts/check-version.js']]],
  lint: [
    ['oxlint', 'npm', ['run', '--silent', 'lint'], appDir],
    ['clippy', 'cargo', ['clippy', '--workspace', '--quiet', '--message-format=short']],
  ],
  typecheck: [
    ['tsc', 'npx', ['tsc', '-b'], appDir],
    ['cargo-check', 'cargo', ['check', '--workspace', '--quiet', '--message-format=short']],
  ],
  test: [
    ['ts-unit', 'npm', ['run', '--silent', 'test:unit'], appDir],
    ['cargo-test', 'cargo', ['test', '--workspace', '--quiet']],
  ],
};

const steps =
  mode === 'all'
    ? [
        ...SUITES.version,
        ...SUITES.lint,
        ['tsc', 'npx', ['tsc', '-b'], appDir],
        ...SUITES.test,
      ]
    : SUITES[mode];

if (!steps) {
  console.error(`Unknown mode "${mode}". Expected: all | version | lint | typecheck | test`);
  process.exit(2);
}

for (const [label, cmd, args, cwd] of steps) {
  const err = runStep(label, cmd, args, cwd);
  if (err) {
    console.error(err);
    process.exit(1);
  }
}

console.log(`OK (${mode}: 0 errors)`);
