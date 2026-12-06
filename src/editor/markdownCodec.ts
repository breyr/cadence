import type { JSONContent } from '@tiptap/react';

type MarkSpec = NonNullable<JSONContent['marks']>[number];

type ListKind = 'bulletList' | 'orderedList' | 'taskList';

interface ListMatch {
  kind: ListKind;
  indent: number;
  contentIndent: number;
  text: string;
  start?: number;
  checked?: boolean;
}

const FENCE_OPEN_RE = /^([ \t]{0,3})(`{3,}|~{3,})(.*)$/;
const HEADING_RE = /^[ \t]{0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/;
const HR_RE = /^[ \t]{0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const BLOCKQUOTE_RE = /^[ \t]{0,3}> ?(.*)$/;
const TASK_ITEM_RE = /^([ \t]*)[-*+][ \t]+\[([ xX])\](?:[ \t]+(.*))?$/;
const BULLET_ITEM_RE = /^([ \t]*)[-*+][ \t]+(.*)$/;
const ORDERED_ITEM_RE = /^([ \t]*)(\d+)\.[ \t]+(.*)$/;
const BLANK_LINE_RE = /^[ \t]*$/;

const MARK_ORDER: Record<string, number> = {
  link: 0,
  bold: 1,
  italic: 2,
  strike: 3,
  code: 4,
};

const ESCAPABLE_CHARS = new Set(['\\', '*', '_', '~', '`', '[', ']', '(', ')']);

/**
 * Parses a Markdown string into a TipTap / ProseMirror `JSONContent` document.
 * Supports core prose constructs: H1-H6, paragraphs, bold, italic, strikethrough,
 * inline code, links, unordered/ordered/task lists (including nesting),
 * blockquotes, fenced code blocks, and horizontal rules.
 */
export function markdownToJson(markdown: string): JSONContent {
  const normalized = markdown.replace(/\r\n?/g, '\n');

  if (normalized.trim().length === 0) {
    return {
      type: 'doc',
      content: [{ type: 'paragraph' }],
    };
  }

  const lines = normalized.split('\n');
  const blocks = parseBlocks(lines);

  return {
    type: 'doc',
    content: blocks.length > 0 ? blocks : [{ type: 'paragraph' }],
  };
}

/**
 * Serializes a TipTap / ProseMirror `JSONContent` document into canonical
 * UTF-8 Markdown with LF (`\n`) line endings and no raw HTML tags.
 */
export function jsonToMarkdown(doc: JSONContent): string {
  const blocks = doc.content ?? [];

  if (blocks.length === 0) {
    return '';
  }

  if (
    blocks.length === 1 &&
    blocks[0]?.type === 'paragraph' &&
    (!blocks[0].content || blocks[0].content.length === 0)
  ) {
    return '';
  }

  return blocks
    .map((block) => serializeBlock(block, 0))
    .join('\n\n')
    .replace(/\r\n?/g, '\n');
}

function measureIndent(prefix: string): number {
  let width = 0;
  for (const ch of prefix) {
    width += ch === '\t' ? 2 : 1;
  }
  return width;
}

function stripIndent(line: string, count: number): string {
  let remaining = count;
  let idx = 0;
  while (idx < line.length && remaining > 0) {
    const ch = line[idx];
    if (ch === ' ') {
      remaining -= 1;
      idx += 1;
    } else if (ch === '\t') {
      remaining -= 2;
      idx += 1;
    } else {
      break;
    }
  }
  return line.slice(idx);
}

function matchListItem(line: string): ListMatch | null {
  const task = TASK_ITEM_RE.exec(line);
  if (task) {
    const indent = measureIndent(task[1] ?? '');
    const markerWidth = (task[0] ?? '').length - (task[3] ?? '').length;
    return {
      kind: 'taskList',
      indent,
      contentIndent: Math.max(indent + 2, markerWidth),
      text: task[3] ?? '',
      checked: (task[2] ?? '').toLowerCase() === 'x',
    };
  }

  const bullet = BULLET_ITEM_RE.exec(line);
  if (bullet) {
    const indent = measureIndent(bullet[1] ?? '');
    const markerWidth = (bullet[0] ?? '').length - (bullet[2] ?? '').length;
    return {
      kind: 'bulletList',
      indent,
      contentIndent: Math.max(indent + 2, markerWidth),
      text: bullet[2] ?? '',
    };
  }

  const ordered = ORDERED_ITEM_RE.exec(line);
  if (ordered) {
    const indent = measureIndent(ordered[1] ?? '');
    const markerWidth = (ordered[0] ?? '').length - (ordered[3] ?? '').length;
    return {
      kind: 'orderedList',
      indent,
      contentIndent: Math.max(indent + 2, markerWidth),
      text: ordered[3] ?? '',
      start: Number.parseInt(ordered[2] ?? '1', 10),
    };
  }

  return null;
}

function isBlockStart(line: string): boolean {
  return (
    FENCE_OPEN_RE.test(line) ||
    HR_RE.test(line) ||
    HEADING_RE.test(line) ||
    BLOCKQUOTE_RE.test(line) ||
    matchListItem(line) !== null
  );
}

function parseBlocks(lines: string[]): JSONContent[] {
  const blocks: JSONContent[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? '';

    if (BLANK_LINE_RE.test(line)) {
      i += 1;
      continue;
    }

    const fenceMatch = FENCE_OPEN_RE.exec(line);
    if (fenceMatch) {
      const fence = fenceMatch[2] ?? '```';
      const fenceChar = fence[0] ?? '`';
      const fenceLen = fence.length;
      const language = (fenceMatch[3] ?? '').trim();
      const closeRe = new RegExp(`^[ \\t]{0,3}${fenceChar}{${fenceLen},}[ \\t]*$`);

      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length) {
        const current = lines[i] ?? '';
        if (closeRe.test(current)) {
          i += 1;
          break;
        }
        codeLines.push(current);
        i += 1;
      }

      const codeText = codeLines.join('\n');
      const codeNode: JSONContent = {
        type: 'codeBlock',
        attrs: { language: language.length > 0 ? language : null },
      };
      if (codeText.length > 0) {
        codeNode.content = [{ type: 'text', text: codeText }];
      }
      blocks.push(codeNode);
      continue;
    }

    if (HR_RE.test(line)) {
      blocks.push({ type: 'horizontalRule' });
      i += 1;
      continue;
    }

    const headingMatch = HEADING_RE.exec(line);
    if (headingMatch) {
      const level = (headingMatch[1] ?? '#').length;
      const rawText = (headingMatch[2] ?? '').replace(/[ \t]+#+[ \t]*$/, '');
      const inline = parseInline(rawText);
      const headingNode: JSONContent = {
        type: 'heading',
        attrs: { level },
      };
      if (inline.length > 0) {
        headingNode.content = inline;
      }
      blocks.push(headingNode);
      i += 1;
      continue;
    }

    if (BLOCKQUOTE_RE.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const quoteMatch = BLOCKQUOTE_RE.exec(lines[i] ?? '');
        if (!quoteMatch) {
          break;
        }
        quoteLines.push(quoteMatch[1] ?? '');
        i += 1;
      }
      const innerBlocks = parseBlocks(quoteLines);
      blocks.push({
        type: 'blockquote',
        content: innerBlocks.length > 0 ? innerBlocks : [{ type: 'paragraph' }],
      });
      continue;
    }

    const listStart = matchListItem(line);
    if (listStart) {
      const { node, nextIndex } = parseList(lines, i, listStart);
      blocks.push(node);
      i = nextIndex;
      continue;
    }

    const paragraphLines: string[] = [];
    while (i < lines.length) {
      const current = lines[i] ?? '';
      if (BLANK_LINE_RE.test(current) || (paragraphLines.length > 0 && isBlockStart(current))) {
        break;
      }
      paragraphLines.push(current);
      i += 1;
    }

    const inline = parseParagraphLines(paragraphLines);
    const paragraphNode: JSONContent = { type: 'paragraph' };
    if (inline.length > 0) {
      paragraphNode.content = inline;
    }
    blocks.push(paragraphNode);
  }

  return blocks;
}

