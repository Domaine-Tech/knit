//! Gestion des blocs gérés par Knit dans les fichiers hybrides du harnais.

use crate::vault::hash::compute_blake3_hash;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HarnessMarkerStyle {
    HtmlComment,
    HashComment,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ManagedSpan {
    pub body: String,
    pub before: String,
    pub after: String,
}

/// Normalise les fins de ligne CRLF -> LF pour un hachage stable inter-OS.
pub fn normalize_newlines(input: &str) -> String {
    input.replace("\r\n", "\n")
}

/// Calcule le hash BLAKE3 d'un contenu normalisé en LF.
pub fn hash_normalized(input: &str) -> String {
    let norm = normalize_newlines(input);
    compute_blake3_hash(norm.as_bytes())
}

pub fn start_marker(id: &str, style: HarnessMarkerStyle) -> String {
    match style {
        HarnessMarkerStyle::HtmlComment => format!("<!-- knit:managed:start id=\"{id}\" -->"),
        HarnessMarkerStyle::HashComment => format!("# knit:managed:start id=\"{id}\""),
    }
}

pub fn end_marker(style: HarnessMarkerStyle) -> &'static str {
    match style {
        HarnessMarkerStyle::HtmlComment => "<!-- knit:managed:end -->",
        HarnessMarkerStyle::HashComment => "# knit:managed:end",
    }
}

pub fn render_managed_block(id: &str, style: HarnessMarkerStyle, body: &str) -> String {
    let start = start_marker(id, style);
    let end = end_marker(style);
    let clean_body = normalize_newlines(body).trim_matches('\n').to_string();
    format!("{start}\n{clean_body}\n{end}")
}

/// Assemble un document hybride (en-tête optionnel + bloc géré + pied libre utilisateur).
pub fn render_hybrid_document(
    header: &str,
    id: &str,
    style: HarnessMarkerStyle,
    managed_body: &str,
    user_footer: &str,
) -> String {
    let mut parts: Vec<String> = Vec::new();
    let clean_header = normalize_newlines(header).trim_end_matches('\n').to_string();
    if !clean_header.is_empty() {
        parts.push(clean_header);
    }
    parts.push(render_managed_block(id, style, managed_body));
    let clean_footer = normalize_newlines(user_footer).trim_matches('\n').to_string();
    if !clean_footer.is_empty() {
        parts.push(clean_footer);
    }
    let mut out = parts.join("\n\n");
    if !out.ends_with('\n') {
        out.push('\n');
    }
    out
}

/// Extrait le bloc géré exact ainsi que les tranches avant/après (normalisées en LF).
pub fn extract_managed_block(
    content: &str,
    id: &str,
    style: HarnessMarkerStyle,
) -> Option<ManagedSpan> {
    let norm = normalize_newlines(content);
    let start_tok = start_marker(id, style);
    let end_tok = end_marker(style);

    let start_pos = norm.find(&start_tok)?;
    let after_start_tok = start_pos + start_tok.len();
    let body_start = if norm[after_start_tok..].starts_with('\n') {
        after_start_tok + 1
    } else {
        after_start_tok
    };

    let rel_end = norm[body_start..].find(end_tok)?;
    let end_pos = body_start + rel_end;
    let body_raw = norm[body_start..end_pos].trim_end_matches('\n').to_string();
    let after_end_tok = end_pos + end_tok.len();

    (after_end_tok <= norm.len()).then_some(ManagedSpan {
        body: body_raw,
        before: norm[..after_start_tok].to_string(),
        after: norm[end_pos..].to_string(),
    })
}

/// Remplace uniquement l'intérieur du bloc géré en préservant 100 % du contenu hors marqueurs.
pub fn replace_managed_block(
    content: &str,
    id: &str,
    style: HarnessMarkerStyle,
    new_managed_body: &str,
) -> Option<String> {
    let span = extract_managed_block(content, id, style)?;
    let clean_body = normalize_newlines(new_managed_body)
        .trim_matches('\n')
        .to_string();
    let mut out = format!("{}\n{clean_body}\n{}", span.before, span.after);
    if !out.ends_with('\n') {
        out.push('\n');
    }
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrip_html_and_preserve_user_sections() {
        let doc = render_hybrid_document(
            "# Mon Coffre",
            "agents-core",
            HarnessMarkerStyle::HtmlComment,
            "Regle v1",
            "## Mes conventions\n- Perso 1",
        );
        let span =
            extract_managed_block(&doc, "agents-core", HarnessMarkerStyle::HtmlComment).unwrap();
        assert_eq!(span.body, "Regle v1");

        let updated = replace_managed_block(
            &doc,
            "agents-core",
            HarnessMarkerStyle::HtmlComment,
            "Regle v2\nLigne 2",
        )
        .unwrap();
        assert!(updated.contains("# Mon Coffre"));
        assert!(updated.contains("Regle v2\nLigne 2"));
        assert!(updated.contains("## Mes conventions\n- Perso 1"));
        assert!(!updated.contains("Regle v1"));
    }

    #[test]
    fn handles_hash_comments_and_crlf() {
        let crlf = "# Header\r\n# knit:managed:start id=\"aiignore-core\"\r\n.knit/\r\n# knit:managed:end\r\nsecrets/\r\n";
        let span =
            extract_managed_block(crlf, "aiignore-core", HarnessMarkerStyle::HashComment).unwrap();
        assert_eq!(span.body, ".knit/");
        let replaced = replace_managed_block(
            crlf,
            "aiignore-core",
            HarnessMarkerStyle::HashComment,
            ".knit/\n*.key",
        )
        .unwrap();
        assert!(replaced.contains("*.key"));
        assert!(replaced.contains("secrets/"));
        assert!(!replaced.contains("\r\n"));
    }

    #[test]
    fn missing_markers_returns_none() {
        assert!(extract_managed_block(
            "# Sans marqueur\ncontenu libre\n",
            "agents-core",
            HarnessMarkerStyle::HtmlComment
        )
        .is_none());
    }
}
