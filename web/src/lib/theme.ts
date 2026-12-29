export type ThemePreference = "system" | "light" | "dark"

const THEME_KEY = "short-url-admin-theme"

export function readThemePreference(): ThemePreference {
  const stored = localStorage.getItem(THEME_KEY)
  if (stored === "light" || stored === "dark" || stored === "system") {
    return stored
  }
  return "system"
}

export function applyThemePreference(preference: ThemePreference): void {
  const dark =
    preference === "dark" ||
    (preference === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
  document.documentElement.classList.toggle("dark", dark)
  document.documentElement.style.colorScheme = dark ? "dark" : "light"
}

export function saveThemePreference(preference: ThemePreference): void {
  try {
    localStorage.setItem(THEME_KEY, preference)
  } catch {
    // Ignore storage failures (for example disabled storage).
  }
  applyThemePreference(preference)
}

export function nextThemePreference(current: ThemePreference): ThemePreference {
  if (current === "system") return "light"
  if (current === "light") return "dark"
  return "system"
}
