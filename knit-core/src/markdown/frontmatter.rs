use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct FrontmatterDoc {
    pub has_frontmatter: bool,
    pub raw_frontmatter: Option<String>,
    pub fields: HashMap<String, String>,
    pub ordered_keys: Vec<String>,
    pub body: String,
}

/// Parse un document Markdown avec ou sans bloc Frontmatter YAML (--- ... ---)
/// Préserve rigoureusement le Markdown pur et l'intégrité des données sans reformater arbitrairement.
pub fn parse_frontmatter(content: &str) -> FrontmatterDoc {
    let clean = content.strip_prefix('\u{feff}').unwrap_or(content);
    let normalized = clean.replace("\r\n", "\n");

    let trimmed_start = normalized.trim_start();
    if !trimmed_start.starts_with("---") {
        return FrontmatterDoc {
            has_frontmatter: false,
            raw_frontmatter: None,
            fields: HashMap::new(),
            ordered_keys: Vec::new(),
            body: clean.to_string(),
        };
    }

    // On cherche la ligne de début `---` et la ligne de fin `---`
    let mut lines = normalized.split('\n');
    let first_line = lines.next();
    if first_line.map(|l| l.trim()) != Some("---") {
        return FrontmatterDoc {
            has_frontmatter: false,
            raw_frontmatter: None,
            fields: HashMap::new(),
            ordered_keys: Vec::new(),
            body: clean.to_string(),
        };
    }

    let mut fm_lines = Vec::new();
    let mut found_closing = false;
    let mut body_lines = Vec::new();

    for line in lines {
        if !found_closing {
            if line.trim() == "---" {
                found_closing = true;
            } else {
                fm_lines.push(line);
            }
        } else {
            body_lines.push(line);
        }
    }

    if !found_closing {
        // Pas de fermeture --- valide, on traite tout comme du corps
        return FrontmatterDoc {
            has_frontmatter: false,
            raw_frontmatter: None,
            fields: HashMap::new(),
            ordered_keys: Vec::new(),
            body: clean.to_string(),
        };
    }

    let raw_frontmatter = fm_lines.join("\n");
    let mut fields: HashMap<String, String> = HashMap::new();
    let mut ordered_keys: Vec<String> = Vec::new();
    let mut current_key: Option<String> = None;
    let mut pending_list: Vec<String> = Vec::new();

    let flush_pending_list =
        |key_opt: &Option<String>, list: &mut Vec<String>, map: &mut HashMap<String, String>| {
            if !list.is_empty() {
                if let Some(ref k) = key_opt {
                    map.insert(k.clone(), format!("[{}]", list.join(", ")));
                }
                list.clear();
            }
        };

    for line in &fm_lines {
        let trimmed = line.trim();
        if trimmed.starts_with('#') || trimmed.is_empty() {
            continue;
        }

        let is_indented = line.starts_with(' ') || line.starts_with('\t');

        if is_indented {
            if let Some(item_raw) = trimmed.strip_prefix("- ").or_else(|| (trimmed == "-").then_some("")) {
                let mut item = item_raw.trim();
                if ((item.starts_with('"') && item.ends_with('"'))
                    || (item.starts_with('\'') && item.ends_with('\'')))
                    && item.len() >= 2
                {
                    item = &item[1..item.len() - 1];
                }
                if !item.is_empty() {
                    pending_list.push(item.to_string());
                }
                continue;
            }
            if current_key.is_some() && !trimmed.contains(':') {
                if let Some(ref k) = current_key {
                    let prev = fields.get(k).cloned().unwrap_or_default();
                    let joined = if prev.is_empty() {
                        trimmed.to_string()
                    } else {
                        format!("{} {}", prev, trimmed)
                    };
                    fields.insert(k.clone(), joined);
                }
                continue;
            }
        }

        if let Some((k, v)) = trimmed.split_once(':') {
            flush_pending_list(&current_key, &mut pending_list, &mut fields);
            let key = k.trim().to_string();
            let mut val = v.trim();

            if ((val.starts_with('"') && val.ends_with('"'))
                || (val.starts_with('\'') && val.ends_with('\'')))
                && val.len() >= 2
            {
                val = &val[1..val.len() - 1];
            }

            if !fields.contains_key(&key) {
                ordered_keys.push(key.clone());
            }
            fields.insert(key.clone(), val.to_string());
            current_key = Some(key);
        }
    }
    flush_pending_list(&current_key, &mut pending_list, &mut fields);

    let body = body_lines.join("\n");

    FrontmatterDoc {
        has_frontmatter: true,
        raw_frontmatter: Some(raw_frontmatter),
        fields,
        ordered_keys,
        body,
    }
}

