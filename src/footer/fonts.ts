export interface FontPreset {
  id: string;
  label: string;
  stack: string;
}

export const FONT_PRESETS: readonly FontPreset[] = [
  {
    id: 'mono',
    label: 'Mono',
    stack: "'iA Writer Mono S', 'JetBrainsMono Nerd Font', 'JetBrains Mono', ui-monospace, monospace",
  },
  {
    id: 'duo',
    label: 'Duo',
    stack: "'iA Writer Duo S', 'iA Writer Duospace', ui-monospace, monospace",
  },
  {
    id: 'quattro',
    label: 'Quattro',
    stack: "'iA Writer Quattro S', system-ui, sans-serif",
  },
  {
    id: 'sans',
    label: 'Sans',
    stack: 'Inter, system-ui, sans-serif',
  },
  {
    id: 'serif',
    label: 'Serif',
    stack: "Georgia, 'Liberation Serif', serif",
  },
];
