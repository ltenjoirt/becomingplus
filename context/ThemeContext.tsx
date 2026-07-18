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
  themeId:    ThemeId;
  darkMode:   boolean;
  colors:     FullThemeColors;
  setThemeId: (id: ThemeId) => void;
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

const STORAGE_KEY = "usplus_theme_v1";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId,  setThemeIdState]  = useState<ThemeId>("usplus");
  const [darkMode, setDarkModeState] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(val => {
      if (!val) return;
      try {
        const { id, dark } = JSON.parse(val);
        if (id) setThemeIdState(id as ThemeId);
        if (DARK_MODE_ENABLED && dark !== undefined) setDarkModeState(dark);
      } catch {}
    });
  }, []);

  const persist = (id: ThemeId, dark: boolean) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ id, dark }));
  };

  const setThemeId = (id: ThemeId) => {
    setThemeIdState(id);
    persist(id, darkMode);
  };

  const setDarkMode = (dark: boolean) => {
    if (!DARK_MODE_ENABLED) return;
    setDarkModeState(dark);
    persist(themeId, dark);
  };

  const effectiveDark = DARK_MODE_ENABLED && darkMode;

  const colors = useMemo<FullThemeColors>(() => {
    const t    = themes[themeId] ?? themes.usplus;
    const base = effectiveDark ? t.dark : t.light;
    return { ...base, ...deriveSemanticTokens(base, effectiveDark) };
  }, [themeId, effectiveDark]);

  return (
    <ThemeContext.Provider value={{ themeId, darkMode: effectiveDark, colors, setThemeId, setDarkMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
