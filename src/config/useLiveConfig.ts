import { useEffect, useState } from 'react';
import type { CadenceBridge } from '../files/ipcBridge';
import { DEFAULT_APP_CONFIG, type AppConfig, type ThemePreset } from './types';

const USER_THEME_STYLE_ID = 'cadence-user-theme';

function resolveThemePreset(preset: ThemePreset): 'light' | 'dark' | 'sepia' {
  if (preset !== 'system') {
    return preset;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function applyConfigToDocument(config: AppConfig, doc: Document = document): void {
  const root = doc.documentElement;
  root.setAttribute('data-theme', resolveThemePreset(config.theme.preset));
  root.style.setProperty('--cadence-font', config.typography.font_family);
  root.style.setProperty('--cadence-font-mono', config.typography.mono_font_family);
  root.style.setProperty('--cadence-font-size', `${config.typography.base_size_px}px`);
  root.style.setProperty('--cadence-line-height', String(config.typography.line_height));
  root.style.setProperty('--cadence-column-width', `${config.typography.column_width_px}px`);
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
  config: AppConfig;
  statusMessage: string | null;
}

export function useLiveConfig(bridge: CadenceBridge): LiveConfigState {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    applyConfigToDocument(config);
  }, [config]);

  useEffect(() => {
    let active = true;
    let unlistenConfig: (() => void) | null = null;
    let unlistenCss: (() => void) | null = null;
    let statusTimer: ReturnType<typeof setTimeout> | null = null;

    const flashStatus = (msg: string | null) => {
      if (statusTimer) {
        clearTimeout(statusTimer);
        statusTimer = null;
      }
      setStatusMessage(msg);
      if (msg) {
        statusTimer = setTimeout(() => {
          if (active) setStatusMessage(null);
        }, 4000);
      }
    };

    void (async () => {
      const [loadedConfig, loadedCss] = await Promise.all([
        bridge.loadConfig(),
        bridge.loadUserCss(),
      ]);
      if (!active) return;

      setConfig(loadedConfig.config);
      applyConfigToDocument(loadedConfig.config);
      injectUserCss(loadedCss);
      if (loadedConfig.error) {
        flashStatus(`Config error: ${loadedConfig.error}`);
      }

      unlistenConfig = await bridge.onConfigChanged((result) => {
        if (!active) return;
        setConfig(result.config);
        applyConfigToDocument(result.config);
        if (result.error) {
          flashStatus(`Config error: ${result.error}`);
        } else {
          flashStatus('Config reloaded');
        }
      });

      unlistenCss = await bridge.onUserCssChanged((css) => {
        if (!active) return;
        injectUserCss(css);
        flashStatus('Theme CSS reloaded');
      });
    })();

    return () => {
      active = false;
      if (statusTimer) clearTimeout(statusTimer);
      unlistenConfig?.();
      unlistenCss?.();
    };
  }, [bridge]);

  return { config, statusMessage };
}
