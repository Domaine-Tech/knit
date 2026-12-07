import { toast } from '../stores/toastStore';
import { escapeThenAllowlist } from './htmlSanitize';
import { stripFrontmatterBody } from './slidesUtils';

function escapeAttr(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function isSafeLinkHref(rawUrl: string): boolean {
  const trimmed = rawUrl.trim().toLowerCase();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('#')
  );
}

function formatInlineMarkdown(raw: string): string {
  let out = escapeThenAllowlist(raw);
  out = out.replace(/`([^`]+)`/g, (_m, code: string) => `<code>${code}</code>`);
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
  out = out.replace(/~~(.+?)~~/g, '<del>$1</del>');
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, url: string) => {
    const cleanUrl = url.replace(/&amp;/g, '&').trim();
    if (!isSafeLinkHref(cleanUrl)) return label;
    return `<a href="${escapeAttr(cleanUrl)}" rel="noopener noreferrer">${label}</a>`;
  });
  out = out.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, target: string, alias?: string) => {
    return `<span class="wikilink">${alias || target}</span>`;
  });
  return out;
}

function markdownToHtmlBody(markdown: string): string {
  const body = stripFrontmatterBody(markdown);
  const lines = body.split(/\r?\n/);
  const htmlChunks: string[] = [];
  let inCode = false;
  let codeLines: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      htmlChunks.push('</ul>');
      inList = false;
    }
  };

  for (const line of lines) {
    if (line.trimStart().startsWith('```')) {
      closeList();
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        htmlChunks.push(`<pre><code>${escapeAttr(codeLines.join('\n'))}</code></pre>`);
        inCode = false;
      }
      continue;
    }

    if (inCode) {
      codeLines.push(line);
      continue;
    }

    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      closeList();
      const level = headingMatch[1].length;
      htmlChunks.push(`<h${level}>${formatInlineMarkdown(headingMatch[2])}</h${level}>`);
      continue;
    }

    if (/^>\s?/.test(line)) {
      closeList();
      htmlChunks.push(`<blockquote>${formatInlineMarkdown(line.replace(/^>\s?/, ''))}</blockquote>`);
      continue;
    }

    const listMatch = line.match(/^\s*[-*+]\s+(?:\[([ xX])\]\s+)?(.+)$/);
    if (listMatch) {
      if (!inList) {
        htmlChunks.push('<ul>');
        inList = true;
      }
      const checked = listMatch[1];
      const prefix =
        checked !== undefined
          ? `<input type="checkbox" disabled ${checked.toLowerCase() === 'x' ? 'checked' : ''} /> `
          : '';
      htmlChunks.push(`<li>${prefix}${formatInlineMarkdown(listMatch[2])}</li>`);
      continue;
    }

    closeList();
    if (!line.trim()) {
      htmlChunks.push('');
    } else if (/^---+$/.test(line.trim())) {
      htmlChunks.push('<hr />');
    } else {
      htmlChunks.push(`<p>${formatInlineMarkdown(line)}</p>`);
    }
  }

  closeList();
  if (inCode) {
    htmlChunks.push(`<pre><code>${escapeAttr(codeLines.join('\n'))}</code></pre>`);
  }
  return htmlChunks.join('\n');
}

/** Génère un document HTML5 autonome prêt pour export ou impression PDF. */
export function exportMarkdownToHtml(title: string, markdown: string): string {
  const safeTitle = escapeAttr(title || 'Document Knit');
  const bodyHtml = markdownToHtmlBody(markdown);
  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #18181b; background: #fff; max-width: 780px; margin: 40px auto; padding: 0 24px; line-height: 1.65; }
    h1, h2, h3, h4 { line-height: 1.3; margin-top: 1.4em; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background: #f4f4f5; padding: 2px 5px; border-radius: 4px; font-size: 0.9em; }
    pre { background: #f4f4f5; padding: 14px 16px; border-radius: 8px; overflow-x: auto; }
    pre code { background: transparent; padding: 0; }
    blockquote { margin: 12px 0; padding: 4px 14px; border-left: 3px solid #d4d4d8; color: #52525b; }
    .wikilink { color: #9a6b00; font-weight: 600; }
    hr { border: none; border-top: 1px solid #e4e4e7; margin: 24px 0; }
    @media print { body { margin: 0; max-width: none; } }
  </style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

export function downloadActiveNoteAsHtml(title: string, markdown: string): void {
  const html = exportMarkdownToHtml(title, markdown);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const cleanName = (title || 'note').replace(/[<>:"/\\|?*]/g, '-');
  link.href = url;
  link.download = `${cleanName}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  toast.success('Export HTML terminé', `${cleanName}.html`);
}

export function printActiveNote(title: string, markdown: string): void {
  const html = exportMarkdownToHtml(title, markdown);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 300);
  };

  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      cleanup();
      window.print();
      return;
    }
    win.addEventListener('afterprint', cleanup, { once: true });
    setTimeout(() => {
      win.focus();
      win.print();
      setTimeout(cleanup, 2000);
    }, 60);
  };

  iframe.srcdoc = html;
  document.body.appendChild(iframe);
}
