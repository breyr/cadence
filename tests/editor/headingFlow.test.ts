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
} from '../../src/editor/headingFlow';
import { markdownToJson } from '../../src/editor/markdownCodec';

const activeEditors: Editor[] = [];

function createTestEditor(markdown: string, getBindings: () => KeybindingsMap = () => DEFAULT_KEYBINDINGS): Editor {
  const editor = new Editor({
    extensions: [...createBaseExtensions(), createHeadingFlowExtension(getBindings)],
    content: markdownToJson(markdown),
  });
  activeEditors.push(editor);
  return editor;
}

function pressKey(editor: Editor, init: KeyboardEventInit): boolean {
  const event = new KeyboardEvent('keydown', { cancelable: true, ...init });
  return editor.view.someProp('handleKeyDown', (handler) => handler(editor.view, event)) === true;
}

afterEach(() => {
  while (activeEditors.length > 0) {
    activeEditors.pop()?.destroy();
  }
});

describe('headingFlow', () => {
  it('switches directly between headings and Body via commands and Mod+0..6 shortcuts', () => {
    const editor = createTestEditor('Hello world');
    editor.commands.setTextSelection(1);

    expect(applyBlockStyle(editor, 'h2')).toBe(true);
    expect(getActiveBlockStyle(editor)).toBe('h2');

    expect(pressKey(editor, { key: '1', ctrlKey: true })).toBe(true);
    expect(getActiveBlockStyle(editor)).toBe('h1');

    expect(pressKey(editor, { key: '0', ctrlKey: true })).toBe(true);
    expect(getActiveBlockStyle(editor)).toBe('paragraph');

    expect(pressKey(editor, { key: 'B', ctrlKey: true, shiftKey: true })).toBe(true);
    expect(getActiveBlockStyle(editor)).toBe('blockquote');

    expect(applyBlockStyle(editor, 'paragraph')).toBe(true);
    expect(getActiveBlockStyle(editor)).toBe('paragraph');

    editor.commands.selectAll();
    expect(pressKey(editor, { key: 'X', ctrlKey: true, shiftKey: true })).toBe(true);
    expect(editor.isActive('strike')).toBe(true);
  });

  it('steps heading size up from Body through H6..H1 and clamps at H1', () => {
    const editor = createTestEditor('Flow');
    editor.commands.setTextSelection(1);

    const expected = ['h6', 'h5', 'h4', 'h3', 'h2', 'h1'] as const;
    for (const style of expected) {
      expect(stepHeadingSizeUp(editor)).toBe(true);
      expect(getActiveBlockStyle(editor)).toBe(style);
    }

    expect(stepHeadingSizeUp(editor)).toBe(false);
    expect(getActiveBlockStyle(editor)).toBe('h1');
  });

  it('steps heading size down from H1 through H2..H6 to Body and clamps at Body', () => {
    const editor = createTestEditor('# Flow');
    editor.commands.setTextSelection(1);

    const expected = ['h2', 'h3', 'h4', 'h5', 'h6', 'paragraph'] as const;
    for (const style of expected) {
      expect(stepHeadingSizeDown(editor)).toBe(true);
      expect(getActiveBlockStyle(editor)).toBe(style);
    }

    expect(stepHeadingSizeDown(editor)).toBe(false);
    expect(getActiveBlockStyle(editor)).toBe('paragraph');
  });

  it('applies Mod+] and Mod+[ stepping and respects live rebound keybindings', () => {
    let bindings: KeybindingsMap = { ...DEFAULT_KEYBINDINGS };
    const editor = createTestEditor('Line', () => bindings);
    editor.commands.setTextSelection(1);

    expect(pressKey(editor, { key: ']', ctrlKey: true })).toBe(true);
    expect(getActiveBlockStyle(editor)).toBe('h6');
    expect(pressKey(editor, { key: '[', ctrlKey: true })).toBe(true);
    expect(getActiveBlockStyle(editor)).toBe('paragraph');

    bindings = { ...bindings, heading_3: 'Mod+Alt+3' };
    expect(pressKey(editor, { key: '3', ctrlKey: true, altKey: true })).toBe(true);
    expect(getActiveBlockStyle(editor)).toBe('h3');
  });

  it('creates a Body paragraph when pressing Enter at the end of a heading', () => {
    const editor = createTestEditor('## Chapter One');
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);

    expect(pressKey(editor, { key: 'Enter' })).toBe(true);
    expect(getActiveBlockStyle(editor)).toBe('paragraph');
    expect(editor.state.doc.childCount).toBe(2);
    expect(editor.state.doc.child(0).type.name).toBe('heading');
    expect(editor.state.doc.child(1).type.name).toBe('paragraph');
  });
});
