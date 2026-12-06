import { AlignLeft, Folder, Save } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatWordCount } from './wordCount';

/** Block style selectable from the footer text style chooser. */
export type FooterBlockStyle = 'paragraph' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

/** Keyboard shortcut labels displayed alongside each block style option. */
export type StyleShortcutHints = Record<FooterBlockStyle, string>;

/** Props for the minimal Cadence footer bar. */
export interface FooterProps {
  tocOpen: boolean;
  onToggleToc: () => void;
  onOpenFile: () => void;
  onSaveFile: () => void;
  activeStyle: FooterBlockStyle;
  onSelectStyle: (style: FooterBlockStyle) => void;
  shortcutHints?: Partial<StyleShortcutHints>;
  fileName: string | null;
  isDirty: boolean;
  wordCount: number;
  statusMessage?: string | null;
}

interface StyleOption {
  style: FooterBlockStyle;
  shortLabel: string;
  menuLabel: string;
}

const STYLE_OPTIONS: readonly StyleOption[] = [
  { style: 'paragraph', shortLabel: 'Body', menuLabel: 'Body' },
  { style: 'h1', shortLabel: 'H1', menuLabel: 'Heading 1' },
  { style: 'h2', shortLabel: 'H2', menuLabel: 'Heading 2' },
  { style: 'h3', shortLabel: 'H3', menuLabel: 'Heading 3' },
  { style: 'h4', shortLabel: 'H4', menuLabel: 'Heading 4' },
  { style: 'h5', shortLabel: 'H5', menuLabel: 'Heading 5' },
  { style: 'h6', shortLabel: 'H6', menuLabel: 'Heading 6' },
];

const SHORT_LABELS: Record<FooterBlockStyle, string> = {
  paragraph: 'Body',
  h1: 'H1',
  h2: 'H2',
  h3: 'H3',
  h4: 'H4',
  h5: 'H5',
  h6: 'H6',
};

const DEFAULT_SHORTCUT_HINTS: StyleShortcutHints = {
  paragraph: 'Mod+0',
  h1: 'Mod+1',
  h2: 'Mod+2',
  h3: 'Mod+3',
  h4: 'Mod+4',
  h5: 'Mod+5',
  h6: 'Mod+6',
};

/**
 * Minimal bottom footer bar containing document actions, block style chooser,
 * transient status messages, and document metadata.
 */
export function Footer({
  tocOpen,
  onToggleToc,
  onOpenFile,
  onSaveFile,
  activeStyle,
  onSelectStyle,
  shortcutHints,
  fileName,
  isDirty,
  wordCount,
  statusMessage,
}: FooterProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const resolvedHints: StyleShortcutHints = {
    ...DEFAULT_SHORTCUT_HINTS,
    ...shortcutHints,
  };

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Node && !pickerRef.current?.contains(target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [menuOpen]);

  const handleSelectStyle = (style: FooterBlockStyle) => {
    onSelectStyle(style);
    setMenuOpen(false);
  };

  return (
    <footer className="cadence-footer">
      <div className="cadence-footer-left">
        <div className="cadence-footer-actions">
          <button
            type="button"
            className="cadence-footer-btn"
            aria-label="Toggle table of contents"
            aria-pressed={tocOpen}
            onMouseDown={(event) => event.preventDefault()}
            onClick={onToggleToc}
          >
            <AlignLeft size={17} strokeWidth={1.5} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="cadence-footer-btn"
            aria-label="Save file"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onSaveFile}
          >
            <Save size={17} strokeWidth={1.5} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="cadence-footer-btn"
            aria-label="Open file"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onOpenFile}
          >
            <Folder size={17} strokeWidth={1.5} aria-hidden="true" />
          </button>

          <div className="cadence-footer-style-picker" ref={pickerRef}>
            <button
              ref={triggerRef}
              type="button"
              className="cadence-footer-btn cadence-footer-style-trigger"
              aria-label="Text style"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span className="cadence-footer-style-glyph" aria-hidden="true">A</span>
              <span className="cadence-footer-style-label">{SHORT_LABELS[activeStyle]}</span>
            </button>

            {menuOpen && (
              <div className="cadence-footer-style-menu" role="menu" aria-label="Text style options">
                {STYLE_OPTIONS.map((option) => (
                  <button
                    key={option.style}
                    type="button"
                    role="menuitemradio"
                    aria-checked={option.style === activeStyle}
                    className="cadence-footer-style-option"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => handleSelectStyle(option.style)}
                  >
                    <span>{option.menuLabel}</span>
                    <kbd className="cadence-footer-style-shortcut">{resolvedHints[option.style]}</kbd>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {fileName && <span className="cadence-footer-filename">{fileName}</span>}
        {!fileName && !isDirty && <span className="cadence-footer-filename">Untitled</span>}
        {isDirty && <span className="cadence-footer-dirty">Unsaved</span>}
      </div>

      {statusMessage && (
        <div className="cadence-footer-status" role="status" aria-live="polite">
          {statusMessage}
        </div>
      )}

      <div className="cadence-footer-right">
        <span className="cadence-footer-wordcount">{formatWordCount(wordCount)}</span>
      </div>
    </footer>
  );
}
