const KEY = "relay-theme";
const EVENT = "relay-theme-changed";

export function getStoredTheme() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

let animTimer = null;

export function applyTheme(theme) {
  try {
    if (theme) localStorage.setItem(KEY, theme);
    else localStorage.removeItem(KEY);
  } catch {}
  const dark = theme === "dark" || (!theme && window.matchMedia("(prefers-color-scheme: dark)").matches);
  // Animate the palette flip for ~350ms (see globals.css); rapid re-toggles
  // keep the class and just extend the removal timer.
  document.documentElement.classList.add("theme-transition");
  clearTimeout(animTimer);
  animTimer = setTimeout(() => {
    document.documentElement.classList.remove("theme-transition");
  }, 450);
  document.documentElement.classList.toggle("dark", dark);
  window.dispatchEvent(new Event(EVENT));
}

export function toggleTheme() {
  const isDark = document.documentElement.classList.contains("dark");
  const next = isDark ? "light" : "dark";
  applyTheme(next);
  return next;
}

// useSyncExternalStore source: current dark state, re-rendered on toggle or OS change
export function subscribeDark(cb) {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const handler = () => cb();
  window.addEventListener(EVENT, handler);
  mq.addEventListener("change", handler);
  return () => {
    window.removeEventListener(EVENT, handler);
    mq.removeEventListener("change", handler);
  };
}

export function getDarkSnapshot() {
  return document.documentElement.classList.contains("dark");
}

export function isDark() {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

export function getDarkServerSnapshot() {
  return false;
}
