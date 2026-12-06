import { Editor } from '@tiptap/react';
import { describe, expect, it } from 'vitest';
import { createBaseExtensions } from '../../src/editor/extensions';
import { jsonToMarkdown, markdownToJson } from '../../src/editor/markdownCodec';

function roundTrip(markdown: string): string {
  return jsonToMarkdown(markdownToJson(markdown));
}

describe('markdownCodec', () => {
  it('handles empty and whitespace-only documents cleanly', () => {
    expect(markdownToJson('')).toEqual({ type: 'doc', content: [{ type: 'paragraph' }] });
    expect(markdownToJson('   \n\t  ')).toEqual({ type: 'doc', content: [{ type: 'paragraph' }] });
    expect(jsonToMarkdown({ type: 'doc', content: [{ type: 'paragraph' }] })).toBe('');
  });

  it('round-trips ATX headings H1 through H6 and inline marks', () => {
    const md = [
      '# Title **bold**',
      '',
      '## Section *italic*',
      '',
      '### Sub ~~strike~~ and `code`',
      '',
      '###### Small [link](https://example.com)',
    ].join('\n');

    expect(roundTrip(md)).toBe(md);
  });

  it('normalizes CRLF line endings to LF', () => {
    expect(roundTrip('# Hello\r\n\r\nWorld\r\n')).toBe('# Hello\n\nWorld');
  });

  it('round-trips unordered, ordered, and task lists including nesting', () => {
    const md = [
      '- First',
      '  - Nested',
      '- Second',
      '',
      '1. One',
      '2. Two',
      '',
      '- [ ] Open task',
      '- [x] Done task',
    ].join('\n');

    expect(roundTrip(md)).toBe(md);
  });

  it('round-trips blockquotes, fenced code blocks, and horizontal rules', () => {
    const md = [
      '> Quoted thought',
      '',
      '```ts',
      'const x = 1;',
      '```',
      '',
      '---',
      '',
      'After rule',
    ].join('\n');

    expect(roundTrip(md)).toBe(md);
  });

  it('round-trips a full prose document through the real TipTap schema with no leaked HTML', () => {
    const source = [
      '# Cadence',
      '',
      'Write with **bold**, *italic*, `code`, and [links](https://example.com).',
      '',
      '- Item one',
      '- Item two',
      '',
      '- [x] Ship v1',
      '',
      '> Keep focus.',
      '',
      '```rust',
      'fn main() {}',
      '```',
    ].join('\n');

    const editor = new Editor({
      extensions: createBaseExtensions(),
      content: markdownToJson(source),
    });

    const serialized = jsonToMarkdown(editor.getJSON());
    editor.destroy();

    expect(serialized).toBe(source);
    expect(serialized).not.toMatch(/<[a-z][\s\S]*>/i);
  });
});
