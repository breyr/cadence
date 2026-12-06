import { useEffect, useRef, useState } from 'react';
import { FONT_PRESETS } from './fonts';
import { formatWordCount } from './wordCount';

function TocLinesIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M2 4H14M2 8H11M2 12H8"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="square"
      />
    </svg>
  );
}

function SaveIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M2.5 2.5H11.5L13.5 4.5V13.5H2.5V2.5Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="miter"
      />
      <path
        d="M5 2.5V6H10.5V2.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="miter"
      />
      <path
        d="M4.5 13.5V9.5H11.5V13.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

function FolderIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M2 3.5H6.5L8 5.2H14V13H2V3.5Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

function LetterAIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M3.5 13.5L8 2.5L12.5 13.5M5.1 9.8H10.9"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect
        x="2.2"
        y="2.2"
        width="11.6"
        height="11.6"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path
        d="M8 7.2V11.2M8 4.8V5.1"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="square"
      />
    </svg>
  );
}

/** Block style selectable from the footer text style chooser. */
export type FooterBlockStyle = 'paragraph' | 'blockquote' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

/** Keyboard shortcut labels displayed alongside each block style option. */
export type StyleShortcutHints = Record<FooterBlockStyle, string>;

/** Single read-only entry in the keyboard shortcuts reference popover. */
export interface ShortcutEntry {
  label: string;
  shortcut: string;
}

/** Props for the minimal Cadence footer bar. */
export interface FooterProps {
  tocOpen: boolean;
  onToggleToc: () => void;
  onOpenFile: () => void;
  onSaveFile: () => void;
  activeStyle: FooterBlockStyle;
  onSelectStyle: (style: FooterBlockStyle) => void;
  activeFont?: string;
  onSelectFont?: (fontStack: string) => void;
  shortcutHints?: Partial<StyleShortcutHints>;
  shortcuts?: readonly ShortcutEntry[];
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
  { style: 'blockquote', shortLabel: 'Quote', menuLabel: 'Blockquote' },
  { style: 'h1', shortLabel: 'H1', menuLabel: 'Heading 1' },
  { style: 'h2', shortLabel: 'H2', menuLabel: 'Heading 2' },
  { style: 'h3', shortLabel: 'H3', menuLabel: 'Heading 3' },
  { style: 'h4', shortLabel: 'H4', menuLabel: 'Heading 4' },
  { style: 'h5', shortLabel: 'H5', menuLabel: 'Heading 5' },
  { style: 'h6', shortLabel: 'H6', menuLabel: 'Heading 6' },
];

const SHORT_LABELS: Record<FooterBlockStyle, string> = {
  paragraph: 'Body',
  blockquote: 'Quote',
  h1: 'H1',
  h2: 'H2',
  h3: 'H3',
  h4: 'H4',
  h5: 'H5',
  h6: 'H6',
};

const DEFAULT_SHORTCUT_HINTS: StyleShortcutHints = {
  paragraph: 'Mod+0',
  blockquote: 'Mod+Shift+B',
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
  activeFont,
  onSelectFont,
  shortcutHints,
  shortcuts,
  fileName,
  isDirty,
  wordCount,
  statusMessage,
}: FooterProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const shortcutsRef = useRef<HTMLDivElement>(null);
  const infoTriggerRef = useRef<HTMLButtonElement>(null);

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

  useEffect(() => {
    if (!shortcutsOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setShortcutsOpen(false);
        infoTriggerRef.current?.focus();
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Node && !shortcutsRef.current?.contains(target)) {
        setShortcutsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [shortcutsOpen]);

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
            <TocLinesIcon />
          </button>

          <button
            type="button"
            className="cadence-footer-btn"
            aria-label="Save file"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onSaveFile}
          >
            <SaveIcon />
          </button>

          <button
            type="button"
            className="cadence-footer-btn"
            aria-label="Open file"
            onMouseDown={(event) => event.preventDefault()}
            onClick={onOpenFile}
          >
            <FolderIcon />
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
              <LetterAIcon />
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

                {onSelectFont && (
                  <>
                    <div className="cadence-footer-menu-divider" role="separator" />
                    <div className="cadence-footer-font-group" role="group" aria-label="Font">
                      {FONT_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          className="cadence-footer-font-option"
                          aria-pressed={activeFont === preset.stack}
                          style={{ fontFamily: preset.stack }}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => {
                            onSelectFont(preset.stack);
                            setMenuOpen(false);
                          }}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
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

        <div className="cadence-footer-shortcuts-wrap" ref={shortcutsRef}>
          <button
            ref={infoTriggerRef}
            type="button"
            className="cadence-footer-btn"
            aria-label="Keyboard shortcuts"
            aria-expanded={shortcutsOpen}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              setMenuOpen(false);
              setShortcutsOpen((open) => !open);
            }}
          >
            <InfoIcon />
          </button>

          {shortcutsOpen && (
            <div
              className="cadence-footer-shortcuts-popover"
              role="dialog"
              aria-label="Keyboard shortcuts"
            >
              <div className="cadence-footer-shortcuts-title">Shortcuts</div>
              <dl className="cadence-footer-shortcuts-list">
                {(shortcuts ?? []).map((entry) => (
                  <div key={entry.label} className="cadence-footer-shortcuts-row">
                    <dt>{entry.label}</dt>
                    <dd>
                      <kbd className="cadence-footer-style-shortcut">{entry.shortcut}</kbd>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="cadence-footer-shortcuts-note">~/.config/cadence/config.toml</p>
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
