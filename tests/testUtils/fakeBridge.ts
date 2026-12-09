import type { AppConfig, ConfigLoadResult, OmarchyTheme } from '../../src/config/types';
import { DEFAULT_APP_CONFIG } from '../../src/config/types';
import type { CadenceBridge, RecoverySnapshot, UiState } from '../../src/files/ipcBridge';

export interface FakeBridgeController {
  bridge: CadenceBridge;
  files: Map<string, string>;
  recovery: RecoverySnapshot | null;
  uiState: UiState;
  configResult: ConfigLoadResult;
  userCss: string;
  omarchyTheme: OmarchyTheme | null;
  initialFile: string | null;
  nextOpenDialogPath: string | null;
  nextSaveDialogPath: string | null;
  nextConfirmDiscard: boolean;
  emitConfigChanged: (result: ConfigLoadResult) => void;
  emitUserCssChanged: (css: string) => void;
  emitOmarchyThemeChanged: (theme: OmarchyTheme | null) => void;
  /** Resolves to whether the window would be allowed to close. */
  requestClose: () => Promise<boolean>;
  /** A file the OS asked to open that the app has not taken yet. */
  pendingOpen: string | null;
  emitFileOpenRequested: (path: string) => void;
  /** What was on screen when the app first asked for its window to be shown. */
  textWhenShown: string | null;
}

export function createFakeBridge(overrides?: {
  files?: Record<string, string>;
  recovery?: RecoverySnapshot | null;
  uiState?: Partial<UiState>;
  config?: Partial<AppConfig>;
  configError?: string | null;
  userCss?: string;
  omarchyTheme?: OmarchyTheme | null;
  initialFile?: string | null;
}): FakeBridgeController {
  const files = new Map<string, string>(Object.entries(overrides?.files ?? {}));
  let recovery: RecoverySnapshot | null = overrides?.recovery ?? null;
  let uiState: UiState = {
    toc_open: overrides?.uiState?.toc_open ?? false,
    recent_files: overrides?.uiState?.recent_files ?? [],
    font_family: overrides?.uiState?.font_family ?? null,
  };
  let configResult: ConfigLoadResult = {
    config: {
      ...DEFAULT_APP_CONFIG,
      ...overrides?.config,
    },
    error: overrides?.configError ?? null,
  };
  let userCss = overrides?.userCss ?? '';
  let omarchyTheme: OmarchyTheme | null = overrides?.omarchyTheme ?? null;

  const configListeners = new Set<(result: ConfigLoadResult) => void>();
  const cssListeners = new Set<(css: string) => void>();
  const omarchyListeners = new Set<(theme: OmarchyTheme | null) => void>();

  const closeHandlers = new Set<() => Promise<boolean>>();

  const fileOpenListeners = new Set<() => void>();

  const controller: FakeBridgeController = {
    files,
    get recovery() {
      return recovery;
    },
    set recovery(val: RecoverySnapshot | null) {
      recovery = val;
    },
    get uiState() {
      return uiState;
    },
    set uiState(val: UiState) {
      uiState = val;
    },
    get configResult() {
      return configResult;
    },
    set configResult(val: ConfigLoadResult) {
      configResult = val;
    },
    get userCss() {
      return userCss;
    },
    set userCss(val: string) {
      userCss = val;
    },
    get omarchyTheme() {
      return omarchyTheme;
    },
    set omarchyTheme(val: OmarchyTheme | null) {
      omarchyTheme = val;
    },
    initialFile: overrides?.initialFile ?? null,
    nextOpenDialogPath: null,
    nextSaveDialogPath: null,
    nextConfirmDiscard: true,
    emitConfigChanged(result: ConfigLoadResult) {
      configResult = result;
      for (const listener of configListeners) {
        listener(result);
      }
    },
    emitUserCssChanged(css: string) {
      userCss = css;
      for (const listener of cssListeners) {
        listener(css);
      }
    },
    emitOmarchyThemeChanged(theme: OmarchyTheme | null) {
      omarchyTheme = theme;
      for (const listener of omarchyListeners) {
        listener(theme);
      }
    },
    pendingOpen: null,
    textWhenShown: null,
    emitFileOpenRequested(path: string) {
      controller.pendingOpen = path;
      for (const listener of fileOpenListeners) {
        listener();
      }
    },
    async requestClose() {
      for (const shouldClose of closeHandlers) {
        if (!(await shouldClose())) return false;
      }
      return true;
    },
    bridge: {
      async onCloseRequested(shouldClose) {
        closeHandlers.add(shouldClose);
        return () => {
          closeHandlers.delete(shouldClose);
        };
      },
      async showWindow() {
        controller.textWhenShown ??= document.body.textContent;
      },
      async takePendingOpen() {
        const path = controller.pendingOpen;
        controller.pendingOpen = null;
        return path;
      },
      async onFileOpenRequested(handler) {
        fileOpenListeners.add(handler);
        return () => {
          fileOpenListeners.delete(handler);
        };
      },
      async getInitialFile() {
        return controller.initialFile;
      },
      async readFile(path: string) {
        const content = files.get(path);
        if (content === undefined) {
          throw new Error(`File not found: ${path}`);
        }
        return content;
      },
      async writeFile(path: string, content: string) {
        files.set(path, content);
      },
      async loadConfig() {
        return configResult;
      },
      async loadUserCss() {
        return userCss;
      },
      async loadOmarchyTheme() {
        return omarchyTheme;
      },
      async saveRecovery(filePath: string | null, content: string) {
        recovery = { file_path: filePath, content, updated_at: 1700000000 };
      },
      async loadRecovery() {
        return recovery;
      },
      async clearRecovery() {
        recovery = null;
      },
      async loadUiState() {
        return { ...uiState, recent_files: [...uiState.recent_files] };
      },
      async saveUiState(state: UiState) {
        uiState = { ...state, recent_files: [...state.recent_files] };
      },
      async openMarkdownDialog() {
        return controller.nextOpenDialogPath;
      },
      async saveMarkdownDialog() {
        return controller.nextSaveDialogPath;
      },
      async confirmDiscard() {
        return controller.nextConfirmDiscard;
      },
      async onConfigChanged(handler) {
        configListeners.add(handler);
        return () => {
          configListeners.delete(handler);
        };
      },
      async onUserCssChanged(handler) {
        cssListeners.add(handler);
        return () => {
          cssListeners.delete(handler);
        };
      },
      async onOmarchyThemeChanged(handler) {
        omarchyListeners.add(handler);
        return () => {
          omarchyListeners.delete(handler);
        };
      },
    },
  };

  return controller;
}
