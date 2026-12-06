import { Extension, type Editor } from '@tiptap/react';
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CadenceEditor } from '../../src/editor/CadenceEditor';

describe('CadenceEditor', () => {
  it('renders initial markdown constructs cleanly', () => {
    const markdown = [
      '# Main Title',
      '',
      'A paragraph with [Cadence](https://cadence.app).',
      '',
      '- [x] Completed task',
    ].join('\n');

    render(<CadenceEditor markdown={markdown} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Main Title' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cadence' })).toHaveAttribute('href', 'https://cadence.app');
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('notifies onEditorReady with the mounted TipTap editor', () => {
    const onEditorReady = vi.fn<(editor: Editor) => void>();

    render(<CadenceEditor markdown="# Ready" onEditorReady={onEditorReady} />);

    expect(onEditorReady).toHaveBeenCalledTimes(1);
    const editor = onEditorReady.mock.calls[0]?.[0];
    expect(editor?.getText()).toContain('Ready');
  });

  it('emits updated markdown on edits and does not clobber active typing when markdown prop updates with the same documentKey', () => {
    const onEditorReady = vi.fn<(editor: Editor) => void>();
    const onChange = vi.fn<(markdown: string, editor: Editor) => void>();

    const { rerender } = render(
      <CadenceEditor
        markdown="Initial"
        documentKey="doc-1"
        onEditorReady={onEditorReady}
        onChange={onChange}
      />,
    );

    const mountedEditor = onEditorReady.mock.calls[0]?.[0];
    expect(mountedEditor).toBeDefined();
    if (!mountedEditor) {
      return;
    }

    act(() => {
      mountedEditor.commands.insertContentAt(mountedEditor.state.doc.content.size - 1, ' edit');
    });

    expect(onChange).toHaveBeenCalled();
    expect(onChange.mock.lastCall?.[0]).toBe('Initial edit');

    // Simulate parent re-rendering with stale or echoed markdown while documentKey is unchanged
    rerender(
      <CadenceEditor
        markdown="Initial"
        documentKey="doc-1"
        onChange={onChange}
      />,
    );

    expect(screen.getByRole('textbox', { name: /markdown editor/i })).toHaveTextContent('Initial edit');
  });

  it('syncs new external markdown when documentKey changes without firing onChange', () => {
    const onChange = vi.fn<(markdown: string, editor: Editor) => void>();

    const { rerender } = render(
      <CadenceEditor markdown="# First Doc" documentKey="doc-1" onChange={onChange} />,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'First Doc' })).toBeInTheDocument();
    onChange.mockClear();

    rerender(<CadenceEditor markdown="## Second Doc" documentKey="doc-2" onChange={onChange} />);

    expect(screen.getByRole('heading', { level: 2, name: 'Second Doc' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: 'First Doc' })).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('invokes onSelectionChange when selection moves', () => {
    const onEditorReady = vi.fn<(editor: Editor) => void>();
    const onSelectionChange = vi.fn<(editor: Editor) => void>();

    render(
      <CadenceEditor
        markdown={'# Heading\n\nParagraph text'}
        onEditorReady={onEditorReady}
        onSelectionChange={onSelectionChange}
      />,
    );

    const mountedEditor = onEditorReady.mock.calls[0]?.[0];
    expect(mountedEditor).toBeDefined();
    if (!mountedEditor) {
      return;
    }
    onSelectionChange.mockClear();

    act(() => {
      mountedEditor.commands.setTextSelection(2);
    });

    expect(onSelectionChange).toHaveBeenCalled();
  });

  it('applies and updates the spellCheck attribute on the editor surface', () => {
    const { rerender } = render(<CadenceEditor markdown="Hello" spellCheck={false} />);

    const editorSurface = screen.getByRole('textbox', { name: /markdown editor/i });
    expect(editorSurface).toHaveAttribute('spellcheck', 'false');

    rerender(<CadenceEditor markdown="Hello" spellCheck={true} />);
    expect(editorSurface).toHaveAttribute('spellcheck', 'true');
  });

  it('registers extraExtensions passed via props', () => {
    const onEditorReady = vi.fn<(editor: Editor) => void>();
    const CustomExtension = Extension.create({ name: 'cadenceTestExtension' });

    render(
      <CadenceEditor
        markdown="Hello"
        extraExtensions={[CustomExtension]}
        onEditorReady={onEditorReady}
      />,
    );

    const mountedEditor = onEditorReady.mock.calls[0]?.[0];
    const names = mountedEditor?.extensionManager.extensions.map((ext) => ext.name) ?? [];
    expect(names).toContain('cadenceTestExtension');
  });
});
