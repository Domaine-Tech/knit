import { vaultStore } from '../stores/vaultStore';
import { tabStore } from '../stores/tabStore';
import { getFlatFiles } from './treeUtils';

export interface NoteTemplate {
  name: string;
  content: string;
  source: 'vault' | 'builtin';
}

const BUILTIN_TEMPLATES: NoteTemplate[] = [
  {
    name: 'Réunion',
    source: 'builtin',
    content: `---
type: note
statut: brouillon
tags: [reunion]
date: {{date}}
---

# Réunion — {{title}}

- **Date** : {{date}} {{time}}
- **Participants** : 

## Ordre du jour
- 

## Décisions & Actions
- [ ] Action 1
`,
  },
  {
    name: 'Journal quotidien',
    source: 'builtin',
    content: `---
type: note
tags: [journal]
date: {{date}}
---

# {{date}} — {{title}}

## Objectifs du jour
- [ ] 

## Notes rapides

## Bilan de fin de journée
`,
  },
  {
    name: 'Fiche projet',
    source: 'builtin',
    content: `---
type: note
statut: actif
priorite: moyenne
tags: [projet]
date: {{date}}
---

# {{title}}

## Contexte & Objectif

## Jalons
- [ ] Cadrage
- [ ] Prototype
- [ ] Validation

## Ressources liées
- [[Accueil]]
`,
  },
  {
    name: 'Revue hebdo',
    source: 'builtin',
    content: `---
type: note
tags: [revue]
date: {{date}}
---

# Revue hebdomadaire — {{title}}

## Réalisations de la semaine
- 

## Points d’attention
- 

## Priorités semaine prochaine
- [ ] 
`,
  },
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Remplace les variables {{title}}, {{date}}, {{time}}, {{datetime}}. */
export function renderTemplateVariables(
  raw: string,
  title: string,
  now: Date = new Date()
): string {
  const dateStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const timeStr = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  return raw
    .replace(/\{\{\s*title\s*\}\}/gi, title)
    .replace(/\{\{\s*date\s*\}\}/gi, dateStr)
    .replace(/\{\{\s*time\s*\}\}/gi, timeStr)
    .replace(/\{\{\s*datetime\s*\}\}/gi, `${dateStr} ${timeStr}`);
}

export async function listAvailableTemplates(): Promise<NoteTemplate[]> {
  const allPaths = getFlatFiles(vaultStore.files);
  const templatePaths = allPaths.filter((p) => {
    const norm = p.replace(/\\/g, '/').toLowerCase();
    return (
      norm.endsWith('.md') &&
      (norm.startsWith('.knit/templates/') || norm.startsWith('templates/'))
    );
  });

  const vaultTemplates: NoteTemplate[] = [];
  for (const relPath of templatePaths) {
    try {
      const content = await vaultStore.readFile(relPath);
      const baseName = relPath.split('/').pop()?.replace(/\.md$/i, '') || relPath;
      vaultTemplates.push({ name: baseName, content, source: 'vault' });
    } catch {
      // ignorer modèle illisible
    }
  }

  const seenNames = new Set(vaultTemplates.map((t) => t.name.toLowerCase()));
  return [
    ...vaultTemplates,
    ...BUILTIN_TEMPLATES.filter((t) => !seenNames.has(t.name.toLowerCase())),
  ];
}

function sanitizeFileSlug(input: string): string {
  return input
    .trim()
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, ' ');
}

export async function createNoteFromTemplate(
  templateName: string,
  rawTitle: string
): Promise<string> {
  const templates = await listAvailableTemplates();
  const q = templateName.trim().toLowerCase();
  const chosen =
    templates.find((t) => t.name.toLowerCase() === q) ||
    templates.find((t) => t.name.toLowerCase().includes(q)) ||
    BUILTIN_TEMPLATES[0];

  const cleanTitle = sanitizeFileSlug(rawTitle) || 'Sans titre';
  const rendered = renderTemplateVariables(chosen.content, cleanTitle);

  const existing = new Set(getFlatFiles(vaultStore.files).map((p) => p.toLowerCase()));
  let candidate = `${cleanTitle}.md`;
  let counter = 2;
  while (existing.has(candidate.toLowerCase())) {
    candidate = `${cleanTitle} (${counter}).md`;
    counter++;
  }

  await vaultStore.createFile(candidate, rendered);
  tabStore.openTab(candidate, false, rendered);
  return candidate;
}
