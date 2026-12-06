import { Editor } from '@tiptap/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_KEYBINDINGS, type KeybindingsMap } from '../../src/config/keybindings';
import { createBaseExtensions } from '../../src/editor/extensions';
import {
  applyBlockStyle,
  createHeadingFlowExtension,
  getActiveBlockStyle,
  stepHeadingSizeDown,
  stepHeadingSizeUp,
  type BlockStyle,
} from '../../src/editor/headingFlow';

const editorsToDestroy: Editor[] = [];

function createTestEditor(
  content: string,
  getKeybindings: () => KeybindingsMap = () => DEFAULT_KEYBINDINGS,
): Editor {
  const editor = new Editor({
    extensions: [...createBaseExtensions(), createHeadingFlowExtension(getKeybindings)],
    content,
  });
  editorsToDestroy.push(editor);
  return editor;
}

function dispatchKeyDown(
  editor: Editor,
  init: KeyboardEventInit & { key: string },
): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  editor.view.dom.dispatchEvent(event);
  return event;
}

afterEach(() => {
  while (editorsToDestroy.length > 0) {
    editorsToDestroy.pop()?.destroy();
  }
});

describe('headingFlow commands', () => {
  it.each<BlockStyle>(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'paragraph'])(
    'applies and reports %s block style',
    (style) => {
      const initialContent = style === 'paragraph' ? '<h2>Sample line</h2>' : '<p>Sample line</p>';
      const editor = createTestEditor(initialContent);
      editor.commands.setTextSelection(2);

      const applied = applyBlockStyle(editor, style);

      expect(applied).toBe(true);
      expect(getActiveBlockStyle(editor)).toBe(style);
    },
  );

  it('steps heading size up from Body through H6..H1 and clamps at H1', () => {
    const editor = createTestEditor('<p>Escalating heading</p>');
    editor.commands.setTextSelection(2);

    const expectedSequence: BlockStyle[] = ['h6', 'h5', 'h4', 'h3', 'h2', 'h1'];
    for (const expected of expectedSequence) {
      expect(stepHeadingSizeUp(editor)).toBe(true);
      expect(getActiveBlockStyle(editor)).toBe(expected);
    }

    expect(stepHeadingSizeUp(editor)).toBe(false);
    expect(getActiveBlockStyle(editor)).toBe('h1');
  });

  it('steps heading size down from H1 through H2..H6 to Body and clamps at Body', () => {
    const editor = createTestEditor('<h1>Shrinking heading</h1>');
    editor.commands.setTextSelection(2);

    const expectedSequence: BlockStyle[] = ['h2', 'h3', 'h4', 'h5', 'h6', 'paragraph'];
    for (const expected of expectedSequence) {
      expect(stepHeadingSizeDown(editor)).toBe(true);
      expect(getActiveBlockStyle(editor)).toBe(expected);
    }

    expect(stepHeadingSizeDown(editor)).toBe(false);
    expect(getActiveBlockStyle(editor)).toBe('paragraph');
  });
});

describe('createHeadingFlowExtension keyboard handling', () => {
  it.each<[string, BlockStyle]>([
    ['1', 'h1'],
    ['2', 'h2'],
    ['3', 'h3'],
    ['4', 'h4'],
    ['5', 'h5'],
    ['6', 'h6'],
    ['0', 'paragraph'],
  ])('handles Mod+%s to switch block style to %s', (key, expectedStyle) => {
    const editor = createTestEditor(key === '0' ? '<h2>Heading</h2>' : '<p>Body</p>');
    editor.commands.setTextSelection(2);

    const event = dispatchKeyDown(editor, { key, ctrlKey: true });

    expect(event.defaultPrevented).toBe(true);
    expect(getActiveBlockStyle(editor)).toBe(expectedStyle);
  });

  it('handles Mod+] to step up from Body to H1 and clamps at H1', () => {
    const editor = createTestEditor('<p>Grow me</p>');
    editor.commands.setTextSelection(2);

    const ladder: BlockStyle[] = ['h6', 'h5', 'h4', 'h3', 'h2', 'h1'];
    for (const expected of ladder) {
      const event = dispatchKeyDown(editor, { key: ']', ctrlKey: true });
      expect(event.defaultPrevented).toBe(true);
      expect(getActiveBlockStyle(editor)).toBe(expected);
    }

    const clampedEvent = dispatchKeyDown(editor, { key: ']', ctrlKey: true });
    expect(clampedEvent.defaultPrevented).toBe(true);
    expect(getActiveBlockStyle(editor)).toBe('h1');
  });

  it('handles Mod+[ to step down from H1 to Body and clamps at Body', () => {
    const editor = createTestEditor('<h1>Shrink me</h1>');
    editor.commands.setTextSelection(2);

    const ladder: BlockStyle[] = ['h2', 'h3', 'h4', 'h5', 'h6', 'paragraph'];
    for (const expected of ladder) {
      const event = dispatchKeyDown(editor, { key: '[', ctrlKey: true });
      expect(event.defaultPrevented).toBe(true);
      expect(getActiveBlockStyle(editor)).toBe(expected);
    }

    const clampedEvent = dispatchKeyDown(editor, { key: '[', ctrlKey: true });
    expect(clampedEvent.defaultPrevented).toBe(true);
    expect(getActiveBlockStyle(editor)).toBe('paragraph');
  });

  it('applies rebound custom keybindings dynamically via getKeybindings without recreating the editor', () => {
    let activeBindings: KeybindingsMap = { ...DEFAULT_KEYBINDINGS };
    const editor = createTestEditor('<p>Dynamic binding</p>', () => activeBindings);
    editor.commands.setTextSelection(2);

    activeBindings = {
      ...DEFAULT_KEYBINDINGS,
      heading_2: 'Alt+Shift+H',
    };

    const oldShortcutEvent = dispatchKeyDown(editor, { key: '2', ctrlKey: true });
    expect(oldShortcutEvent.defaultPrevented).toBe(false);
    expect(getActiveBlockStyle(editor)).toBe('paragraph');

    const newShortcutEvent = dispatchKeyDown(editor, {
      key: 'H',
      altKey: true,
      shiftKey: true,
    });
    expect(newShortcutEvent.defaultPrevented).toBe(true);
    expect(getActiveBlockStyle(editor)).toBe('h2');
  });

  it.each([1, 2, 3, 4, 5, 6])(
    'creates a Body paragraph below when pressing Enter at the end of H%i',
    (level) => {
      const editor = createTestEditor(`<h${level}>Section title</h${level}>`);
      const endPos = editor.state.doc.content.size - 1;
      editor.commands.setTextSelection(endPos);

      const event = dispatchKeyDown(editor, { key: 'Enter' });

      expect(event.defaultPrevented).toBe(true);
      expect(getActiveBlockStyle(editor)).toBe('paragraph');
      expect(editor.state.doc.childCount).toBe(2);
      expect(editor.state.doc.child(0).type.name).toBe('heading');
      expect(editor.state.doc.child(0).attrs.level).toBe(level);
      expect(editor.state.doc.child(1).type.name).toBe('paragraph');
      expect(editor.state.doc.child(1).textContent).toBe('');
    },
  );
});
