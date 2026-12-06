import { useCallback, useEffect, useRef, useState } from 'react';
import type { EditorConfig } from '../config/types';
import type { CadenceBridge, UiState } from './ipcBridge';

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
      setFilePath(nextPath);
      setMarkdown(nextContent);
      setIsDirty(dirty);
      setDocumentKey((key) => key + 1);
    },
    [],
  );

  useEffect(() => {
    let active = true;
    void (async () => {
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

      if (initialFile) {
        try {
          const content = await bridge.readFile(initialFile);
          if (!active) return;
          loadDocumentIntoEditor(initialFile, content, false);
          persistUiState({
            toc_open: uiState.toc_open,
            recent_files: prependRecent(uiState.recent_files, initialFile),
          });
          return;
        } catch (error) {
          console.warn('Unable to read initial file:', initialFile, error);
        }
      }

      if (recovery) {
        if (recovery.file_path) {
          let diskContent: string | null = null;
          try {
            diskContent = await bridge.readFile(recovery.file_path);
          } catch {
            diskContent = null;
          }
          if (!active) return;
          if (diskContent === null || diskContent !== recovery.content) {
            loadDocumentIntoEditor(recovery.file_path, recovery.content, true);
            return;
          }
          await bridge.clearRecovery();
          loadDocumentIntoEditor(recovery.file_path, diskContent, false);
          return;
        }
        loadDocumentIntoEditor(null, recovery.content, true);
        return;
      }

      const mostRecent = uiState.recent_files[0];
      if (mostRecent) {
        try {
          const content = await bridge.readFile(mostRecent);
          if (!active) return;
          loadDocumentIntoEditor(mostRecent, content, false);
        } catch (error) {
          console.warn('Unable to read most recent file:', mostRecent, error);
        }
      }
    })();

    return () => {
      active = false;
      if (recoveryTimerRef.current) {
        clearTimeout(recoveryTimerRef.current);
      }
    };
  }, [bridge, loadDocumentIntoEditor, persistUiState]);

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

  const confirmIfDirty = useCallback(async (): Promise<boolean> => {
    if (!isDirtyRef.current) return true;
    return bridge.confirmDiscard('You have unsaved changes. Discard them?');
  }, [bridge]);

  const newFile = useCallback(async () => {
    if (!(await confirmIfDirty())) return;
    await bridge.clearRecovery();
    loadDocumentIntoEditor(null, '', false);
  }, [bridge, confirmIfDirty, loadDocumentIntoEditor]);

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
