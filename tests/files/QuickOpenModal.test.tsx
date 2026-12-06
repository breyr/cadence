import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { QuickOpenModal } from '../../src/files/QuickOpenModal';

describe('QuickOpenModal', () => {
  it('renders nothing when closed', () => {
    render(
      <QuickOpenModal
        isOpen={false}
        recentFiles={['/docs/notes.md']}
        onSelect={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('filters recent files as the user types and selects on Enter', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onClose = vi.fn();

    render(
      <QuickOpenModal
        isOpen={true}
        recentFiles={['/home/breyr/docs/alpha.md', '/home/breyr/docs/beta-plan.md']}
        onSelect={onSelect}
        onClose={onClose}
      />,
    );

    const input = screen.getByRole('textbox', { name: /filter recent files/i });
    await user.type(input, 'beta');

    expect(screen.queryByRole('button', { name: /alpha\.md/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /beta-plan\.md/i })).toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith('/home/breyr/docs/beta-plan.md');
  });

  it('closes when pressing Escape', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <QuickOpenModal
        isOpen={true}
        recentFiles={['/docs/notes.md']}
        onSelect={vi.fn()}
        onClose={onClose}
      />,
    );

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows empty state when no recent files match', () => {
    render(
      <QuickOpenModal
        isOpen={true}
        recentFiles={[]}
        onSelect={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByText(/no recent files/i)).toBeInTheDocument();
  });
});