function parseList(
  lines: string[],
  startIndex: number,
  firstMatch: ListMatch,
): { node: JSONContent; nextIndex: number } {
  const { kind, indent: baseIndent, start } = firstMatch;
  const items: JSONContent[] = [];
  let i = startIndex;

  while (i < lines.length) {
    const line = lines[i] ?? '';
    if (BLANK_LINE_RE.test(line)) {
      let lookahead = i + 1;
      while (lookahead < lines.length && BLANK_LINE_RE.test(lines[lookahead] ?? '')) {
        lookahead += 1;
      }
      const nextMatch = lookahead < lines.length ? matchListItem(lines[lookahead] ?? '') : null;
      if (nextMatch && nextMatch.kind === kind && nextMatch.indent === baseIndent) {
        i = lookahead;
        continue;
      }
      break;
    }

    const match = matchListItem(line);
    if (!match || match.kind !== kind || match.indent !== baseIndent) {
      break;
    }

    const itemLines: string[] = [match.text];
    i += 1;

    while (i < lines.length) {
      const nextLine = lines[i] ?? '';
      if (BLANK_LINE_RE.test(nextLine)) {
        let lookahead = i + 1;
        while (lookahead < lines.length && BLANK_LINE_RE.test(lines[lookahead] ?? '')) {
          lookahead += 1;
        }
        if (lookahead >= lines.length) {
          break;
        }
        const afterBlank = lines[lookahead] ?? '';
        const afterIndent = measureIndent(/^([ \t]*)/.exec(afterBlank)?.[1] ?? '');
        if (afterIndent > baseIndent) {
          itemLines.push('');
          i += 1;
          continue;
        }
        break;
      }

      const nextIndent = measureIndent(/^([ \t]*)/.exec(nextLine)?.[1] ?? '');
      if (nextIndent > baseIndent) {
        itemLines.push(stripIndent(nextLine, Math.min(nextIndent, match.contentIndent)));
        i += 1;
        continue;
      }

      break;
    }

    const itemBlocks = parseBlocks(itemLines);
    const content = itemBlocks.length > 0 ? itemBlocks : [{ type: 'paragraph' }];

    if (kind === 'taskList') {
      items.push({
        type: 'taskItem',
        attrs: { checked: Boolean(match.checked) },
        content,
      });
    } else {
      items.push({
        type: 'listItem',
        content,
      });
    }
  }

  const listNode: JSONContent = {
    type: kind,
    content: items,
  };

  if (kind === 'orderedList' && start !== undefined && start !== 1) {
    listNode.attrs = { start };
  }

  return { node: listNode, nextIndex: i };
}

