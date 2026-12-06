import { act, render, screen } from '@testing-library/react';
import type { Editor } from '@tiptap/react';
import { describe, expect, it, vi } from 'vitest';
import { CadenceEditor } from '../../src/editor/CadenceEditor';

describe('CadenceEditor', () => {
  it('renders initial markdown constructs cleanly', () => {
    render(<CadenceEditor markdown={'# Title\n\nBody with **bold**.'} />);

    expect(screen.getByRole('textbox', { name: /markdown editor/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Title' })).toBeInTheDocument();
    expect(screen.getByText('bold')).toBeInTheDocument();
  });

  it('emits updated markdown on edits and does not clobber active typing with the same documentKey', () => {
    let editorRef: Editor | null = null;
    const onChange = vi.fn();

    const { rerender } = render(
      <CadenceEditor
        markdown="Initial"
        documentKey={1}
        onChange={onChange}
        onEditorReady={(ed) => {
          editorRef = ed;
        }}
      />,
    );

    act(() => {
      editorRef?.commands.setContent('<p>Typed live</p>', true);
    });

    expect(onChange).toHaveBeenCalledWith('Typed live', expect.anything());

    rerender(
      <CadenceEditor
        markdown="Stale external"
        documentKey={1}
        onChange={onChange}
      />,
    );

    expect(screen.getByText('Typed live')).toBeInTheDocument();
  });

  it('syncs new external markdown when documentKey changes without firing onChange', () => {
    const onChange = vi.fn();

    const { rerender } = render(
      <CadenceEditor markdown="Doc one" documentKey="a" onChange={onChange} />,
    );

    rerender(<CadenceEditor markdown="# Doc two" documentKey="b" onChange={onChange} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Doc two' })).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });
});
