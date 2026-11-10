// Figma link parsing + public preview fetching (no API token, no extra deps).
// Based on Figma's official embed URL regex:
// https://developers.figma.com/docs/embeds/resources/

const FIGMA_URL_REGEX = /https:\/\/[\w.-]+\.?figma\.com\/([\w-]+)\/([0-9a-zA-Z]{22,128})(?:\/.*)?$/;
const VALID_TYPES = new Set(["design", "board", "proto", "file", "deck", "buzz", "site", "slides"]);

export function parseFigmaUrl(raw) {
  if (typeof raw !== "string") return null;
  const url = raw.trim();
  const match = url.match(FIGMA_URL_REGEX);
  if (!match) return null;
  const [, type, key] = match;
  if (!VALID_TYPES.has(type)) return null;
  const rest = url.slice(url.indexOf(key) + key.length);
  const slug = rest.replace(/^\/+/, "").split(/[?#]/)[0];
  const name = slug ? decodeURIComponent(slug).replace(/-/g, " ").trim() : null;
  return { type, key, name: name || null, canonical: `https://www.figma.com/${type}/${key}/` };
}

function decodeEntities(str) {
  return str
    .replace(/&#47;/g, "/")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function extractMeta(html, property) {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']*)["']|` +
      `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${property}["']`,
    "i"
  );
  const m = html.match(re);
  const value = m && (m[1] || m[2]);
  return value ? decodeEntities(value) : null;
}

const previewCache = new Map(); // key -> { title, image, at }
const CACHE_TTL = 60 * 60 * 1000;

export async function fetchFigmaPreview(parsed) {
  const cached = previewCache.get(parsed.key);
  if (cached && Date.now() - cached.at < CACHE_TTL) {
    return { title: cached.title, image: cached.image };
  }

  const fallbackTitle = parsed.name || null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(parsed.canonical, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    const title = extractMeta(html, "og:title");
    const image = extractMeta(html, "og:image");
    const cleaned = title ? title.trim() : null;
    const usableTitle = cleaned && !/^figma\b/i.test(cleaned) ? cleaned : null;
    const preview = { title: usableTitle || fallbackTitle, image: image || null };
    previewCache.set(parsed.key, { ...preview, at: Date.now() });
    return preview;
  } catch {
    return { title: fallbackTitle, image: null };
  }
}
