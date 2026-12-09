import type { Editor } from '@tiptap/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  detectIsMac,
  findMatchingAction,
  formatShortcutForDisplay,
  type KeybindingsMap,
} from './config/keybindings';
import { useLiveConfig } from './config/useLiveConfig';
import { CadenceEditor } from './editor/CadenceEditor';
import {
  applyBlockStyle,
  createHeadingFlowExtension,
  getActiveBlockStyle,
  type BlockStyle,
} from './editor/headingFlow';
import { ConfirmDiscardModal } from './files/ConfirmDiscardModal';
import { tauriBridge, type CadenceBridge } from './files/ipcBridge';
import { QuickOpenModal } from './files/QuickOpenModal';
import { useDocumentLifecycle } from './files/useDocumentLifecycle';
import { Footer, type ShortcutEntry, type StyleShortcutHints } from './footer/Footer';
import { countWords } from './footer/wordCount';
import {
  extractHeadingsFromDoc,
  findActiveHeadingId,
  type HeadingItem,
} from './toc/extractHeadings';
import { TocSidebar } from './toc/TocSidebar';

export interface AppProps {
  bridge?: CadenceBridge;
}

export function App({ bridge = tauriBridge }: AppProps) {
  const [pendingConfirm, setPendingConfirm] = useState<{
    message: string;
    resolve: (confirmed: boolean) => void;
  } | null>(null);

  const effectiveBridge = useMemo<CadenceBridge>(
    () => ({
      ...bridge,
      confirmDiscard: (message: string) =>
        new Promise<boolean>((resolve) => {
          setPendingConfirm((replaced) => {
            replaced?.resolve(false);
            return { message, resolve };
          });
        }),
    }),
    [bridge],
  );

  const { isLoaded: isConfigLoaded, config, statusMessage } = useLiveConfig(effectiveBridge);
  const lifecycle = useDocumentLifecycle(effectiveBridge, config.editor);

  const editorRef = useRef<Editor | null>(null);
  const keybindingsRef = useRef<KeybindingsMap>(config.keybindings);
  keybindingsRef.current = config.keybindings;

  const [headings, setHeadings] = useState<HeadingItem[]>([]);
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);
  const [activeStyle, setActiveStyle] = useState<BlockStyle>('paragraph');
  const [wordCount, setWordCount] = useState<number>(0);
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [quickOpenVisible, setQuickOpenVisible] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const actionErrorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runFileAction = useCallback((action: () => Promise<void>, label: string) => {
    void action().catch((error: unknown) => {
      const detail = error instanceof Error ? error.message : String(error);
      console.error(`${label} failed:`, error);
      setActionError(`${label} failed: ${detail}`);
      if (actionErrorTimerRef.current) {
        clearTimeout(actionErrorTimerRef.current);
      }
      actionErrorTimerRef.current = setTimeout(() => {
        setActionError(null);
      }, 4500);
    });
  }, []);

  const headingFlowExtension = useMemo(
    () => createHeadingFlowExtension(() => keybindingsRef.current),
    [],
  );

  const syncFromEditor = useCallback((editor: Editor) => {
    const extracted = extractHeadingsFromDoc(editor.state.doc);
    setHeadings(extracted);
    setActiveHeadingId(findActiveHeadingId(extracted, editor.state.selection.from));
    setActiveStyle(getActiveBlockStyle(editor));
    setWordCount(countWords(editor.getText()));
  }, []);

  const handleEditorReady = useCallback(
    (editor: Editor) => {
      editorRef.current = editor;
      syncFromEditor(editor);
    },
    [syncFromEditor],
  );

  const handleSelectionChange = useCallback(
    (editor: Editor) => {
      setActiveStyle(getActiveBlockStyle(editor));
      const extracted = extractHeadingsFromDoc(editor.state.doc);
      setActiveHeadingId(findActiveHeadingId(extracted, editor.state.selection.from));
    },
    [],
  );

  const handleEditorChange = useCallback(
    (nextMarkdown: string, editor: Editor) => {
      lifecycle.handleEditorChange(nextMarkdown);
      syncFromEditor(editor);

      setIsTyping(true);
      if (typingTimerRef.current) {
        clearTimeout(typingTimerRef.current);
      }
      typingTimerRef.current = setTimeout(() => {
        setIsTyping(false);
      }, 900);
    },
    [lifecycle, syncFromEditor],
  );

  useEffect(() => {
    if (editorRef.current) {
      syncFromEditor(editorRef.current);
    }
  }, [lifecycle.documentKey, syncFromEditor]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) {
        clearTimeout(typingTimerRef.current);
      }
      if (actionErrorTimerRef.current) {
        clearTimeout(actionErrorTimerRef.current);
      }
    };
  }, []);

  const { isReady, openFilePath } = lifecycle;
  const canShowWindow = isConfigLoaded && (isReady || pendingConfirm !== null);

  useEffect(() => {
    if (!canShowWindow) return;
    void effectiveBridge.showWindow().catch((error: unknown) => {
      console.error('Unable to show the window:', error);
    });
  }, [canShowWindow, effectiveBridge]);

  useEffect(() => {
    if (!isReady) return;
    let active = true;
    let unlisten: (() => void) | null = null;
    const openPending = () =>
      runFileAction(async () => {
        const path = await effectiveBridge.takePendingOpen();
        if (path) await openFilePath(path);
      }, 'Open file');

    void effectiveBridge.onFileOpenRequested(openPending).then((stop) => {
      if (!active) {
        stop();
        return;
      }
      unlisten = stop;
      openPending();
    });

    return () => {
      active = false;
      unlisten?.();
    };
  }, [effectiveBridge, isReady, openFilePath, runFileAction]);

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      const action = findMatchingAction(event, keybindingsRef.current);
      if (!action) return;

      if (quickOpenVisible) {
        if (action === 'quick_open') {
          event.preventDefault();
          setQuickOpenVisible(false);
          editorRef.current?.commands.focus();
        }
        return;
      }

      switch (action) {
        case 'toggle_toc':
          event.preventDefault();
          lifecycle.toggleToc();
          break;
        case 'file_new':
          event.preventDefault();
          runFileAction(lifecycle.newFile, 'New file');
          break;
        case 'file_open':
          event.preventDefault();
          runFileAction(lifecycle.openFile, 'Open file');
          break;
        case 'file_save':
          event.preventDefault();
          runFileAction(lifecycle.saveFile, 'Save file');
          break;
        case 'file_save_as':
          event.preventDefault();
          runFileAction(lifecycle.saveFileAs, 'Save file');
          break;
        case 'quick_open':
          event.preventDefault();
          setQuickOpenVisible(true);
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleGlobalKeyDown, { capture: true });
  }, [lifecycle, quickOpenVisible, runFileAction]);

  const handleSelectHeading = useCallback((heading: HeadingItem) => {
    const editor = editorRef.current;
    if (!editor) return;

    editor.chain().setTextSelection(heading.pos + 1).focus(undefined, { scrollIntoView: false }).run();
    setActiveHeadingId(heading.id);

    const domAtPos = editor.view.nodeDOM(heading.pos);
    if (domAtPos instanceof HTMLElement && typeof domAtPos.scrollIntoView === 'function') {
      domAtPos.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  const handleSelectStyle = useCallback((style: BlockStyle) => {
    const editor = editorRef.current;
    if (!editor) return;
    applyBlockStyle(editor, style);
    setActiveStyle(getActiveBlockStyle(editor));
    setHeadings(extractHeadingsFromDoc(editor.state.doc));
  }, []);

  const effectiveFont = lifecycle.fontFamily ?? config.typography.font_family;

  useEffect(() => {
    document.documentElement.style.setProperty('--cadence-font', effectiveFont);
  }, [effectiveFont]);

  const shortcutHints: StyleShortcutHints = useMemo(
    () => ({
      paragraph: formatShortcutForDisplay(config.keybindings.paragraph),
      blockquote: formatShortcutForDisplay(config.keybindings.blockquote),
      h1: formatShortcutForDisplay(config.keybindings.heading_1),
      h2: formatShortcutForDisplay(config.keybindings.heading_2),
      h3: formatShortcutForDisplay(config.keybindings.heading_3),
      h4: formatShortcutForDisplay(config.keybindings.heading_4),
      h5: formatShortcutForDisplay(config.keybindings.heading_5),
      h6: formatShortcutForDisplay(config.keybindings.heading_6),
    }),
    [config.keybindings],
  );

  const shortcutEntries: ShortcutEntry[] = useMemo(
    () => [
      { label: 'Body text', shortcut: formatShortcutForDisplay(config.keybindings.paragraph) },
      { label: 'Blockquote', shortcut: formatShortcutForDisplay(config.keybindings.blockquote) },
      { label: 'Heading 1', shortcut: formatShortcutForDisplay(config.keybindings.heading_1) },
      { label: 'Heading 2', shortcut: formatShortcutForDisplay(config.keybindings.heading_2) },
      { label: 'Heading 3', shortcut: formatShortcutForDisplay(config.keybindings.heading_3) },
      { label: 'Heading 4', shortcut: formatShortcutForDisplay(config.keybindings.heading_4) },
      { label: 'Heading 5', shortcut: formatShortcutForDisplay(config.keybindings.heading_5) },
      { label: 'Heading 6', shortcut: formatShortcutForDisplay(config.keybindings.heading_6) },
      { label: 'Larger heading', shortcut: formatShortcutForDisplay(config.keybindings.heading_size_up) },
      { label: 'Smaller heading', shortcut: formatShortcutForDisplay(config.keybindings.heading_size_down) },
      { label: 'Bold', shortcut: formatShortcutForDisplay('Mod+B') },
      { label: 'Italic', shortcut: formatShortcutForDisplay('Mod+I') },
      { label: 'Strikethrough', shortcut: formatShortcutForDisplay('Mod+Shift+X') },
      { label: 'Inline code', shortcut: formatShortcutForDisplay('Mod+E') },
      { label: 'Toggle ToC', shortcut: formatShortcutForDisplay(config.keybindings.toggle_toc) },
      { label: 'Quick open', shortcut: formatShortcutForDisplay(config.keybindings.quick_open) },
      { label: 'New file', shortcut: formatShortcutForDisplay(config.keybindings.file_new) },
      { label: 'Open file', shortcut: formatShortcutForDisplay(config.keybindings.file_open) },
      { label: 'Save', shortcut: formatShortcutForDisplay(config.keybindings.file_save) },
      { label: 'Save as', shortcut: formatShortcutForDisplay(config.keybindings.file_save_as) },
    ],
    [config.keybindings],
  );

  return (
    <div className="cadence-shell">
      {detectIsMac() && <div className="cadence-titlebar" data-tauri-drag-region />}
      <div className="cadence-workspace">
        <TocSidebar
          isOpen={lifecycle.tocOpen}
          headings={headings}
          activeHeadingId={activeHeadingId}
          dimWhileTyping={config.toc.dim_while_typing}
          isTyping={isTyping}
          onSelectHeading={handleSelectHeading}
        />

        <main
          aria-label="Cadence editor"
          className="cadence-canvas"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              event.preventDefault();
              editorRef.current?.commands.focus('end');
            }
          }}
        >
          <CadenceEditor
            markdown={lifecycle.markdown}
            documentKey={lifecycle.documentKey}
            onChange={handleEditorChange}
            onEditorReady={handleEditorReady}
            onSelectionChange={handleSelectionChange}
            extraExtensions={[headingFlowExtension]}
            spellCheck={config.editor.spellcheck}
          />
        </main>
      </div>

      <Footer
        tocOpen={lifecycle.tocOpen}
        onToggleToc={lifecycle.toggleToc}
        onOpenFile={() => runFileAction(lifecycle.openFile, 'Open file')}
        onSaveFile={() => runFileAction(lifecycle.saveFile, 'Save file')}
        activeStyle={activeStyle}
        onSelectStyle={handleSelectStyle}
        activeFont={effectiveFont}
        onSelectFont={lifecycle.setFontFamily}
        shortcutHints={shortcutHints}
        shortcuts={shortcutEntries}
        fileName={lifecycle.fileName}
        isDirty={lifecycle.isDirty}
        wordCount={wordCount}
        statusMessage={actionError ?? statusMessage}
      />

      <QuickOpenModal
        isOpen={quickOpenVisible}
        recentFiles={lifecycle.recentFiles}
        onSelect={(selectedPath) => {
          setQuickOpenVisible(false);
          runFileAction(() => lifecycle.openFilePath(selectedPath), 'Open file');
        }}
        onClose={() => {
          setQuickOpenVisible(false);
          editorRef.current?.commands.focus();
        }}
      />

      <ConfirmDiscardModal
        message={pendingConfirm?.message ?? null}
        onConfirm={() => {
          pendingConfirm?.resolve(true);
          setPendingConfirm(null);
        }}
        onCancel={() => {
          pendingConfirm?.resolve(false);
          setPendingConfirm(null);
          editorRef.current?.commands.focus();
        }}
      />
    </div>
  );
}
