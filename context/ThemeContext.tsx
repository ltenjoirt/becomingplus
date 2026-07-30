import React, { createContext, useContext, useState, useEffect, useMemo } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { themes, ThemeColors, ThemeId } from "../constants/Themes";
import { deriveSemanticTokens, SemanticTokens } from "../constants/semanticTokens";

const DARK_MODE_ENABLED = true;

// ── Public types ──────────────────────────────────────────────────────────────

// Full color object available via useTheme().colors — base tokens + semantic tokens.
// Components should prefer semantic tokens (brandTint, cardGradient, etc.) over
// inline darkMode ternaries.
export type FullThemeColors = ThemeColors & SemanticTokens;

type ThemeContextType = {
  themeId:    ThemeId;            // always "usplus" now — one official theme
  darkMode:   boolean;
  colors:     FullThemeColors;
  setThemeId: (id: ThemeId) => void; // retained no-op for API compatibility
  setDarkMode:(dark: boolean) => void;
};

// ─────────────────────────────────────────────────────────────────────────────

const ThemeContext = createContext<ThemeContextType>({
  themeId:    "usplus",
  darkMode:   false,
  colors:     {
    ...themes.usplus.light,
    ...deriveSemanticTokens(themes.usplus.light, false),
  },
  setThemeId:  () => {},
  setDarkMode: () => {},
});

// Only the Light/Dark preference is persisted now. The old value stored
// { id, dark } — we read it for backward compatibility, ignore any `id`
// (auto-migrating every alternate theme back to Us+ Classic), and keep `dark`.
const STORAGE_KEY = "usplus_theme_v1";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [darkMode, setDarkModeState] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(val => {
      if (!val) return;
      try {
        const saved = JSON.parse(val);
        // Preserve the user's existing Light/Dark choice; drop any theme id.
        if (DARK_MODE_ENABLED && saved?.dark !== undefined) setDarkModeState(!!saved.dark);
      } catch {}
    });
  }, []);

  const persist = (dark: boolean) => {
    // Store Us+ Classic explicitly so any older reader still resolves a valid id.
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ id: "usplus", dark }));
  };

  // Us+ has one official theme; selecting a theme is a no-op (kept so existing
  // callers — e.g. onboarding — don't break).
  const setThemeId = (_id: ThemeId) => {};

  const setDarkMode = (dark: boolean) => {
    if (!DARK_MODE_ENABLED) return;
    setDarkModeState(dark);
    persist(dark);
  };

  const effectiveDark = DARK_MODE_ENABLED && darkMode;

  const colors = useMemo<FullThemeColors>(() => {
    const base = effectiveDark ? themes.usplus.dark : themes.usplus.light;
    return { ...base, ...deriveSemanticTokens(base, effectiveDark) };
  }, [effectiveDark]);

  return (
    <ThemeContext.Provider value={{ themeId: "usplus", darkMode: effectiveDark, colors, setThemeId, setDarkMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