/// Met à jour ou insère une clé dans le frontmatter sans réordonner les clés existantes
/// et sans altérer le reste du corps Markdown.
pub fn update_frontmatter_field(content: &str, target_key: &str, new_value: &str) -> String {
    let clean = content.strip_prefix('\u{feff}').unwrap_or(content);
    let has_crlf = clean.contains("\r\n");
    let line_delim = if has_crlf { "\r\n" } else { "\n" };
    let normalized = clean.replace("\r\n", "\n");

    let doc = parse_frontmatter(&normalized);
    let target_key = target_key.trim();

    if !doc.has_frontmatter {
        // Si aucun frontmatter n'existe, on le crée en tête
        let body = normalized.strip_prefix('\n').unwrap_or(&normalized);
        let joined = format!("---\n{}: {}\n---\n\n{}", target_key, new_value, body);
        return if has_crlf { joined.replace('\n', "\r\n") } else { joined };
    }

    // On parcourt les lignes originales jusqu'à la fermeture `---`
    let lines: Vec<&str> = normalized.split('\n').collect();
    let mut end_fm_index = 0;
    let mut found_key_line = None;

    // Trouver la fermeture et la ligne de la clé
    let mut in_fm = false;
    for (idx, line) in lines.iter().enumerate() {
        let trimmed = line.trim();
        if trimmed == "---" {
            if !in_fm {
                in_fm = true;
            } else {
                end_fm_index = idx;
                break;
            }
        } else if in_fm {
            if let Some((k, _)) = trimmed.split_once(':') {
                if k.trim() == target_key {
                    found_key_line = Some(idx);
                }
            }
        }
    }

    let replacement_line = format!("{}: {}", target_key, new_value);

    let updated_lines: Vec<String> = if let Some(key_idx) = found_key_line {
        // Remplacement en place en préservant l'indentation d'origine
        let original_line = lines[key_idx];
        let indent = original_line
            .chars()
            .take_while(|c| c.is_whitespace())
            .collect::<String>();
        let new_line = format!("{}{}: {}", indent, target_key, new_value);
        let mut new_lines: Vec<String> = lines.iter().map(|s| s.to_string()).collect();
        new_lines[key_idx] = new_line;
        new_lines
    } else {
        // Insertion juste avant le `---` fermant
        let mut new_lines: Vec<String> = lines.iter().map(|s| s.to_string()).collect();
        new_lines.insert(end_fm_index, replacement_line);
        new_lines
    };

    updated_lines.join(line_delim)
}

/// Récupère la valeur d'un champ du frontmatter si présent
pub fn get_frontmatter_field(content: &str, target_key: &str) -> Option<String> {
    let doc = parse_frontmatter(content);
    doc.fields.get(target_key).cloned()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_frontmatter() {
        let content = r#"---
id: task-001
titre: Ma super tâche
statut: en-cours
priorite: haute
assigne: "Thomas"
tags: [front, p2p]
---

# Titre du Markdown

Contenu du fichier ici.
"#;

        let doc = parse_frontmatter(content);
        assert!(doc.has_frontmatter);
        assert_eq!(doc.fields.get("id").unwrap(), "task-001");
        assert_eq!(doc.fields.get("statut").unwrap(), "en-cours");
        assert_eq!(doc.fields.get("assigne").unwrap(), "Thomas");
        assert_eq!(doc.fields.get("priorite").unwrap(), "haute");
        assert_eq!(doc.ordered_keys.len(), 6);
        assert!(doc.body.contains("# Titre du Markdown"));
    }

    #[test]
    fn test_update_existing_frontmatter_field() {
        let content = r#"---
id: task-001
titre: Mon titre
statut: a-faire
priorite: moyenne
---

# Corps du document
"#;

        let updated = update_frontmatter_field(content, "statut", "termine");
        let doc = parse_frontmatter(&updated);
        assert_eq!(doc.fields.get("statut").unwrap(), "termine");
        assert_eq!(doc.fields.get("titre").unwrap(), "Mon titre");
        assert_eq!(doc.ordered_keys, vec!["id", "titre", "statut", "priorite"]);
        assert!(updated.contains("# Corps du document"));
    }

    #[test]
    fn test_insert_new_frontmatter_field() {
        let content = r#"---
id: task-002
titre: Test
---

Corps
"#;

        let updated = update_frontmatter_field(content, "statut", "en-cours");
        let doc = parse_frontmatter(&updated);
        assert_eq!(doc.fields.get("statut").unwrap(), "en-cours");
        assert_eq!(doc.fields.get("id").unwrap(), "task-002");
        assert!(doc.body.contains("Corps"));
    }

    #[test]
    fn test_add_frontmatter_to_bare_markdown() {
        let content = "# Sans frontmatter\nUn simple fichier.";
        let updated = update_frontmatter_field(content, "statut", "a-faire");
        let doc = parse_frontmatter(&updated);
        assert!(doc.has_frontmatter);
        assert_eq!(doc.fields.get("statut").unwrap(), "a-faire");
        assert!(doc.body.contains("# Sans frontmatter"));
    }

    #[test]
    fn test_crlf_frontmatter_preservation() {
        let content = "---\r\nid: task-crlf\r\nstatut: a-faire\r\n---\r\n\r\n# Titre CRLF\r\nContenu";
        let doc = parse_frontmatter(content);
        assert!(doc.has_frontmatter);
        assert_eq!(doc.fields.get("statut").unwrap(), "a-faire");

        let updated = update_frontmatter_field(content, "statut", "termine");
        assert!(updated.contains("\r\n"));
        let doc2 = parse_frontmatter(&updated);
        assert_eq!(doc2.fields.get("statut").unwrap(), "termine");
        assert!(updated.contains("# Titre CRLF"));
    }

    #[test]
    fn test_multiline_yaml_list_and_quoted_colon() {
        let content = r#"---
titre: "Knit: Guide"
tags:
  - rust
  - "p2p"
  - tauri
---

# Contenu
"#;
        let doc = parse_frontmatter(content);
        assert!(doc.has_frontmatter);
        assert_eq!(doc.fields.get("titre").unwrap(), "Knit: Guide");
        assert_eq!(doc.fields.get("tags").unwrap(), "[rust, p2p, tauri]");
    }
}
