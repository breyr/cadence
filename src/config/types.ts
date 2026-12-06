import { DEFAULT_KEYBINDINGS, type KeybindingsMap } from './keybindings';

export type ThemePreset = 'omarchy' | 'system' | 'light' | 'dark' | 'sepia';

export interface OmarchyTheme {
  mode: string | null;
  background: string | null;
  dark_background: string | null;
  lighter_background: string | null;
  foreground: string | null;
  bright_foreground: string | null;
  dark_foreground: string | null;
  muted: string | null;
  accent: string | null;
  selection: string | null;
}

export interface ThemeConfig {
  preset: ThemePreset;
  opacity: number;
}

export interface HeadingScalesConfig {
  h1: number;
  h2: number;
  h3: number;
  h4: number;
  h5: number;
  h6: number;
}

export interface TypographyConfig {
  font_family: string;
  mono_font_family: string;
  base_size_px: number;
  line_height: number;
  column_width_px: number;
  page_margin_px: number;
  heading_scales: HeadingScalesConfig;
}

export interface TocConfig {
  dim_while_typing: boolean;
  width_px: number;
}

export interface EditorConfig {
  auto_save: boolean;
  recovery_debounce_ms: number;
  spellcheck: boolean;
}

export interface AppConfig {
  theme: ThemeConfig;
  typography: TypographyConfig;
  toc: TocConfig;
  editor: EditorConfig;
  keybindings: KeybindingsMap;
}

export interface ConfigLoadResult {
  config: AppConfig;
  error: string | null;
}

export const DEFAULT_APP_CONFIG: AppConfig = {
  theme: {
    preset: 'omarchy',
    opacity: 0.92,
  },
  typography: {
    font_family: "'iA Writer Mono S', 'JetBrainsMono Nerd Font', 'JetBrains Mono', ui-monospace, monospace",
    mono_font_family: "'iA Writer Mono S', 'JetBrainsMono Nerd Font', 'JetBrains Mono', ui-monospace, monospace",
    base_size_px: 17,
    line_height: 1.85,
    column_width_px: 640,
    page_margin_px: 96,
    heading_scales: {
      h1: 1.75,
      h2: 1.45,
      h3: 1.25,
      h4: 1.12,
      h5: 1.04,
      h6: 0.96,
    },
  },
  toc: {
    dim_while_typing: true,
    width_px: 220,
  },
  editor: {
    auto_save: false,
    recovery_debounce_ms: 1000,
    spellcheck: true,
  },
  keybindings: { ...DEFAULT_KEYBINDINGS },
};
