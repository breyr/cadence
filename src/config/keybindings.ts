/**
 * All rebindable keyboard shortcut action identifiers defined in SPEC.md Section 8.
 */
export type KeybindingAction =
  | 'heading_1'
  | 'heading_2'
  | 'heading_3'
  | 'heading_4'
  | 'heading_5'
  | 'heading_6'
  | 'paragraph'
  | 'blockquote'
  | 'heading_size_up'
  | 'heading_size_down'
  | 'toggle_toc'
  | 'file_new'
  | 'file_open'
  | 'file_save'
  | 'file_save_as'
  | 'quick_open';

/**
 * Mapping from every Cadence action ID to its shortcut string (e.g. `Mod+1`).
 */
export type KeybindingsMap = Record<KeybindingAction, string>;

/**
 * Minimal keyboard event fields required for shortcut matching.
 */
export type KeyboardEventLike = Pick<
  KeyboardEvent,
  'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'
>;

const KEYBINDING_ACTIONS: readonly KeybindingAction[] = [
  'heading_1',
  'heading_2',
  'heading_3',
  'heading_4',
  'heading_5',
  'heading_6',
  'paragraph',
  'blockquote',
  'heading_size_up',
  'heading_size_down',
  'toggle_toc',
  'file_new',
  'file_open',
  'file_save',
  'file_save_as',
  'quick_open',
];

/**
 * Default keybindings matching SPEC.md Section 8.
 */
export const DEFAULT_KEYBINDINGS: KeybindingsMap = {
  heading_1: 'Mod+1',
  heading_2: 'Mod+2',
  heading_3: 'Mod+3',
  heading_4: 'Mod+4',
  heading_5: 'Mod+5',
  heading_6: 'Mod+6',
  paragraph: 'Mod+0',
  blockquote: 'Mod+Shift+B',
  heading_size_up: 'Mod+]',
  heading_size_down: 'Mod+[',
  toggle_toc: 'Mod+\\',
  file_new: 'Mod+N',
  file_open: 'Mod+O',
  file_save: 'Mod+S',
  file_save_as: 'Mod+Shift+S',
  quick_open: 'Mod+P',
};

interface ParsedShortcut {
  mod: boolean;
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
  key: string;
}

export function detectIsMac(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const platform = navigator.platform || navigator.userAgent;
  return /mac|iphone|ipad|ipod/i.test(platform);
}

function canonicalizeKey(rawKey: string): string {
  if (/^[a-z]$/i.test(rawKey)) {
    return rawKey.toUpperCase();
  }
  return rawKey;
}

function parseShortcut(shortcut: string): ParsedShortcut | null {
  const trimmed = shortcut.trim();
  if (!trimmed) {
    return null;
  }

  const rawTokens = trimmed.split('+');
  const tokens: string[] = [];

  for (let i = 0; i < rawTokens.length; i += 1) {
    const token = rawTokens[i]?.trim() ?? '';
    if (token === '' && i === rawTokens.length - 1 && tokens.length > 0) {
      tokens.push('+');
    } else if (token !== '') {
      tokens.push(token);
    }
  }

  let mod = false;
  let ctrl = false;
  let meta = false;
  let alt = false;
  let shift = false;
  let key = '';

  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (lower === 'mod') {
      mod = true;
    } else if (lower === 'ctrl' || lower === 'control') {
      ctrl = true;
    } else if (lower === 'meta' || lower === 'cmd' || lower === 'command' || lower === 'super') {
      meta = true;
    } else if (lower === 'alt' || lower === 'option' || lower === 'opt') {
      alt = true;
    } else if (lower === 'shift') {
      shift = true;
    } else {
      key = canonicalizeKey(token);
    }
  }

  if (!key) {
    return null;
  }

  return { mod, ctrl, meta, alt, shift, key };
}

/**
 * Normalizes a shortcut string into canonical modifier order (`Mod+Ctrl+Meta+Alt+Shift+<Key>`).
 * Returns an empty string when the input does not specify a key.
 */
export function normalizeShortcut(shortcut: string): string {
  const parsed = parseShortcut(shortcut);
  if (!parsed) {
    return '';
  }

  const parts: string[] = [];
  if (parsed.mod) parts.push('Mod');
  if (parsed.ctrl) parts.push('Ctrl');
  if (parsed.meta) parts.push('Meta');
  if (parsed.alt) parts.push('Alt');
  if (parsed.shift) parts.push('Shift');
  parts.push(parsed.key);

  return parts.join('+');
}

/**
 * Checks whether a keyboard event matches the given shortcut string.
 * `Mod` resolves to `metaKey` on macOS and `ctrlKey` on Linux/Windows.
 */
export function matchesKeyEvent(
  event: KeyboardEventLike,
  shortcut: string,
  isMac?: boolean,
): boolean {
  const parsed = parseShortcut(shortcut);
  if (!parsed) {
    return false;
  }

  const mac = isMac ?? detectIsMac();
  const expectedCtrl = parsed.ctrl || (parsed.mod && !mac);
  const expectedMeta = parsed.meta || (parsed.mod && mac);

  if (
    event.ctrlKey !== expectedCtrl ||
    event.metaKey !== expectedMeta ||
    event.altKey !== parsed.alt ||
    event.shiftKey !== parsed.shift
  ) {
    return false;
  }

  const eventKey = event.key.toLowerCase();
  const targetKey = parsed.key.toLowerCase();
  if (eventKey === targetKey) {
    return true;
  }
  if (parsed.shift && targetKey === '.' && eventKey === '>') {
    return true;
  }
  return false;
}

/**
 * Finds the first action in `bindings` whose shortcut matches `event`, or `null` if none match.
 */
export function findMatchingAction(
  event: KeyboardEventLike,
  bindings: KeybindingsMap,
  isMac?: boolean,
): KeybindingAction | null {
  for (const action of KEYBINDING_ACTIONS) {
    if (matchesKeyEvent(event, bindings[action], isMac)) {
      return action;
    }
  }
  return null;
}

/**
 * Formats a shortcut string for user-facing display (e.g. `Ctrl+1` on Linux/Windows, `⌘1` on macOS).
 */
export function formatShortcutForDisplay(shortcut: string, isMac?: boolean): string {
  const parsed = parseShortcut(shortcut);
  if (!parsed) {
    return '';
  }

  const mac = isMac ?? detectIsMac();
  if (mac) {
    const symbols: string[] = [];
    if (parsed.ctrl) symbols.push('⌃');
    if (parsed.alt) symbols.push('⌥');
    if (parsed.shift) symbols.push('⇧');
    if (parsed.mod || parsed.meta) symbols.push('⌘');
    symbols.push(parsed.key);
    return symbols.join('');
  }

  const parts: string[] = [];
  if (parsed.mod || parsed.ctrl) parts.push('Ctrl');
  if (parsed.meta) parts.push('Meta');
  if (parsed.alt) parts.push('Alt');
  if (parsed.shift) parts.push('Shift');
  parts.push(parsed.key);
  return parts.join('+');
}
