# Cadence

A lightweight, distraction-free Markdown writer built with Tauri v2, React, TypeScript, and TipTap.

Cadence keeps the entire window focused on writing—zero toolbars, a borderless minimal footer, instant keyboard shortcuts for switching heading sizes and blockquotes without breaking flow, a right-edge Table of Contents minimap, live Omarchy theme sync, and dotfile-first customization.

## Features

- **Live-rendered Markdown:** Typora-style WYSIWYG backed by plain UTF-8 `.md` files (H1–H6, bold, italic, strikethrough, inline code, links, bullet/ordered/task lists, blockquotes, fenced code blocks, horizontal rules).
- **Flow-state heading shortcuts:** Jump directly to any heading level (`Ctrl+1`–`6`), Body (`Ctrl+0`), Blockquote (`Ctrl+Shift+B`), or step heading size up/down (`Ctrl+]` / `Ctrl+[`). Pressing `Enter` at the end of a heading returns to Body text.
- **Right-edge ToC minimap:** Vertically centered indented lines at rest; hover anywhere on the lines to expand a floating outline of all headings and jump smoothly to any section.
- **Minimal footer:** ToC toggle, Save, Open, `A` style & writing font picker (`Mono`, `Duo`, `Quattro`, `Sans`, `Serif`), filename/`Unsaved` status, word count, and a read-only `[i]` shortcuts map.
- **Live Omarchy theme & transparency:** Reads and watches `~/.local/state/omarchy/current/theme/colors.toml` for live theme switching, with configurable window opacity and 1-inch page margins.
- **Atomic saves & crash recovery:** Debounced shadow backups in `~/.local/share/cadence/recovery/` restore unsaved work on relaunch.

## Default Shortcuts

All shortcuts use `Mod` (`Ctrl` on Linux/Windows, `Cmd` on macOS) and can be rebound in `~/.config/cadence/config.toml`.

| Action | Shortcut |
|---|---|
| Body text | `Mod+0` |
| Heading 1 – 6 | `Mod+1` – `Mod+6` |
| Blockquote | `Mod+Shift+B` |
| Larger heading | `Mod+]` |
| Smaller heading | `Mod+[` |
| Bold | `Mod+B` |
| Italic | `Mod+I` |
| Strikethrough | `Mod+Shift+X` |
| Inline code | `Mod+E` |
| Toggle Table of Contents | `Mod+\` |
| Quick open recent files | `Mod+P` |
| New file | `Mod+N` |
| Open file | `Mod+O` |
| Save | `Mod+S` |
| Save As | `Mod+Shift+S` |

## Configuration (Dotfile-First)

On first launch, Cadence creates `~/.config/cadence/config.toml` and watches both `config.toml` and `~/.config/cadence/theme.css` for live reloads without restarting.

```toml
[theme]
# "omarchy" | "system" | "light" | "dark" | "sepia"
preset = "omarchy"
# 0.2 to 1.0 (1.0 is fully opaque)
opacity = 0.92

[typography]
font_family = "'iA Writer Mono S', 'JetBrainsMono Nerd Font', 'JetBrains Mono', ui-monospace, monospace"
base_size_px = 17
line_height = 1.85
column_width_px = 640
page_margin_px = 96

[typography.heading_scales]
h1 = 1.75
h2 = 1.45
h3 = 1.25
h4 = 1.12
h5 = 1.04
h6 = 0.96

[toc]
dim_while_typing = true
width_px = 220

[editor]
auto_save = false
recovery_debounce_ms = 1000
spellcheck = true
```

Add custom CSS overrides in `~/.config/cadence/theme.css` using `--cadence-bg`, `--cadence-fg`, `--cadence-accent`, `--cadence-font`, `--cadence-page-margin`, or any selector.

## Development

Prerequisites: Node.js 22+, Rust toolchain, and on Linux `webkit2gtk-4.1`, `gtk3`, `openssl`, `librsvg`.

```bash
npm install
npm run tauri dev
```

### Tests & Release Build

```bash
# Frontend tests & production bundle
npm run test
npm run build

# Rust backend tests
cargo test --manifest-path src-tauri/Cargo.toml

# Standalone release binary (embeds dist/)
npm run tauri -- build --no-bundle
```

## Releases

Pushing a `v*` tag (e.g., `v0.1.0`) triggers GitHub Actions ([release.yml](.github/workflows/release.yml)) to build and publish installers for macOS (Apple Silicon & Intel), Windows, and Linux.

## Acknowledgments & License

Inspired by [Omawrite](https://github.com/omacom/omawrite). Licensed under the [MIT License](LICENSE).