function parseParagraphLines(lines: string[]): JSONContent[] {
  const result: JSONContent[] = [];

  for (let idx = 0; idx < lines.length; idx += 1) {
    const raw = lines[idx] ?? '';
    const isLast = idx === lines.length - 1;
    const hasTrailingSpacesBreak = !isLast && / {2,}$/.test(raw);
    const hasBackslashBreak = !isLast && /\\$/.test(raw);

    let text = raw;
    if (hasTrailingSpacesBreak) {
      text = raw.replace(/ {2,}$/, '');
    } else if (hasBackslashBreak) {
      text = raw.slice(0, -1);
    }

    const parsed = parseInline(text);
    for (const node of parsed) {
      pushInlineNode(result, node);
    }

    if (!isLast) {
      if (hasTrailingSpacesBreak || hasBackslashBreak) {
        result.push({ type: 'hardBreak' });
      } else {
        pushInlineNode(result, { type: 'text', text: ' ' });
      }
    }
  }

  return result;
}

function marksEqual(a?: MarkSpec[], b?: MarkSpec[]): boolean {
  const left = a ?? [];
  const right = b ?? [];
  if (left.length !== right.length) {
    return false;
  }
  for (let i = 0; i < left.length; i += 1) {
    const lm = left[i];
    const rm = right[i];
    if (!lm || !rm || lm.type !== rm.type) {
      return false;
    }
    const lh = lm.attrs?.href;
    const rh = rm.attrs?.href;
    if (lh !== rh) {
      return false;
    }
  }
  return true;
}

function pushInlineNode(target: JSONContent[], node: JSONContent): void {
  if (node.type === 'text') {
    if (!node.text) {
      return;
    }
    const prev = target[target.length - 1];
    if (prev && prev.type === 'text' && marksEqual(prev.marks, node.marks)) {
      prev.text = (prev.text ?? '') + node.text;
      return;
    }
  }
  target.push(node);
}

function makeTextNode(text: string, marks: MarkSpec[]): JSONContent {
  if (marks.length === 0) {
    return { type: 'text', text };
  }
  return { type: 'text', text, marks: [...marks] };
}

