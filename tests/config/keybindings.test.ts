import { describe, expect, it } from 'vitest';
import {
  DEFAULT_KEYBINDINGS,
  findMatchingAction,
  formatShortcutForDisplay,
  matchesKeyEvent,
  normalizeShortcut,
  type KeyboardEventLike,
  type KeybindingsMap,
} from '../../src/config/keybindings';

function keyEvent(overrides: Partial<KeyboardEventLike> = {}): KeyboardEventLike {
  return {
    key: '',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...overrides,
  };
}

describe('keybindings', () => {
  it('normalizes modifier ordering, whitespace, and casing', () => {
    expect(normalizeShortcut(' shift + mod + s ')).toBe('Mod+Shift+S');
    expect(normalizeShortcut('mod+\\')).toBe('Mod+\\');
  });

  it('matches Mod against Ctrl on Linux/Windows and Meta on macOS', () => {
    expect(matchesKeyEvent(keyEvent({ key: '1', ctrlKey: true }), 'Mod+1', false)).toBe(true);
    expect(matchesKeyEvent(keyEvent({ key: '1', metaKey: true }), 'Mod+1', false)).toBe(false);
    expect(matchesKeyEvent(keyEvent({ key: '1', metaKey: true }), 'Mod+1', true)).toBe(true);
    expect(matchesKeyEvent(keyEvent({ key: '1', ctrlKey: true }), 'Mod+1', true)).toBe(false);
  });

  it('matches Shift combinations and special punctuation keys', () => {
    expect(
      matchesKeyEvent(keyEvent({ key: 'S', ctrlKey: true, shiftKey: true }), 'Mod+Shift+S', false),
    ).toBe(true);
    expect(
      matchesKeyEvent(keyEvent({ key: 's', ctrlKey: true }), 'Mod+Shift+S', false),
    ).toBe(false);
    expect(matchesKeyEvent(keyEvent({ key: ']', ctrlKey: true }), 'Mod+]', false)).toBe(true);
    expect(matchesKeyEvent(keyEvent({ key: '\\', ctrlKey: true }), 'Mod+\\', false)).toBe(true);
  });

  it('resolves matching actions including custom rebound shortcuts', () => {
    const custom: KeybindingsMap = {
      ...DEFAULT_KEYBINDINGS,
      heading_1: 'Mod+Alt+1',
      toggle_toc: 'Mod+B',
    };

    expect(findMatchingAction(keyEvent({ key: '1', ctrlKey: true, altKey: true }), custom, false)).toBe(
      'heading_1',
    );
    expect(findMatchingAction(keyEvent({ key: 'b', ctrlKey: true }), custom, false)).toBe('toggle_toc');
    expect(findMatchingAction(keyEvent({ key: 'x', ctrlKey: true }), custom, false)).toBeNull();
  });

  it('formats shortcuts for Linux/Windows and macOS display', () => {
    expect(formatShortcutForDisplay('Mod+Shift+S', false)).toBe('Ctrl+Shift+S');
    expect(formatShortcutForDisplay('Mod+Shift+S', true)).toBe('⇧⌘S');
    expect(formatShortcutForDisplay('Mod+\\', false)).toBe('Ctrl+\\');
  });
});
