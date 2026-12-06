import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import { Extension, type Editor } from '@tiptap/react';
import {
  findMatchingAction,
  matchesKeyEvent,
  type KeybindingAction,
  type KeybindingsMap,
} from '../config/keybindings';

/**
 * Textblock style identifiers supported by Cadence's heading-flow commands and footer chooser.
 */
export type BlockStyle = 'paragraph' | 'blockquote' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;
type HeadingStyle = Exclude<BlockStyle, 'paragraph' | 'blockquote'>;

const HEADING_STYLES: ReadonlyArray<readonly [HeadingLevel, HeadingStyle]> = [
  [1, 'h1'],
  [2, 'h2'],
  [3, 'h3'],
  [4, 'h4'],
  [5, 'h5'],
  [6, 'h6'],
];

const STYLE_TO_LEVEL: Record<HeadingStyle, HeadingLevel> = {
  h1: 1,
  h2: 2,
  h3: 3,
  h4: 4,
  h5: 5,
  h6: 6,
};

/** Ordered from visually smallest (Body) to visually largest (H1). */
const SIZE_LADDER: readonly BlockStyle[] = ['paragraph', 'h6', 'h5', 'h4', 'h3', 'h2', 'h1'];

const ACTION_TO_STYLE: Partial<Record<KeybindingAction, BlockStyle>> = {
  heading_1: 'h1',
  heading_2: 'h2',
  heading_3: 'h3',
  heading_4: 'h4',
  heading_5: 'h5',
  heading_6: 'h6',
  paragraph: 'paragraph',
  blockquote: 'blockquote',
};

const HEADING_FLOW_PLUGIN_KEY = new PluginKey('cadenceHeadingFlow');

/**
 * Returns the active block style (`paragraph` or `h1`–`h6`) at the editor's current selection.
 */
export function getActiveBlockStyle(editor: Editor): BlockStyle {
  if (editor.isActive('blockquote')) {
    return 'blockquote';
  }
  for (const [level, style] of HEADING_STYLES) {
    if (editor.isActive('heading', { level })) {
      return style;
    }
  }
  return 'paragraph';
}

/**
 * Converts the current textblock to the requested heading level, blockquote, or Body paragraph.
 */
export function applyBlockStyle(editor: Editor, style: BlockStyle): boolean {
  if (style === 'blockquote') {
    return editor.chain().focus().toggleBlockquote().run();
  }
  if (editor.isActive('blockquote')) {
    editor.chain().focus().unsetBlockquote().run();
  }
  if (style === 'paragraph') {
    return editor.isActive('paragraph') ? true : editor.chain().focus().setParagraph().run();
  }
  return editor.chain().focus().setHeading({ level: STYLE_TO_LEVEL[style] }).run();
}

/**
 * Steps the current textblock one level visually larger (`Body → H6 → ... → H1`).
 * Clamps at `h1` and returns `false` when already at the maximum heading size.
 */
export function stepHeadingSizeUp(editor: Editor): boolean {
  const current = getActiveBlockStyle(editor);
  const index = SIZE_LADDER.indexOf(current);
  const nextStyle = SIZE_LADDER[index + 1];
  if (!nextStyle) {
    return false;
  }
  return applyBlockStyle(editor, nextStyle);
}

/**
 * Steps the current textblock one level visually smaller (`H1 → ... → H6 → Body`).
 * Clamps at `paragraph` and returns `false` when already Body text.
 */
export function stepHeadingSizeDown(editor: Editor): boolean {
  const current = getActiveBlockStyle(editor);
  const index = SIZE_LADDER.indexOf(current);
  const nextStyle = SIZE_LADDER[index - 1];
  if (!nextStyle) {
    return false;
  }
  return applyBlockStyle(editor, nextStyle);
}

/**
 * Creates the TipTap extension that handles rebindable heading-flow shortcuts
 * (read live from `getKeybindings`) and ensures pressing `Enter` at the end of
 * any heading (`H1`–`H6`) creates a new Body paragraph below it.
 */
export function createHeadingFlowExtension(getKeybindings: () => KeybindingsMap): Extension {
  return Extension.create({
    name: 'headingFlow',

    addProseMirrorPlugins() {
      const editor = this.editor;

      return [
        new Plugin({
          key: HEADING_FLOW_PLUGIN_KEY,
          props: {
            handleKeyDown(view, event) {
              const action = findMatchingAction(event, getKeybindings());
              if (action) {
                const directStyle = ACTION_TO_STYLE[action];
                if (directStyle) {
                  event.preventDefault();
                  applyBlockStyle(editor, directStyle);
                  return true;
                }
                if (action === 'heading_size_up') {
                  event.preventDefault();
                  stepHeadingSizeUp(editor);
                  return true;
                }
                if (action === 'heading_size_down') {
                  event.preventDefault();
                  stepHeadingSizeDown(editor);
                  return true;
                }
              }

              if (matchesKeyEvent(event, 'Mod+Shift+X')) {
                event.preventDefault();
                editor.chain().focus().toggleStrike().run();
                return true;
              }

              if (
                event.key === 'Enter' &&
                !event.shiftKey &&
                !event.ctrlKey &&
                !event.metaKey &&
                !event.altKey
              ) {
                const { selection, schema } = view.state;
                const { $from } = selection;
                if (
                  selection.empty &&
                  $from.parent.type.name === 'heading' &&
                  $from.parentOffset === $from.parent.content.size
                ) {
                  const paragraphType = schema.nodes.paragraph;
                  if (paragraphType) {
                    const insertPos = $from.after();
                    const tr = view.state.tr.insert(insertPos, paragraphType.create());
                    tr.setSelection(TextSelection.create(tr.doc, insertPos + 1));
                    view.dispatch(tr.scrollIntoView());
                    event.preventDefault();
                    return true;
                  }
                }
              }

              return false;
            },
          },
        }),
      ];
    },
  });
}
