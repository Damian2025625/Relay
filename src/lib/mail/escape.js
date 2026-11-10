/**
 * Escape a value for interpolation into HTML email markup.
 *
 * Task titles, board names and member names are all user-controlled, and the
 * digest/reminder templates build HTML by string interpolation. Without this a
 * title containing markup becomes live HTML in the recipient's mail client.
 */
export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Attribute-safe variant (quoted attributes are escaped by escapeHtml too). */
export function escapeAttr(value) {
  return escapeHtml(value);
}
