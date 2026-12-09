import { useCallback, useEffect, useRef, useState } from 'react';
import type { EditorConfig } from '../config/types';
import type { CadenceBridge, RecoverySnapshot, UiState } from './ipcBridge';

function basenameOf(filePath: string | null): string | null {
  if (!filePath) return null;
  const normalized = filePath.replace(/\\/g, '/');
  const idx = normalized.lastIndexOf('/');
  return idx >= 0 ? normalized.slice(idx + 1) : normalized;
}

function prependRecent(recent: readonly string[], filePath: string): string[] {
  const next = [filePath, ...recent.filter((item) => item !== filePath)];
  return next.slice(0, 20);
}

export interface DocumentLifecycle {
  /** True once the startup document has been restored. */
  isReady: boolean;
  filePath: string | null;
  fileName: string | null;
  markdown: string;
  documentKey: number;
  isDirty: boolean;
  tocOpen: boolean;
  recentFiles: string[];
  fontFamily: string | null;
  handleEditorChange: (nextMarkdown: string) => void;
  toggleToc: () => void;
  setFontFamily: (fontStack: string) => void;
  newFile: () => Promise<void>;
  openFile: () => Promise<void>;
  openFilePath: (path: string) => Promise<void>;
  saveFile: () => Promise<void>;
  saveFileAs: () => Promise<void>;
}

