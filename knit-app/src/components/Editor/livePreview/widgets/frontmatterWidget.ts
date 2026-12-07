import { WidgetType, type EditorView } from '@codemirror/view';
import { isLivePreviewVisualLocked } from '../visualLock';
import { createKnitSelectDom } from '../../../../utils/knitSelect';
import { CONVERTIBLE_DOC_TYPES } from '../../../../utils/docTypeRegistry';

/**
 * 5. Carte de Propriétés Frontmatter YAML (Style Obsidian Properties) — Édition visuelle inline
 */
export class FrontmatterPropertiesWidget extends WidgetType {
  private fmText: string;
  private from: number;
  private to: number;
  private ro?: ResizeObserver;

  constructor(fmText: string, from: number, to: number) {
    super();
    this.fmText = fmText;
    this.from = from;
    this.to = to;
  }

  eq(other: FrontmatterPropertiesWidget) {
    return other.fmText === this.fmText && other.from === this.from && other.to === this.to;
  }

  get estimatedHeight(): number {
    const propCount = this.fmText.split(/\r?\n/).filter((l) => l.includes(':')).length;
    return Math.max(50, 36 + propCount * 28 + 24);
  }

  coordsAt(dom: HTMLElement): DOMRect | null {
    return dom.getBoundingClientRect();
  }

  destroy() {
    if (this.ro) {
      this.ro.disconnect();
      this.ro = undefined;
    }
  }

  private updatePropertyLine(view: EditorView, key: string, newValue: string | null): void {
    if (isLivePreviewVisualLocked(view.state)) return;
    const raw = view.state.doc.sliceString(this.from, this.to);
    const lines = raw.split(/\r?\n/);
    const idx = lines.findIndex((l) => {
      const t = l.trim();
      if (!t || t === '---') return false;
      const c = t.indexOf(':');
      return c !== -1 && t.slice(0, c).trim() === key;
    });
    if (idx === -1) return;

    if (newValue === null) {
      lines.splice(idx, 1);
    } else {
      const indent = lines[idx].match(/^\s*/)?.[0] ?? '';
      lines[idx] = `${indent}${key}: ${newValue}`;
    }
    const nextFm = lines.join('\n');
    view.dispatch({ changes: { from: this.from, to: this.to, insert: nextFm } });
  }

  private addPropertyLine(view: EditorView, key: string, value: string): void {
    if (isLivePreviewVisualLocked(view.state)) return;
    const cleanKey = key.trim().replace(/:/g, '');
    if (!cleanKey) return;
    const raw = view.state.doc.sliceString(this.from, this.to);
    const lines = raw.split(/\r?\n/);
    const closeIdx = lines.length - 1;
    const insertIdx = lines[closeIdx]?.trim() === '---' ? closeIdx : lines.length;
    lines.splice(insertIdx, 0, `${cleanKey}: ${value.trim()}`);
    view.dispatch({ changes: { from: this.from, to: this.to, insert: lines.join('\n') } });
  }

