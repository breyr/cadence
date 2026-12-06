import { describe, expect, it } from 'vitest';
import {
  DEFAULT_KEYBINDINGS,
  findMatchingAction,
  formatShortcutForDisplay,
  matchesKeyEvent,
  normalizeShortcut,
  type KeybindingAction,
  type KeyboardEventLike,
  type KeybindingsMap,
} from '../../src/config/keybindings';

function makeKeyEvent(overrides: Partial<KeyboardEventLike> & { key: string }): KeyboardEventLike {
  return {
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    ...overrides,
  };
}

describe('DEFAULT_KEYBINDINGS', () => {
  it('defines all 15 spec actions with expected defaults', () => {
    const expected: KeybindingsMap = {
      heading_1: 'Mod+1',
      heading_2: 'Mod+2',
      heading_3: 'Mod+3',
      heading_4: 'Mod+4',
      heading_5: 'Mod+5',
      heading_6: 'Mod+6',
      paragraph: 'Mod+0',
      heading_size_up: 'Mod+]',
      heading_size_down: 'Mod+[',
      toggle_toc: 'Mod+\\',
      file_new: 'Mod+N',
      file_open: 'Mod+O',
      file_save: 'Mod+S',
      file_save_as: 'Mod+Shift+S',
      quick_open: 'Mod+P',
    };

    expect(DEFAULT_KEYBINDINGS).toEqual(expected);
  });
});

describe('normalizeShortcut', () => {
  it.each([
    ['mod+1', 'Mod+1'],
    ['MOD + shift + s', 'Mod+Shift+S'],
    ['Shift+Mod+s', 'Mod+Shift+S'],
    ['Mod+\\', 'Mod+\\'],
    ['mod+]', 'Mod+]'],
    ['mod+[', 'Mod+['],
    ['alt+ctrl+p', 'Ctrl+Alt+P'],
    ['cmd+n', 'Meta+N'],
    ['   ', ''],
  ])('normalizes %j to %j', (input, expected) => {
    expect(normalizeShortcut(input)).toBe(expected);
  });
});

describe('matchesKeyEvent', () => {
  it.each([
    ['Mod+1', makeKeyEvent({ key: '1', ctrlKey: true }), false, true],
    ['Mod+1', makeKeyEvent({ key: '1', metaKey: true }), false, false],
    ['Mod+1', makeKeyEvent({ key: '1', metaKey: true }), true, true],
    ['Mod+1', makeKeyEvent({ key: '1', ctrlKey: true }), true, false],
    ['Mod+0', makeKeyEvent({ key: '0', ctrlKey: true }), false, true],
    ['Mod+]', makeKeyEvent({ key: ']', ctrlKey: true }), false, true],
    ['Mod+[', makeKeyEvent({ key: '[', ctrlKey: true }), false, true],
    ['Mod+\\', makeKeyEvent({ key: '\\', ctrlKey: true }), false, true],
    ['Mod+S', makeKeyEvent({ key: 's', ctrlKey: true }), false, true],
    ['Mod+S', makeKeyEvent({ key: 'S', ctrlKey: true, shiftKey: true }), false, false],
    ['Mod+Shift+S', makeKeyEvent({ key: 'S', ctrlKey: true, shiftKey: true }), false, true],
    ['Mod+Shift+S', makeKeyEvent({ key: 's', metaKey: true, shiftKey: true }), true, true],
    ['Mod+N', makeKeyEvent({ key: 'n', ctrlKey: true, altKey: true }), false, false],
    ['', makeKeyEvent({ key: '1', ctrlKey: true }), false, false],
  ])('matches %j against event (isMac=%s) -> %s', (shortcut, event, isMac, expected) => {
    expect(matchesKeyEvent(event, shortcut, isMac)).toBe(expected);
  });
});

describe('findMatchingAction', () => {
  it.each<[KeyboardEventLike, boolean, KeybindingAction | null]>([
    [makeKeyEvent({ key: '1', ctrlKey: true }), false, 'heading_1'],
    [makeKeyEvent({ key: '6', ctrlKey: true }), false, 'heading_6'],
    [makeKeyEvent({ key: '0', ctrlKey: true }), false, 'paragraph'],
    [makeKeyEvent({ key: ']', ctrlKey: true }), false, 'heading_size_up'],
    [makeKeyEvent({ key: '[', ctrlKey: true }), false, 'heading_size_down'],
    [makeKeyEvent({ key: '\\', ctrlKey: true }), false, 'toggle_toc'],
    [makeKeyEvent({ key: 's', ctrlKey: true }), false, 'file_save'],
    [makeKeyEvent({ key: 'S', ctrlKey: true, shiftKey: true }), false, 'file_save_as'],
    [makeKeyEvent({ key: 'p', metaKey: true }), true, 'quick_open'],
    [makeKeyEvent({ key: 'x', ctrlKey: true }), false, null],
  ])('resolves event to expected action', (event, isMac, expected) => {
    expect(findMatchingAction(event, DEFAULT_KEYBINDINGS, isMac)).toBe(expected);
  });

  it('matches rebound shortcuts from a custom bindings map', () => {
    const custom: KeybindingsMap = {
      ...DEFAULT_KEYBINDINGS,
      heading_1: 'Mod+Shift+1',
      toggle_toc: 'Alt+T',
    };

    expect(findMatchingAction(makeKeyEvent({ key: '1', ctrlKey: true }), custom, false)).toBeNull();
    expect(
      findMatchingAction(makeKeyEvent({ key: '1', ctrlKey: true, shiftKey: true }), custom, false),
    ).toBe('heading_1');
    expect(findMatchingAction(makeKeyEvent({ key: 't', altKey: true }), custom, false)).toBe(
      'toggle_toc',
    );
  });
});

describe('formatShortcutForDisplay', () => {
  it.each([
    ['Mod+1', false, 'Ctrl+1'],
    ['Mod+0', false, 'Ctrl+0'],
    ['Mod+]', false, 'Ctrl+]'],
    ['Mod+\\', false, 'Ctrl+\\'],
    ['Mod+Shift+S', false, 'Ctrl+Shift+S'],
    ['Mod+1', true, '⌘1'],
    ['Mod+0', true, '⌘0'],
    ['Mod+]', true, '⌘]'],
    ['Mod+\\', true, '⌘\\'],
    ['Mod+Shift+S', true, '⇧⌘S'],
    ['Alt+Mod+P', true, '⌥⌘P'],
    ['', false, ''],
  ])('formats %j (isMac=%s) as %j', (shortcut, isMac, expected) => {
    expect(formatShortcutForDisplay(shortcut, isMac)).toBe(expected);
  });
});