function isWordChar(ch: string | undefined): boolean {
  return ch !== undefined && /[a-zA-Z0-9]/.test(ch);
}

function findClosingDelimiter(text: string, from: number, delimiter: string): number {
  let idx = from;
  while (idx < text.length) {
    if (text[idx] === '\\') {
      idx += 2;
      continue;
    }
    if (text[idx] === '`') {
      let ticks = 0;
      while (idx + ticks < text.length && text[idx + ticks] === '`') {
        ticks += 1;
      }
      const closeTick = text.indexOf('`'.repeat(ticks), idx + ticks);
      if (closeTick !== -1) {
        idx = closeTick + ticks;
        continue;
      }
    }
    if (text.startsWith(delimiter, idx)) {
      const prevChar = text[idx - 1];
      if (prevChar !== ' ' && prevChar !== '\t') {
        if (delimiter === '_' && isWordChar(text[idx + delimiter.length])) {
          idx += 1;
          continue;
        }
        return idx;
      }
    }
    idx += 1;
  }
  return -1;
}

function findLinkEnd(text: string, openBracket: number): { labelEnd: number; urlEnd: number; href: string } | null {
  let depth = 0;
  let idx = openBracket;

  while (idx < text.length) {
    const ch = text[idx];
    if (ch === '\\') {
      idx += 2;
      continue;
    }
    if (ch === '`') {
      let ticks = 0;
      while (idx + ticks < text.length && text[idx + ticks] === '`') {
        ticks += 1;
      }
      const closeTick = text.indexOf('`'.repeat(ticks), idx + ticks);
      if (closeTick !== -1) {
        idx = closeTick + ticks;
        continue;
      }
    }
    if (ch === '[') {
      depth += 1;
    } else if (ch === ']') {
      depth -= 1;
      if (depth === 0) {
        break;
      }
    }
    idx += 1;
  }

  if (depth !== 0 || text[idx + 1] !== '(') {
    return null;
  }

  const labelEnd = idx;
  let urlIdx = idx + 2;
  let parenDepth = 1;

  while (urlIdx < text.length && parenDepth > 0) {
    const ch = text[urlIdx];
    if (ch === '\\') {
      urlIdx += 2;
      continue;
    }
    if (ch === '(') {
      parenDepth += 1;
    } else if (ch === ')') {
      parenDepth -= 1;
      if (parenDepth === 0) {
        break;
      }
    }
    urlIdx += 1;
  }

  if (parenDepth !== 0) {
    return null;
  }

  const href = text.slice(labelEnd + 2, urlIdx).trim();
  return { labelEnd, urlEnd: urlIdx, href };
}

