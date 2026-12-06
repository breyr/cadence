import { Editor } from '@tiptap/react';
import { describe, expect, it } from 'vitest';
import { createBaseExtensions } from '../../src/editor/extensions';
import { jsonToMarkdown, markdownToJson } from '../../src/editor/markdownCodec';

describe('markdownCodec', () => {
  describe('empty documents', () => {
    it('parses an empty string to a doc with a single empty paragraph', () => {
      expect(markdownToJson('')).toEqual({
        type: 'doc',
        content: [{ type: 'paragraph' }],
      });
    });

    it('parses whitespace-only input to a doc with a single empty paragraph', () => {
      expect(markdownToJson('   \n\n\t  ')).toEqual({
        type: 'doc',
        content: [{ type: 'paragraph' }],
      });
    });

    it('serializes an empty paragraph doc to an empty string', () => {
      expect(jsonToMarkdown({ type: 'doc', content: [{ type: 'paragraph' }] })).toBe('');
      expect(jsonToMarkdown({ type: 'doc', content: [] })).toBe('');
      expect(jsonToMarkdown({ type: 'doc' })).toBe('');
    });
  });

  describe('headings', () => {
    it.each([
      [1, '# Heading 1'],
      [2, '## Heading 2'],
      [3, '### Heading 3'],
      [4, '#### Heading 4'],
      [5, '##### Heading 5'],
      [6, '###### Heading 6'],
    ])('round-trips ATX heading level %i', (level, md) => {
      const doc = markdownToJson(md);

      expect(doc).toEqual({
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level },
            content: [{ type: 'text', text: `Heading ${level}` }],
          },
        ],
      });
      expect(jsonToMarkdown(doc)).toBe(md);
    });

    it('supports inline marks inside headings', () => {
      const md = '## Hello **bold** and `code`';
      expect(jsonToMarkdown(markdownToJson(md))).toBe(md);
    });
  });

  describe('paragraphs and line endings', () => {
    it('round-trips multiple paragraphs separated by blank lines', () => {
      const md = 'First paragraph.\n\nSecond paragraph.';
      expect(jsonToMarkdown(markdownToJson(md))).toBe(md);
    });

    it('normalizes CRLF line endings to LF', () => {
      const md = '# Title\r\n\r\nBody line.\r\n';
      const result = jsonToMarkdown(markdownToJson(md));

      expect(result).toBe('# Title\n\nBody line.');
      expect(result).not.toContain('\r');
    });
  });

  describe('inline marks', () => {
    it.each([
      ['bold', 'Some **bold** text'],
      ['italic', 'Some *italic* text'],
      ['strikethrough', 'Some ~~deleted~~ text'],
      ['inline code', 'Use `npm test` here'],
      ['link', 'Visit [Cadence](https://example.com) now'],
    ])('round-trips %s mark', (_label, md) => {
      expect(jsonToMarkdown(markdownToJson(md))).toBe(md);
    });

    it('round-trips nested and combined inline marks', () => {
      const md = 'Mix **bold and *italic*** with [**bold link**](https://example.com).';
      expect(jsonToMarkdown(markdownToJson(md))).toBe(md);
    });

    it('keeps inline code content literal without parsing inner markers', () => {
      const md = 'Literal `**not bold** and *not italic*` stays code.';
      expect(jsonToMarkdown(markdownToJson(md))).toBe(md);
    });
  });

  describe('lists', () => {
    it('round-trips unordered lists', () => {
      const md = '- First item\n- Second item\n- Third item';
      expect(jsonToMarkdown(markdownToJson(md))).toBe(md);
    });

    it('round-trips ordered lists and preserves start number', () => {
      const md = '1. First\n2. Second\n3. Third';
      expect(jsonToMarkdown(markdownToJson(md))).toBe(md);

      const customStart = '3. Third\n4. Fourth';
      expect(jsonToMarkdown(markdownToJson(customStart))).toBe(customStart);
    });

    it('round-trips task lists with checked and unchecked items', () => {
      const md = '- [ ] Write tests\n- [x] Make them pass';
      const doc = markdownToJson(md);

      expect(doc.content?.[0]?.type).toBe('taskList');
      expect(jsonToMarkdown(doc)).toBe(md);
    });

    it('round-trips nested lists', () => {
      const md = '- Parent\n  - Child one\n  - Child two\n- Sibling';
      expect(jsonToMarkdown(markdownToJson(md))).toBe(md);
    });
  });

  describe('blockquotes', () => {
    it('round-trips single and multi-paragraph blockquotes', () => {
      const single = '> A single quoted thought.';
      expect(jsonToMarkdown(markdownToJson(single))).toBe(single);

      const multi = '> First quoted paragraph.\n>\n> Second quoted paragraph.';
      expect(jsonToMarkdown(markdownToJson(multi))).toBe(multi);
    });

    it('round-trips nested blockquotes', () => {
      const md = '> Outer\n>\n> > Inner';
      expect(jsonToMarkdown(markdownToJson(md))).toBe(md);
    });
  });

  describe('fenced code blocks', () => {
    it('round-trips fenced code blocks with language and preserved whitespace', () => {
      const md = '```ts\nfunction greet(name: string) {\n  return `hi ${name}`;\n}\n\nconsole.log(greet("world"));\n```';
      expect(jsonToMarkdown(markdownToJson(md))).toBe(md);
    });

    it('round-trips fenced code blocks without a language', () => {
      const md = '```\nplain text\n```';
      expect(jsonToMarkdown(markdownToJson(md))).toBe(md);
    });
  });

  describe('horizontal rules', () => {
    it('round-trips horizontal rules canonically as ---', () => {
      const md = 'Above\n\n---\n\nBelow';
      expect(jsonToMarkdown(markdownToJson(md))).toBe(md);
      expect(jsonToMarkdown(markdownToJson('Above\n\n***\n\nBelow'))).toBe(md);
    });
  });

  describe('TipTap schema round-trip', () => {
    it('loads a full core prose document into TipTap and serializes back with zero HTML tags', () => {
      const source = [
        '# Cadence Draft',
        '',
        'Intro with **bold**, *italic*, ~~strike~~, `code`, and [a link](https://cadence.app).',
        '',
        '## Checklist',
        '',
        '- [ ] Draft outline',
        '- [x] Write prose',
        '',
        '### Notes',
        '',
        '- Bullet one',
        '- Bullet two',
        '',
        '1. Step one',
        '2. Step two',
        '',
        '> Quoted wisdom.',
        '',
        '```rust',
        'fn main() {',
        '    println!("hello");',
        '}',
        '```',
        '',
        '---',
        '',
        'Closing paragraph.',
      ].join('\n');

      const editor = new Editor({
        extensions: createBaseExtensions(),
        content: markdownToJson(source),
      });

      try {
        const output = jsonToMarkdown(editor.getJSON());
        expect(output).toBe(source);
        expect(output).not.toMatch(/<\/?[a-z][\s\S]*>/i);
        expect(output).not.toContain('\r');
      } finally {
        editor.destroy();
      }
    });
  });
});
