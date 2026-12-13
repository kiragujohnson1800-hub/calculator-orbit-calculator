const HISTORY_KEY = "orbitcalc-history-v1";
const THEME_KEY = "orbitcalc-theme";
const MODE_KEY = "orbitcalc-mode";

export function readHistory() {
  const stored = localStorage.getItem(HISTORY_KEY);
  if (!stored) return [];
  try {
    const entries = JSON.parse(stored);
    return Array.isArray(entries) ? entries.filter(entry =>
      entry && typeof entry.expression === "string" && typeof entry.result === "string"
    ) : [];
  } catch (error) {
    console.error("Could not read saved calculator history.", error);
    return [];
  }
}

export function saveHistory(entries) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
}

export function readTheme() {
  return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
}

export function saveTheme(theme) {
  localStorage.setItem(THEME_KEY, theme);
}

export function readMode() {
  const mode = localStorage.getItem(MODE_KEY);
  return ["basic", "scientific", "graphing", "converter", "programmer", "finance"].includes(mode) ? mode : "basic";
}

export function saveMode(mode) {
  localStorage.setItem(MODE_KEY, mode);
}