function parseInline(text: string, activeMarks: MarkSpec[] = []): JSONContent[] {
  const nodes: JSONContent[] = [];
  let i = 0;

  while (i < text.length) {
    const ch = text[i] ?? '';

    if (ch === '\\' && i + 1 < text.length && ESCAPABLE_CHARS.has(text[i + 1] ?? '')) {
      pushInlineNode(nodes, makeTextNode(text[i + 1] ?? '', activeMarks));
      i += 2;
      continue;
    }

    if (ch === '`') {
      let ticks = 0;
      while (i + ticks < text.length && text[i + ticks] === '`') {
        ticks += 1;
      }
      const fence = '`'.repeat(ticks);
      const closeIdx = text.indexOf(fence, i + ticks);
      if (closeIdx !== -1) {
        let codeContent = text.slice(i + ticks, closeIdx);
        if (
          codeContent.length >= 2 &&
          codeContent.startsWith(' ') &&
          codeContent.endsWith(' ') &&
          codeContent.trim().length > 0
        ) {
          codeContent = codeContent.slice(1, -1);
        }
        if (codeContent.length > 0) {
          pushInlineNode(nodes, makeTextNode(codeContent, [...activeMarks, { type: 'code' }]));
        }
        i = closeIdx + ticks;
        continue;
      }
    }

    if (ch === '[') {
      const link = findLinkEnd(text, i);
      if (link && link.href.length > 0) {
        const label = text.slice(i + 1, link.labelEnd);
        const linkMarks: MarkSpec[] = [...activeMarks, { type: 'link', attrs: { href: link.href } }];
        for (const child of parseInline(label, linkMarks)) {
          pushInlineNode(nodes, child);
        }
        i = link.urlEnd + 1;
        continue;
      }
    }

    if (text.startsWith('***', i) || text.startsWith('___', i)) {
      const delim = text.slice(i, i + 3);
      if (text[i + 3] !== ' ' && text[i + 3] !== '\t') {
        const closeIdx = findClosingDelimiter(text, i + 3, delim);
        if (closeIdx > i + 3) {
          const inner = text.slice(i + 3, closeIdx);
          const nextMarks: MarkSpec[] = [...activeMarks, { type: 'bold' }, { type: 'italic' }];
          for (const child of parseInline(inner, nextMarks)) {
            pushInlineNode(nodes, child);
          }
          i = closeIdx + 3;
          continue;
        }
      }
    }

    if (text.startsWith('**', i) || text.startsWith('__', i)) {
      const delim = text.slice(i, i + 2);
      if (text[i + 2] !== ' ' && text[i + 2] !== '\t') {
        const closeIdx = findClosingDelimiter(text, i + 2, delim);
        if (closeIdx > i + 2) {
          const inner = text.slice(i + 2, closeIdx);
          const nextMarks: MarkSpec[] = [...activeMarks, { type: 'bold' }];
          for (const child of parseInline(inner, nextMarks)) {
            pushInlineNode(nodes, child);
          }
          i = closeIdx + 2;
          continue;
        }
      }
    }

    if (text.startsWith('~~', i)) {
      if (text[i + 2] !== ' ' && text[i + 2] !== '\t') {
        const closeIdx = findClosingDelimiter(text, i + 2, '~~');
        if (closeIdx > i + 2) {
          const inner = text.slice(i + 2, closeIdx);
          const nextMarks: MarkSpec[] = [...activeMarks, { type: 'strike' }];
          for (const child of parseInline(inner, nextMarks)) {
            pushInlineNode(nodes, child);
          }
          i = closeIdx + 2;
          continue;
        }
      }
    }

    if (ch === '*' || (ch === '_' && !isWordChar(text[i - 1]))) {
      if (text[i + 1] !== ' ' && text[i + 1] !== '\t' && text[i + 1] !== ch) {
        const closeIdx = findClosingDelimiter(text, i + 1, ch);
        if (closeIdx > i + 1) {
          const inner = text.slice(i + 1, closeIdx);
          const nextMarks: MarkSpec[] = [...activeMarks, { type: 'italic' }];
          for (const child of parseInline(inner, nextMarks)) {
            pushInlineNode(nodes, child);
          }
          i = closeIdx + 1;
          continue;
        }
      }
    }

    pushInlineNode(nodes, makeTextNode(ch, activeMarks));
    i += 1;
  }

  return nodes;
}

function serializeBlock(node: JSONContent, listDepth: number): string {
  switch (node.type) {
    case 'heading': {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)));
      const prefix = '#'.repeat(level);
      const inline = serializeInline(node.content ?? []);
      return inline.length > 0 ? `${prefix} ${inline}` : prefix;
    }

    case 'paragraph': {
      return serializeInline(node.content ?? []);
    }

    case 'horizontalRule': {
      return '---';
    }

    case 'codeBlock': {
      const language = typeof node.attrs?.language === 'string' ? node.attrs.language : '';
      const code = (node.content ?? []).map((child) => child.text ?? '').join('');
      const fence = code.includes('```') ? '````' : '```';
      return code.length > 0 ? `${fence}${language}\n${code}\n${fence}` : `${fence}${language}\n${fence}`;
    }

    case 'blockquote': {
      const inner = (node.content ?? [])
        .map((child) => serializeBlock(child, listDepth))
        .join('\n\n');
      return inner
        .split('\n')
        .map((line) => (line.length > 0 ? `> ${line}` : '>'))
        .join('\n');
    }

    case 'bulletList': {
      return serializeList(node.content ?? [], listDepth, () => '- ');
    }

    case 'orderedList': {
      const start = typeof node.attrs?.start === 'number' ? node.attrs.start : 1;
      return serializeList(node.content ?? [], listDepth, (index) => `${start + index}. `);
    }

    case 'taskList': {
      return serializeList(node.content ?? [], listDepth, (_index, item) => {
        const checked = Boolean(item.attrs?.checked);
        return checked ? '- [x] ' : '- [ ] ';
      });
    }

    default: {
      return serializeInline(node.content ?? []);
    }
  }
}

