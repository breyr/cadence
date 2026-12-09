import { useCallback, useEffect, useState } from 'react';
import type { CadenceBridge } from '../files/ipcBridge';
import { useSubscription } from '../hooks/useSubscription';
import {
  DEFAULT_APP_CONFIG,
  type AppConfig,
  type OmarchyTheme,
  type ThemePreset,
} from './types';

const USER_THEME_STYLE_ID = 'cadence-user-theme';
const STATUS_DURATION_MS = 4000;

const OMARCHY_COLOR_VARS = [
  '--cadence-bg',
  '--cadence-surface',
  '--cadence-popover',
  '--cadence-fg',
  '--cadence-fg-muted',
  '--cadence-border',
  '--cadence-accent',
  '--cadence-accent-soft',
  '--cadence-code-bg',
  '--cadence-selection',
] as const;

function resolveThemePreset(
  preset: ThemePreset,
  omarchyTheme: OmarchyTheme | null,
): 'light' | 'dark' | 'sepia' {
  if (preset === 'omarchy') {
    return omarchyTheme?.mode === 'light' ? 'light' : 'dark';
  }
  if (preset !== 'system') {
    return preset;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function applyOmarchyThemeToDocument(
  theme: OmarchyTheme | null,
  enabled: boolean,
  doc: Document = document,
): void {
  const root = doc.documentElement;
  if (!enabled || !theme) {
    for (const cssVar of OMARCHY_COLOR_VARS) {
      root.style.removeProperty(cssVar);
    }
    return;
  }

  const bg = theme.background;
  const fg = theme.bright_foreground ?? theme.foreground;
  const muted = theme.dark_foreground ?? theme.muted;
  const popover = theme.dark_background ?? theme.lighter_background ?? bg;
  const accent = theme.accent;
  const codeBg = theme.lighter_background ?? theme.dark_background;
  const selection = theme.selection;

  if (bg) {
    root.style.setProperty('--cadence-bg', bg);
    root.style.setProperty('--cadence-surface', bg);
  }
  if (popover) root.style.setProperty('--cadence-popover', popover);
  if (fg) root.style.setProperty('--cadence-fg', fg);
  if (muted) root.style.setProperty('--cadence-fg-muted', muted);
  if (theme.muted) root.style.setProperty('--cadence-border', theme.muted);
  if (accent) root.style.setProperty('--cadence-accent', accent);
  if (selection) {
    root.style.setProperty('--cadence-selection', selection);
    root.style.setProperty('--cadence-accent-soft', selection);
  }
  if (codeBg) root.style.setProperty('--cadence-code-bg', codeBg);
}

export function applyConfigToDocument(
  config: AppConfig,
  omarchyTheme: OmarchyTheme | null = null,
  doc: Document = document,
): void {
  const root = doc.documentElement;
  root.setAttribute('data-theme', resolveThemePreset(config.theme.preset, omarchyTheme));
  applyOmarchyThemeToDocument(omarchyTheme, config.theme.preset === 'omarchy', doc);
  const clampedOpacity = Math.min(1, Math.max(0.2, config.theme.opacity));
  root.style.setProperty('--cadence-opacity', String(clampedOpacity));
  root.style.setProperty('--cadence-font', config.typography.font_family);
  root.style.setProperty('--cadence-font-mono', config.typography.mono_font_family);
  root.style.setProperty('--cadence-font-size', `${config.typography.base_size_px}px`);
  root.style.setProperty('--cadence-line-height', String(config.typography.line_height));
  root.style.setProperty('--cadence-column-width', `${config.typography.column_width_px}px`);
  root.style.setProperty('--cadence-page-margin', `${config.typography.page_margin_px}px`);
  root.style.setProperty('--cadence-h1-scale', String(config.typography.heading_scales.h1));
  root.style.setProperty('--cadence-h2-scale', String(config.typography.heading_scales.h2));
  root.style.setProperty('--cadence-h3-scale', String(config.typography.heading_scales.h3));
  root.style.setProperty('--cadence-h4-scale', String(config.typography.heading_scales.h4));
  root.style.setProperty('--cadence-h5-scale', String(config.typography.heading_scales.h5));
  root.style.setProperty('--cadence-h6-scale', String(config.typography.heading_scales.h6));
  root.style.setProperty('--cadence-toc-width', `${config.toc.width_px}px`);
}

export function injectUserCss(css: string, doc: Document = document): void {
  let styleEl = doc.getElementById(USER_THEME_STYLE_ID);
  if (!styleEl) {
    styleEl = doc.createElement('style');
    styleEl.id = USER_THEME_STYLE_ID;
    doc.head.appendChild(styleEl);
  }
  styleEl.textContent = css;
}

export interface LiveConfigState {
  /** True once the saved config and theme are applied to the page. */
  isLoaded: boolean;
  config: AppConfig;
  statusMessage: string | null;
}

export function useLiveConfig(bridge: CadenceBridge): LiveConfigState {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG);
  const [omarchyTheme, setOmarchyTheme] = useState<OmarchyTheme | null>(null);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  // An object, so that showing the same message again restarts its timeout.
  const [status, setStatus] = useState<{ text: string } | null>(null);

  const flashStatus = useCallback((text: string | null) => {
    setStatus(text ? { text } : null);
  }, []);

  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(null), STATUS_DURATION_MS);
    return () => clearTimeout(timer);
  }, [status]);

  useEffect(() => {
    applyConfigToDocument(config, omarchyTheme);
  }, [config, omarchyTheme]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [loadedConfig, loadedCss, loadedOmarchy] = await Promise.all([
        bridge.loadConfig(),
        bridge.loadUserCss(),
        bridge.loadOmarchyTheme(),
      ]);
      if (!active) return;

      setConfig(loadedConfig.config);
      setOmarchyTheme(loadedOmarchy);
      applyConfigToDocument(loadedConfig.config, loadedOmarchy);
      injectUserCss(loadedCss);
      setIsLoaded(true);
      if (loadedConfig.error) {
        flashStatus(`Config error: ${loadedConfig.error}`);
      }
    })();
    return () => {
      active = false;
    };
  }, [bridge, flashStatus]);

  const listenForConfig = useCallback(
    () =>
      bridge.onConfigChanged((result) => {
        setConfig(result.config);
        flashStatus(result.error ? `Config error: ${result.error}` : 'Config reloaded');
      }),
    [bridge, flashStatus],
  );
  const listenForUserCss = useCallback(
    () =>
      bridge.onUserCssChanged((css) => {
        injectUserCss(css);
        flashStatus('Theme CSS reloaded');
      }),
    [bridge, flashStatus],
  );
  const listenForOmarchyTheme = useCallback(
    () => bridge.onOmarchyThemeChanged(setOmarchyTheme),
    [bridge],
  );

  // Subscribing after the first load keeps a stale load from overwriting a newer change.
  useSubscription(isLoaded ? listenForConfig : null);
  useSubscription(isLoaded ? listenForUserCss : null);
  useSubscription(isLoaded ? listenForOmarchyTheme : null);

  return { isLoaded, config, statusMessage: status?.text ?? null };
}
