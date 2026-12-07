/**
 * Parseur et sérialiseur lossless pour tableaux Markdown GFM (`| A | B |`).
 */

export type GfmAlign = 'left' | 'center' | 'right' | 'none';

export interface GfmTableDocument {
  prefix: string;
  headers: string[];
  alignments: GfmAlign[];
  rows: string[][];
  suffix: string;
}

const DELIM_CELL_RE = /^:?-{2,}:?$/;

function splitPipeRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  return trimmed.split('|').map((c) => c.trim());
}

function parseAlignments(delimLine: string): GfmAlign[] | null {
  const cells = splitPipeRow(delimLine);
  if (cells.length === 0) return null;
  const aligns: GfmAlign[] = [];
  for (const c of cells) {
    const clean = c.trim();
    if (!DELIM_CELL_RE.test(clean)) return null;
    const left = clean.startsWith(':');
    const right = clean.endsWith(':');
    if (left && right) aligns.push('center');
    else if (right) aligns.push('right');
    else if (left) aligns.push('left');
    else aligns.push('none');
  }
  return aligns;
}

/** Détecte la présence d'un tableau GFM valide (hors frontmatter et blocs de code). */
export function hasGfmTable(content: string): boolean {
  return parseGfmTableDocument(content) !== null;
}

export function parseGfmTableDocument(content: string): GfmTableDocument | null {
  const lines = content.split(/\r?\n/);
  let i = 0;

  if (lines[0]?.trim() === '---') {
    i = 1;
    while (i < lines.length && lines[i].trim() !== '---') i++;
    if (i < lines.length) i++;
  }

  let inFence = false;
  for (; i < lines.length - 1; i++) {
    const line = lines[i].trim();
    if (/^```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (!line.includes('|')) continue;

    const aligns = parseAlignments(lines[i + 1]);
    if (!aligns) continue;

    const headers = splitPipeRow(lines[i]);
    if (headers.length !== aligns.length) continue;

    const prefix = lines.slice(0, i).join('\n');
    const rows: string[][] = [];
    let endIdx = i + 2;
    while (endIdx < lines.length) {
      const rLine = lines[endIdx].trim();
      if (!rLine || !rLine.includes('|')) break;
      const cells = splitPipeRow(rLine);
      const normalized = Array.from({ length: headers.length }, (_, idx) => cells[idx] ?? '');
      rows.push(normalized);
      endIdx++;
    }
    const suffix = lines.slice(endIdx).join('\n');

    return { prefix, headers, alignments: aligns, rows, suffix };
  }

  return null;
}

export function serializeGfmTableDocument(doc: GfmTableDocument): string {
  const colCount = doc.headers.length;
  const esc = (v: string) => v.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
  const headerLine = `| ${doc.headers.map(esc).join(' | ')} |`;
  const delimLine = `| ${Array.from({ length: colCount }, (_, idx) => {
    const a = doc.alignments[idx] || 'none';
    if (a === 'center') return ':---:';
    if (a === 'right') return '---:';
    if (a === 'left') return ':---';
    return '---';
  }).join(' | ')} |`;
  const rowLines = doc.rows.map(
    (r) => `| ${Array.from({ length: colCount }, (_, idx) => esc(r[idx] ?? '')).join(' | ')} |`
  );

  const tableBlock = [headerLine, delimLine, ...rowLines].join('\n');
  const parts: string[] = [];
  if (doc.prefix) parts.push(doc.prefix);
  parts.push(tableBlock);
  if (doc.suffix) parts.push(doc.suffix);
  return parts.join('\n');
}