function serializeList(
  items: JSONContent[],
  listDepth: number,
  markerFor: (index: number, item: JSONContent) => string,
): string {
  const indent = '  '.repeat(listDepth);

  return items
    .map((item, index) => {
      const marker = markerFor(index, item);
      const children = item.content ?? [];
      if (children.length === 0) {
        return `${indent}${marker}`.trimEnd();
      }

      const [first, ...rest] = children;
      const firstLine = first ? serializeBlock(first, listDepth + 1) : '';
      const parts: string[] = [`${indent}${marker}${firstLine}`];

      for (const child of rest) {
        if (
          child.type === 'bulletList' ||
          child.type === 'orderedList' ||
          child.type === 'taskList'
        ) {
          parts.push(serializeBlock(child, listDepth + 1));
        } else {
          const childIndent = '  '.repeat(listDepth + 1);
          const rendered = serializeBlock(child, listDepth + 1)
            .split('\n')
            .map((line) => (line.length > 0 ? `${childIndent}${line}` : ''))
            .join('\n');
          parts.push(`\n${rendered}`);
        }
      }

      return parts.join('\n');
    })
    .join('\n');
}

function sortMarks(marks: MarkSpec[]): MarkSpec[] {
  return [...marks].sort((a, b) => (MARK_ORDER[a.type] ?? 99) - (MARK_ORDER[b.type] ?? 99));
}

function markKey(mark: MarkSpec): string {
  if (mark.type === 'link') {
    return `link:${String(mark.attrs?.href ?? '')}`;
  }
  return mark.type;
}

function openMark(mark: MarkSpec, codeDelimiter: string): string {
  switch (mark.type) {
    case 'bold':
      return '**';
    case 'italic':
      return '*';
    case 'strike':
      return '~~';
    case 'code':
      return codeDelimiter;
    case 'link':
      return '[';
    default:
      return '';
  }
}

function closeMark(mark: MarkSpec, codeDelimiter: string): string {
  switch (mark.type) {
    case 'bold':
      return '**';
    case 'italic':
      return '*';
    case 'strike':
      return '~~';
    case 'code':
      return codeDelimiter;
    case 'link':
      return `](${String(mark.attrs?.href ?? '')})`;
    default:
      return '';
  }
}

function serializeInline(nodes: JSONContent[]): string {
  let output = '';
  let activeMarks: MarkSpec[] = [];
  let activeCodeDelimiter = '`';

  for (const node of nodes) {
    if (node.type === 'hardBreak') {
      for (let i = activeMarks.length - 1; i >= 0; i -= 1) {
        const mark = activeMarks[i];
        if (mark) {
          output += closeMark(mark, activeCodeDelimiter);
        }
      }
      activeMarks = [];
      output += '  \n';
      continue;
    }

    if (node.type !== 'text' || !node.text) {
      continue;
    }

    const nextMarks = sortMarks(node.marks ?? []);
    const nextCodeDelimiter = node.text.includes('`') ? '``' : '`';

    let common = 0;
    while (common < activeMarks.length && common < nextMarks.length) {
      const activeMark = activeMarks[common];
      const nextMark = nextMarks[common];
      if (
        !activeMark ||
        !nextMark ||
        markKey(activeMark) !== markKey(nextMark) ||
        (activeMark.type === 'code' && activeCodeDelimiter !== nextCodeDelimiter)
      ) {
        break;
      }
      common += 1;
    }

    for (let i = activeMarks.length - 1; i >= common; i -= 1) {
      const mark = activeMarks[i];
      if (mark) {
        output += closeMark(mark, activeCodeDelimiter);
      }
    }

    for (let i = common; i < nextMarks.length; i += 1) {
      const mark = nextMarks[i];
      if (mark) {
        if (mark.type === 'code') {
          activeCodeDelimiter = nextCodeDelimiter;
        }
        output += openMark(mark, activeCodeDelimiter);
      }
    }

    activeMarks = nextMarks;
    output += node.text;
  }

  for (let i = activeMarks.length - 1; i >= 0; i -= 1) {
    const mark = activeMarks[i];
    if (mark) {
      output += closeMark(mark, activeCodeDelimiter);
    }
  }

  return output;
}
