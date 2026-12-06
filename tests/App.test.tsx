import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';

describe('App', () => {
  it('renders the Cadence editor workspace', () => {
    render(<App />);
    expect(screen.getByRole('main', { name: /cadence editor/i })).toBeInTheDocument();
  });
});
