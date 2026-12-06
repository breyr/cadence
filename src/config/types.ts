import { DEFAULT_KEYBINDINGS, type KeybindingsMap } from './keybindings';

export type ThemePreset = 'system' | 'light' | 'dark' | 'sepia';

export interface ThemeConfig {
  preset: ThemePreset;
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
    preset: 'system',
  },
  typography: {
    font_family: 'Inter, system-ui, sans-serif',
    mono_font_family: 'JetBrains Mono, ui-monospace, monospace',
    base_size_px: 17,
    line_height: 1.7,
    column_width_px: 720,
    heading_scales: {
      h1: 2.0,
      h2: 1.6,
      h3: 1.35,
      h4: 1.15,
      h5: 1.05,
      h6: 0.95,
    },
  },
  toc: {
    dim_while_typing: true,
    width_px: 240,
  },
  editor: {
    auto_save: false,
    recovery_debounce_ms: 1000,
    spellcheck: true,
  },
  keybindings: { ...DEFAULT_KEYBINDINGS },
};