  toDOM(view: EditorView): HTMLElement {
    const locked = isLivePreviewVisualLocked(view.state);
    const card = document.createElement('div');
    card.className = 'knit-properties-card';

    this.ro = new ResizeObserver(() => {
      view.requestMeasure();
    });
    this.ro.observe(card);

    const lines = this.fmText.split(/\r?\n/);
    const properties: { key: string; val: string }[] = [];

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed === '---') continue;
      const colonIdx = trimmed.indexOf(':');
      if (colonIdx !== -1) {
        const key = trimmed.slice(0, colonIdx).trim();
        const val = trimmed.slice(colonIdx + 1).trim();
        properties.push({ key, val });
      }
    }

    const header = document.createElement('div');
    header.className = 'knit-properties-header';

    const titleGroup = document.createElement('div');
    titleGroup.className = 'knit-properties-title-group';
    titleGroup.innerHTML = `
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <line x1="4" y1="21" x2="4" y2="14"></line>
        <line x1="4" y1="10" x2="4" y2="3"></line>
        <line x1="12" y1="21" x2="12" y2="12"></line>
        <line x1="12" y1="8" x2="12" y2="3"></line>
        <line x1="20" y1="21" x2="20" y2="16"></line>
        <line x1="20" y1="12" x2="20" y2="3"></line>
        <line x1="1" y1="14" x2="7" y2="14"></line>
        <line x1="9" y1="8" x2="15" y2="8"></line>
        <line x1="17" y1="16" x2="23" y2="16"></line>
      </svg>
      <span>Propriétés</span>
    `;
    const countBadge = document.createElement('span');
    countBadge.className = 'knit-properties-count-badge';
    countBadge.textContent = String(properties.length);
    titleGroup.appendChild(countBadge);

    const actionsGroup = document.createElement('div');
    actionsGroup.style.cssText = 'display:flex;align-items:center;gap:6px;';

    const grid = document.createElement('div');
    grid.className = 'knit-properties-grid';

    if (!locked) {
      const addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'knit-btn knit-btn-ghost';
      addBtn.style.cssText = 'height:20px;padding:0 6px;font-size:10.5px;';
      addBtn.textContent = '+ Propriété';
      addBtn.onmousedown = (e) => {
        e.preventDefault();
        e.stopPropagation();
      };
      addBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (grid.querySelector('.knit-prop-add-row')) return;
        const addRow = document.createElement('div');
        addRow.className = 'knit-property-row knit-prop-add-row';
        const kInput = document.createElement('input');
        kInput.type = 'text';
        kInput.className = 'knit-input';
        kInput.placeholder = 'clé';
        kInput.style.cssText = 'height:22px;width:100px;font-size:11px;';
        const vInput = document.createElement('input');
        vInput.type = 'text';
        vInput.className = 'knit-input';
        vInput.placeholder = 'valeur';
        vInput.style.cssText = 'height:22px;flex:1;min-width:100px;font-size:11px;';
        const okBtn = document.createElement('button');
        okBtn.type = 'button';
        okBtn.className = 'knit-btn knit-btn-primary';
        okBtn.style.cssText = 'height:22px;padding:0 8px;font-size:11px;';
        okBtn.textContent = 'OK';
        const commitAdd = () => {
          if (kInput.value.trim()) {
            this.addPropertyLine(view, kInput.value, vInput.value);
          } else {
            addRow.remove();
          }
        };
        okBtn.onclick = commitAdd;
        vInput.onkeydown = (ev) => {
          if (ev.key === 'Enter') {
            ev.preventDefault();
            commitAdd();
          } else if (ev.key === 'Escape') {
            addRow.remove();
          }
        };
        addRow.appendChild(kInput);
        addRow.appendChild(vInput);
        addRow.appendChild(okBtn);
        grid.appendChild(addRow);
        kInput.focus();
      };
      actionsGroup.appendChild(addBtn);
    }

    const editHint = document.createElement('div');
    editHint.className = 'knit-properties-edit-hint';
    editHint.setAttribute('data-tooltip', 'Éditer le YAML brut');
    editHint.style.cursor = 'pointer';
    editHint.innerHTML = `
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 20h9"></path>
        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
      </svg>
      <span>YAML</span>
    `;
    const activateYaml = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (isLivePreviewVisualLocked(view.state)) return;
      view.dispatch({
        selection: { anchor: Math.min(this.from + 4, this.to) },
        scrollIntoView: true,
      });
      view.focus();
    };
    editHint.onmousedown = activateYaml;
    editHint.onclick = activateYaml;
    actionsGroup.appendChild(editHint);

    header.appendChild(titleGroup);
    header.appendChild(actionsGroup);

    const stripQuotes = (v: string) => v.replace(/['"]/g, '');

    for (const prop of properties) {
      const row = document.createElement('div');
      row.className = 'knit-property-row';

      const keyEl = document.createElement('span');
      keyEl.className = 'knit-property-key';
      keyEl.textContent = prop.key;

      const valEl = document.createElement('span');
      valEl.className = 'knit-property-val';
      if (!locked) {
        valEl.style.cursor = 'pointer';
        valEl.setAttribute('data-tooltip', 'Cliquer pour modifier');
      }

      const lowerKey = prop.key.toLowerCase();
      const rawVal = prop.val;

      const renderDisplayValue = () => {
        valEl.textContent = '';
        if (lowerKey === 'type') {
          const pill = document.createElement('span');
          pill.className = 'knit-property-pill pill-primary';
          pill.textContent = stripQuotes(rawVal);
          valEl.appendChild(pill);
        } else if (lowerKey === 'statut' || lowerKey === 'status') {
          const pill = document.createElement('span');
          pill.className = 'knit-property-pill pill-status';
          const dot = document.createElement('span');
          dot.style.cssText = 'width:5px;height:5px;border-radius:50%;background-color:currentColor;';
          pill.appendChild(dot);
          pill.appendChild(document.createTextNode(stripQuotes(rawVal)));
          valEl.appendChild(pill);
        } else if (lowerKey === 'priorite' || lowerKey === 'priority') {
          const pClass = rawVal.includes('haut') || rawVal.includes('critique') ? 'p1' : rawVal.includes('moyen') ? 'p2' : 'p3';
          const badge = document.createElement('span');
          badge.className = `knit-priority-badge knit-priority-${pClass}`;
          badge.textContent = stripQuotes(rawVal);
          valEl.appendChild(badge);
        } else if (lowerKey === 'tags') {
          const clean = rawVal.replace(/^\[|\]$/g, '');
          const tags = clean.split(',').map((t) => stripQuotes(t.trim())).filter(Boolean);
          for (const t of tags) {
            const tagEl = document.createElement('span');
            tagEl.className = 'knit-preview-tag';
            tagEl.textContent = `#${t}`;
            valEl.appendChild(tagEl);
          }
        } else if (lowerKey === 'assigne' || lowerKey === 'assignee') {
          const mention = document.createElement('span');
          mention.className = 'knit-preview-mention';
          mention.textContent = `@${stripQuotes(rawVal)}`;
          valEl.appendChild(mention);
        } else if (lowerKey === 'echeance' || lowerKey === 'due' || lowerKey === 'date') {
          const dateSpan = document.createElement('span');
          dateSpan.className = 'knit-preview-date';
          const svgNs = 'http://www.w3.org/2000/svg';
          const svg = document.createElementNS(svgNs, 'svg');
          svg.setAttribute('width', '11');
          svg.setAttribute('height', '11');
          svg.setAttribute('viewBox', '0 0 24 24');
          svg.setAttribute('fill', 'none');
          svg.setAttribute('stroke', 'currentColor');
          svg.setAttribute('stroke-width', '2.2');
          svg.setAttribute('stroke-linecap', 'round');
          svg.setAttribute('stroke-linejoin', 'round');
          const rect = document.createElementNS(svgNs, 'rect');
          rect.setAttribute('x', '3');
          rect.setAttribute('y', '4');
          rect.setAttribute('width', '18');
          rect.setAttribute('height', '18');
          rect.setAttribute('rx', '2');
          rect.setAttribute('ry', '2');
          svg.appendChild(rect);
          for (const [x1, y1, x2, y2] of [
            ['16', '2', '16', '6'],
            ['8', '2', '8', '6'],
            ['3', '10', '21', '10'],
          ]) {
            const line = document.createElementNS(svgNs, 'line');
            line.setAttribute('x1', x1);
            line.setAttribute('y1', y1);
            line.setAttribute('x2', x2);
            line.setAttribute('y2', y2);
            svg.appendChild(line);
          }
          dateSpan.appendChild(svg);
          dateSpan.appendChild(document.createTextNode(stripQuotes(rawVal)));
          valEl.appendChild(dateSpan);
        } else if (lowerKey === 'id') {
          const code = document.createElement('code');
          code.className = 'knit-preview-code';
          code.textContent = stripQuotes(rawVal);
          valEl.appendChild(code);
        } else {
          valEl.textContent = rawVal.replace(/^["']|["']$/g, '');
        }
      };

      renderDisplayValue();

      if (!locked) {
        if (lowerKey === 'type' || lowerKey === 'statut' || lowerKey === 'status' || lowerKey === 'priorite' || lowerKey === 'priority') {
          const current = stripQuotes(rawVal);
          const baseOpts =
            lowerKey === 'type'
              ? CONVERTIBLE_DOC_TYPES.map((d) => ({ value: d.type, label: d.label }))
              : lowerKey === 'statut' || lowerKey === 'status'
              ? [
                  { value: 'a-faire', label: 'À faire' },
                  { value: 'en-cours', label: 'En cours' },
                  { value: 'termine', label: 'Terminé' },
                  { value: 'en-pause', label: 'En pause' },
                  { value: 'annule', label: 'Annulé' },
                ]
              : [
                  { value: 'basse', label: 'Basse' },
                  { value: 'moyenne', label: 'Moyenne' },
                  { value: 'haute', label: 'Haute' },
                  { value: 'critique', label: 'Critique' },
                ];
          const options = baseOpts.some((o) => o.value === current)
            ? baseOpts
            : [{ value: current, label: current }, ...baseOpts];

          valEl.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (valEl.querySelector('.knit-select-root')) return;
            valEl.textContent = '';
            const selectDom = createKnitSelectDom({
              value: current,
              options,
              stopEditorEvents: true,
              onChange: (nextVal) => {
                this.updatePropertyLine(view, prop.key, nextVal);
              },
            });
            valEl.appendChild(selectDom);
            const trigger = selectDom.querySelector('.knit-select-trigger') as HTMLElement | null;
            trigger?.click();
          };
        } else {
          valEl.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (valEl.querySelector('input')) return;
            valEl.textContent = '';
            const inp = document.createElement('input');
            inp.type = 'text';
            inp.className = 'knit-input';
            inp.value = rawVal;
            inp.style.cssText = 'height:22px;padding:2px 6px;font-size:11px;min-width:140px;';
            inp.onmousedown = (ev) => ev.stopPropagation();
            inp.onclick = (ev) => ev.stopPropagation();
            inp.onkeydown = (ev) => {
              ev.stopPropagation();
              if (ev.key === 'Enter') {
                ev.preventDefault();
                this.updatePropertyLine(view, prop.key, inp.value.trim());
              } else if (ev.key === 'Escape') {
                ev.preventDefault();
                renderDisplayValue();
              }
            };
            inp.onblur = () => {
              const trimmed = inp.value.trim();
              if (trimmed !== rawVal) {
                this.updatePropertyLine(view, prop.key, trimmed);
              } else {
                renderDisplayValue();
              }
            };
            valEl.appendChild(inp);
            inp.focus();
            inp.select();
          };
        }

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'knit-btn knit-btn-icon';
        delBtn.textContent = '×';
        delBtn.setAttribute('aria-label', `Supprimer ${prop.key}`);
        delBtn.setAttribute('data-tooltip', `Supprimer ${prop.key}`);
        delBtn.style.cssText = 'width:18px;height:18px;font-size:13px;opacity:0.45;margin-left:auto;';
        delBtn.onmouseenter = () => (delBtn.style.opacity = '1');
        delBtn.onmouseleave = () => (delBtn.style.opacity = '0.45');
        delBtn.onmousedown = (e) => {
          e.preventDefault();
          e.stopPropagation();
        };
        delBtn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.updatePropertyLine(view, prop.key, null);
        };
        row.appendChild(keyEl);
        row.appendChild(valEl);
        row.appendChild(delBtn);
      } else {
        row.appendChild(keyEl);
        row.appendChild(valEl);
      }
      grid.appendChild(row);
    }

    card.appendChild(header);
    card.appendChild(grid);
    return card;
  }

  ignoreEvent(_event: Event): boolean {
    return true;
  }
}
