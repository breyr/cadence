import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { open, save } from '@tauri-apps/plugin-dialog';
import { DEFAULT_APP_CONFIG, type ConfigLoadResult, type OmarchyTheme } from '../config/types';

export interface RecoverySnapshot {
  file_path: string | null;
  content: string;
  updated_at: number;
}

export interface UiState {
  toc_open: boolean;
  recent_files: string[];
  font_family?: string | null;
}

export interface CadenceBridge {
  getInitialFile: () => Promise<string | null>;
  takePendingOpen: () => Promise<string | null>;
  onFileOpenRequested: (handler: () => void) => Promise<() => void>;
  readFile: (path: string) => Promise<string>;
  writeFile: (path: string, content: string) => Promise<void>;
  loadConfig: () => Promise<ConfigLoadResult>;
  loadUserCss: () => Promise<string>;
  loadOmarchyTheme: () => Promise<OmarchyTheme | null>;
  saveRecovery: (filePath: string | null, content: string) => Promise<void>;
  loadRecovery: () => Promise<RecoverySnapshot | null>;
  clearRecovery: () => Promise<void>;
  loadUiState: () => Promise<UiState>;
  saveUiState: (state: UiState) => Promise<void>;
  openMarkdownDialog: () => Promise<string | null>;
  saveMarkdownDialog: (defaultPath?: string | null) => Promise<string | null>;
  confirmDiscard: (message: string) => Promise<boolean>;
  /** The window starts hidden so an unpainted page is never visible. */
  showWindow: () => Promise<void>;
  /** The window stays open when `shouldClose` resolves to `false`. */
  onCloseRequested: (shouldClose: () => Promise<boolean>) => Promise<() => void>;
  onConfigChanged: (handler: (result: ConfigLoadResult) => void) => Promise<() => void>;
  onUserCssChanged: (handler: (css: string) => void) => Promise<() => void>;
  onOmarchyThemeChanged: (handler: (theme: OmarchyTheme | null) => void) => Promise<() => void>;
}

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export const tauriBridge: CadenceBridge = {
  async getInitialFile() {
    if (!isTauriRuntime()) return null;
    return invoke<string | null>('get_initial_file');
  },
  async takePendingOpen() {
    if (!isTauriRuntime()) return null;
    return invoke<string | null>('take_pending_open');
  },
  async onFileOpenRequested(handler) {
    if (!isTauriRuntime()) return () => {};
    return listen('open-file-requested', () => handler());
  },
  async readFile(path) {
    if (!isTauriRuntime()) return '';
    return invoke<string>('read_file', { path });
  },
  async writeFile(path, content) {
    if (!isTauriRuntime()) return;
    await invoke<void>('write_file', { path, content });
  },
  async loadConfig() {
    if (!isTauriRuntime()) {
      return { config: DEFAULT_APP_CONFIG, error: null };
    }
    return invoke<ConfigLoadResult>('load_config');
  },
  async loadUserCss() {
    if (!isTauriRuntime()) return '';
    return invoke<string>('load_user_css');
  },
  async loadOmarchyTheme() {
    if (!isTauriRuntime()) return null;
    return invoke<OmarchyTheme | null>('load_omarchy_theme');
  },
  async saveRecovery(filePath, content) {
    if (!isTauriRuntime()) return;
    await invoke<void>('save_recovery', { file_path: filePath, content });
  },
  async loadRecovery() {
    if (!isTauriRuntime()) return null;
    return invoke<RecoverySnapshot | null>('load_recovery');
  },
  async clearRecovery() {
    if (!isTauriRuntime()) return;
    await invoke<void>('clear_recovery');
  },
  async loadUiState() {
    if (!isTauriRuntime()) {
      return { toc_open: false, recent_files: [] };
    }
    return invoke<UiState>('load_ui_state');
  },
  async saveUiState(state) {
    if (!isTauriRuntime()) return;
    await invoke<void>('save_ui_state', { state });
  },
  async openMarkdownDialog() {
    if (!isTauriRuntime()) return null;
    const selected = await open({
      multiple: false,
      filters: [{ name: 'Markdown', extensions: ['md', 'markdown', 'txt'] }],
    });
    return typeof selected === 'string' ? selected : null;
  },
  async saveMarkdownDialog(defaultPath) {
    if (!isTauriRuntime()) return null;
    const selected = await save({
      defaultPath: defaultPath ?? 'untitled.md',
      filters: [{ name: 'Markdown', extensions: ['md', 'markdown'] }],
    });
    return selected ?? null;
  },
  async confirmDiscard() {
    return true;
  },
  async showWindow() {
    if (!isTauriRuntime()) return;
    await getCurrentWindow().show();
  },
  async onCloseRequested(shouldClose) {
    if (!isTauriRuntime()) return () => {};
    return getCurrentWindow().onCloseRequested(async (event) => {
      if (!(await shouldClose())) event.preventDefault();
    });
  },
  async onConfigChanged(handler) {
    if (!isTauriRuntime()) return () => {};
    return listen<ConfigLoadResult>('config-changed', (event) => {
      handler(event.payload);
    });
  },
  async onUserCssChanged(handler) {
    if (!isTauriRuntime()) return () => {};
    return listen<string>('user-css-changed', (event) => {
      handler(event.payload);
    });
  },
  async onOmarchyThemeChanged(handler) {
    if (!isTauriRuntime()) return () => {};
    return listen<OmarchyTheme | null>('omarchy-theme-changed', (event) => {
      handler(event.payload);
    });
  },
};
