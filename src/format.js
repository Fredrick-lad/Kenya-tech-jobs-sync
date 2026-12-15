import { escapeHtml } from "./utils.js";

export function formatTextBlockToHtml(text = "") {
  return escapeHtml(text)
    .split(/\n{2,}/)
    .map((para) => `<p style="margin: 0 0 12px 0; line-height: 1.55;">${para.replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function inline(text = "") {
  return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

// Converts the CV markdown to simple HTML that Google Drive imports as a Google Doc.
export function markdownResumeToDocHtml(markdown = "") {
  const parts = [];
  let inList = false;
  const closeList = () => {
    if (inList) {
      parts.push("</ul>");
      inList = false;
    }
  };

  for (const raw of String(markdown).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      closeList();
      continue;
    }
    if (/^[-*•]\s+/.test(line)) {
      if (!inList) {
        parts.push('<ul style="margin: 4px 0 10px 20px; padding: 0;">');
        inList = true;
      }
      parts.push(`<li style="margin-bottom: 4px; line-height: 1.4;">${inline(line.replace(/^[-*•]\s+/, ""))}</li>`);
      continue;
    }
    closeList();
    if (line.startsWith("### ")) {
      parts.push(`<h3 style="margin: 10px 0 3px 0; font-size: 11.5pt; color: #111827;">${inline(line.slice(4))}</h3>`);
    } else if (line.startsWith("## ")) {
      parts.push(
        `<h2 style="margin: 14px 0 6px 0; font-size: 12pt; text-transform: uppercase; letter-spacing: 0.4px; border-bottom: 1px solid #9ca3af; padding-bottom: 2px; color: #111827;">${inline(line.slice(3))}</h2>`
      );
    } else if (line.startsWith("# ")) {
      parts.push(`<h1 style="margin: 0 0 4px 0; font-size: 18pt; color: #111827;">${inline(line.slice(2))}</h1>`);
    } else {
      parts.push(`<p style="margin: 3px 0 6px 0; line-height: 1.45;">${inline(line)}</p>`);
    }
  }
  closeList();

  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>body{font-family:Arial,Helvetica,sans-serif;font-size:10.5pt;color:#1f2937;line-height:1.45;}</style></head><body>${parts.join("\n")}</body></html>`;
}