export function useDocumentLifecycle(
  bridge: CadenceBridge,
  editorConfig: EditorConfig,
): DocumentLifecycle {
  const [isReady, setIsReady] = useState<boolean>(false);
  const [filePath, setFilePath] = useState<string | null>(null);
  const [markdown, setMarkdown] = useState<string>('');
  const [documentKey, setDocumentKey] = useState<number>(0);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [tocOpen, setTocOpen] = useState<boolean>(false);
  const [recentFiles, setRecentFiles] = useState<string[]>([]);
  const [fontFamily, setFontFamilyState] = useState<string | null>(null);

  const markdownRef = useRef<string>(markdown);
  const filePathRef = useRef<string | null>(filePath);
  const isDirtyRef = useRef<boolean>(isDirty);
  const uiStateRef = useRef<UiState>({ toc_open: false, recent_files: [] });
  const recoveryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  markdownRef.current = markdown;
  filePathRef.current = filePath;
  isDirtyRef.current = isDirty;

  const persistUiState = useCallback(
    (next: UiState) => {
      uiStateRef.current = next;
      setTocOpen(next.toc_open);
      setRecentFiles(next.recent_files);
      setFontFamilyState(next.font_family ?? null);
      void bridge.saveUiState(next);
    },
    [bridge],
  );

  const loadDocumentIntoEditor = useCallback(
    (nextPath: string | null, nextContent: string, dirty: boolean) => {
      if (recoveryTimerRef.current) {
        clearTimeout(recoveryTimerRef.current);
        recoveryTimerRef.current = null;
      }
      filePathRef.current = nextPath;
      isDirtyRef.current = dirty;
      setFilePath(nextPath);
      setMarkdown(nextContent);
      setIsDirty(dirty);
      setDocumentKey((key) => key + 1);
    },
    [],
  );

  const confirmIfDirty = useCallback(
    async (message = 'You have unsaved changes. Discard them?'): Promise<boolean> => {
      if (!isDirtyRef.current) return true;
      return bridge.confirmDiscard(message);
    },
    [bridge],
  );

  const openFilePath = useCallback(
    async (targetPath: string) => {
      if (!(await confirmIfDirty())) return;
      const content = await bridge.readFile(targetPath);
      await bridge.clearRecovery();
      loadDocumentIntoEditor(targetPath, content, false);
      persistUiState({
        toc_open: uiStateRef.current.toc_open,
        recent_files: prependRecent(uiStateRef.current.recent_files, targetPath),
      });
    },
    [bridge, confirmIfDirty, loadDocumentIntoEditor, persistUiState],
  );

  useEffect(() => {
    let active = true;

    const findUnsavedDraft = async (recovery: RecoverySnapshot) => {
      if (!recovery.file_path) return recovery;
      try {
        const diskContent = await bridge.readFile(recovery.file_path);
        return diskContent === recovery.content ? null : recovery;
      } catch (error) {
        console.warn('Keeping the draft of an unreadable file:', recovery.file_path, error);
        return recovery;
      }
    };

    const openIfReadable = async (path: string) => {
      try {
        const content = await bridge.readFile(path);
        if (active) loadDocumentIntoEditor(path, content, false);
        return true;
      } catch (error) {
        console.warn('Unable to read startup file:', path, error);
        return false;
      }
    };

    const restoreStartupDocument = async () => {
      const [uiState, initialFile, recovery] = await Promise.all([
        bridge.loadUiState(),
        bridge.getInitialFile(),
        bridge.loadRecovery(),
      ]);
      if (!active) return;

      uiStateRef.current = uiState;
      setTocOpen(uiState.toc_open);
      setRecentFiles(uiState.recent_files);
      setFontFamilyState(uiState.font_family ?? null);

      const draft = recovery && (await findUnsavedDraft(recovery));
      if (!active) return;
      if (draft) {
        loadDocumentIntoEditor(draft.file_path, draft.content, true);
        if (initialFile && initialFile !== draft.file_path) {
          await openFilePath(initialFile);
        }
        return;
      }
      if (recovery) await bridge.clearRecovery();

      if (initialFile && (await openIfReadable(initialFile))) {
        persistUiState({
          toc_open: uiState.toc_open,
          recent_files: prependRecent(uiState.recent_files, initialFile),
        });
        return;
      }

      const lastFile = recovery?.file_path ?? uiState.recent_files[0];
      if (lastFile) await openIfReadable(lastFile);
    };

    void restoreStartupDocument()
      .catch((error: unknown) => {
        console.error('Unable to restore the startup document:', error);
      })
      .finally(() => {
        if (active) setIsReady(true);
      });

    return () => {
      active = false;
      if (recoveryTimerRef.current) {
        clearTimeout(recoveryTimerRef.current);
      }
    };
  }, [bridge, loadDocumentIntoEditor, openFilePath, persistUiState]);

  const handleEditorChange = useCallback(
    (nextMarkdown: string) => {
      setMarkdown(nextMarkdown);
      setIsDirty(true);

      if (recoveryTimerRef.current) {
        clearTimeout(recoveryTimerRef.current);
      }

      const debounceMs = Math.max(100, editorConfig.recovery_debounce_ms);
      recoveryTimerRef.current = setTimeout(() => {
        const currentPath = filePathRef.current;
        if (editorConfig.auto_save && currentPath) {
          void bridge.writeFile(currentPath, nextMarkdown).then(() => {
            setIsDirty(false);
            return bridge.clearRecovery();
          });
        } else {
          void bridge.saveRecovery(currentPath, nextMarkdown);
        }
      }, debounceMs);
    },
    [bridge, editorConfig.auto_save, editorConfig.recovery_debounce_ms],
  );

  const toggleToc = useCallback(() => {
    const next: UiState = {
      ...uiStateRef.current,
      toc_open: !uiStateRef.current.toc_open,
    };
    persistUiState(next);
  }, [persistUiState]);

  const setFontFamily = useCallback(
    (fontStack: string) => {
      const next: UiState = {
        ...uiStateRef.current,
        font_family: fontStack,
      };
      persistUiState(next);
    },
    [persistUiState],
  );

  const confirmClose = useCallback(async (): Promise<boolean> => {
    if (!isDirtyRef.current) return true;
    if (!(await confirmIfDirty('You have unsaved changes. Close anyway?'))) return false;
    if (recoveryTimerRef.current) {
      clearTimeout(recoveryTimerRef.current);
      recoveryTimerRef.current = null;
    }
    try {
      await bridge.clearRecovery();
    } catch (error) {
      console.error('Closing without clearing the recovery snapshot:', error);
    }
    return true;
  }, [bridge, confirmIfDirty]);

  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | null = null;
    void bridge.onCloseRequested(confirmClose).then((stop) => {
      if (active) {
        unlisten = stop;
      } else {
        stop();
      }
    });
    return () => {
      active = false;
      unlisten?.();
    };
  }, [bridge, confirmClose]);

  const newFile = useCallback(async () => {
    if (!(await confirmIfDirty())) return;
    await bridge.clearRecovery();
    loadDocumentIntoEditor(null, '', false);
  }, [bridge, confirmIfDirty, loadDocumentIntoEditor]);

  const openFile = useCallback(async () => {
    if (!(await confirmIfDirty())) return;
    const selected = await bridge.openMarkdownDialog();
    if (!selected) return;
    const content = await bridge.readFile(selected);
    await bridge.clearRecovery();
    loadDocumentIntoEditor(selected, content, false);
    persistUiState({
      toc_open: uiStateRef.current.toc_open,
      recent_files: prependRecent(uiStateRef.current.recent_files, selected),
    });
  }, [bridge, confirmIfDirty, loadDocumentIntoEditor, persistUiState]);

  const saveFileAs = useCallback(async () => {
    const selected = await bridge.saveMarkdownDialog(filePathRef.current);
    if (!selected) return;
    await bridge.writeFile(selected, markdownRef.current);
    await bridge.clearRecovery();
    setFilePath(selected);
    setIsDirty(false);
    persistUiState({
      toc_open: uiStateRef.current.toc_open,
      recent_files: prependRecent(uiStateRef.current.recent_files, selected),
    });
  }, [bridge, persistUiState]);

  const saveFile = useCallback(async () => {
    const currentPath = filePathRef.current;
    if (!currentPath) {
      await saveFileAs();
      return;
    }
    await bridge.writeFile(currentPath, markdownRef.current);
    await bridge.clearRecovery();
    setIsDirty(false);
  }, [bridge, saveFileAs]);

  return {
    isReady,
    filePath,
    fileName: basenameOf(filePath),
    markdown,
    documentKey,
    isDirty,
    tocOpen,
    recentFiles,
    fontFamily,
    handleEditorChange,
    toggleToc,
    setFontFamily,
    newFile,
    openFile,
    openFilePath,
    saveFile,
    saveFileAs,
  };
}
