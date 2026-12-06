import { EditorContent, useEditor, type AnyExtension, type Editor } from '@tiptap/react';
import { useEffect, useMemo, useRef } from 'react';
import { createBaseExtensions } from './extensions';
import { jsonToMarkdown, markdownToJson } from './markdownCodec';

/**
 * Props for the core TipTap-backed Markdown editor component.
 */
export interface CadenceEditorProps {
  /** Initial or external Markdown document content. */
  markdown: string;
  /**
   * Changes to `documentKey` trigger a full content reload from `markdown`
   * without clobbering active typing while the key remains unchanged.
   */
  documentKey?: string | number;
  /** Called with canonical Markdown whenever the document changes via user or command edits. */
  onChange?: (markdown: string, editor: Editor) => void;
  /** Called once when the underlying TipTap `Editor` instance is ready. */
  onEditorReady?: (editor: Editor) => void;
  /** Called whenever the editor selection moves. */
  onSelectionChange?: (editor: Editor) => void;
  /** Additional TipTap extensions composed on top of the base Markdown schema. */
  extraExtensions?: AnyExtension[];
  /** Controls browser spellcheck on the contenteditable surface. */
  spellCheck?: boolean;
  /** Placeholder shown when the document is empty. */
  placeholder?: string;
}

/**
 * Distraction-free live-rendered Markdown editor built on TipTap.
 */
export function CadenceEditor({
  markdown,
  documentKey,
  onChange,
  onEditorReady,
  onSelectionChange,
  extraExtensions,
  spellCheck = true,
  placeholder,
}: CadenceEditorProps) {
  const onChangeRef = useRef(onChange);
  const onEditorReadyRef = useRef(onEditorReady);
  const onSelectionChangeRef = useRef(onSelectionChange);
  const prevDocumentKeyRef = useRef<string | number | undefined>(documentKey);
  const initialMarkdownRef = useRef(markdown);

  onChangeRef.current = onChange;
  onEditorReadyRef.current = onEditorReady;
  onSelectionChangeRef.current = onSelectionChange;

  const extensions = useMemo(
    () => [...createBaseExtensions({ placeholder }), ...(extraExtensions ?? [])],
    [placeholder, extraExtensions],
  );

  const editor = useEditor({
    extensions,
    content: markdownToJson(initialMarkdownRef.current),
    autofocus: 'start',
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Markdown editor',
        spellcheck: String(spellCheck),
        class: 'cadence-editor-surface',
      },
    },
    onUpdate: ({ editor: activeEditor }) => {
      onChangeRef.current?.(jsonToMarkdown(activeEditor.getJSON()), activeEditor);
    },
    onSelectionUpdate: ({ editor: activeEditor }) => {
      onSelectionChangeRef.current?.(activeEditor);
    },
  });

  useEffect(() => {
    if (editor) {
      onEditorReadyRef.current?.(editor);
    }
  }, [editor]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    if (prevDocumentKeyRef.current !== documentKey) {
      prevDocumentKeyRef.current = documentKey;
      editor.commands.setContent(markdownToJson(markdown), false);
      editor.commands.focus('start');
    }
  }, [editor, documentKey, markdown]);

  useEffect(() => {
    if (!editor) {
      return;
    }
    editor.view.dom.setAttribute('spellcheck', String(spellCheck));
  }, [editor, spellCheck]);

  return <EditorContent editor={editor} />;
}
