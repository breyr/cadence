# Cadence — Product & Engineering Specification (SDD)

## 1. Overview

**Cadence** is a lightweight, distraction-free, keyboard-first Markdown writing application built with **Tauri v2**, **React**, **TypeScript**, and **TipTap (ProseMirror)**.

Inspired by Omawrite's minimal single-file focus, Cadence adds two flow-state capabilities:
1. **Instant heading-level switching** via customizable keyboard shortcuts and a subtle footer style chooser.
2. **A collapsible Table of Contents (ToC) sidenav** derived live from heading anchors.

### Core Design Principle
**Zero chrome outside the footer.** There is no top toolbar, no menu bar, no tab bar, and no file-tree sidebar. The canvas is dedicated exclusively to writing; every icon and status control lives in a single unobtrusive footer.

### Non-Goals (v1)
- Folder/vault browser or multi-tab document management
- Cloud sync or internal note database
- Extended Markdown (tables, KaTeX math, footnotes, embedded images)
- In-app settings GUI (all configuration is dotfile-first)
- Export to PDF/DOCX/HTML
- Vim modal editing

---

## 2. Architecture & Tech Stack

| Layer | Technology | Rationale |
|---|---|---|
| Desktop shell | Tauri v2 (Rust + system WebView) | Small binary, fast startup, low RAM, Linux-first with cross-platform `Mod` key defaults |
| Frontend | React 19 + TypeScript + Vite | First-class TipTap bindings, clean state for ToC/footer/quick-open |
| Editor engine | TipTap / ProseMirror | Structured document model, reliable heading commands, live WYSIWYG backed by Markdown |
| Config watcher | Rust `notify` + `toml` + `serde` | Atomic file I/O and live-reloading `~/.config/cadence/` dotfiles |
| Testing | Vitest + Testing Library (FE), `cargo test` (BE) | Fast unit and behavior tests for TDD/SDD |

### Directory Structure (Planned)
```text
~/Projects/cadence/
├── SPEC.md
├── package.json
├── vite.config.ts
├── tsconfig.json
├── src/                      # React + TypeScript frontend
│   ├── main.tsx
│   ├── App.tsx
│   ├── editor/               # TipTap extensions, Markdown codec, heading commands
│   ├── toc/                  # Heading extraction, slugger, scrollspy, ToC sidebar
│   ├── footer/               # Minimal footer, style chooser popover, word count
│   ├── files/                # File lifecycle, quick-open palette, recovery hook
│   ├── config/               # Config types, defaults, CSS variable applicator, keybinding matcher
│   └── styles/               # Base CSS + built-in theme tokens (light, dark, sepia)
└── src-tauri/                # Rust Tauri v2 backend
    ├── Cargo.toml
    ├── tauri.conf.json
    └── src/
        ├── main.rs
        ├── lib.rs
        ├── config.rs         # TOML loading, defaults, file watcher
        ├── files.rs          # Read/write/atomic save, recent files, CLI arg
        ├── recovery.rs       # Shadow recovery snapshots & UI state persistence
        └── paths.rs          # XDG config/data path resolution
```

---

## 3. Document & Markdown Contract

### Source of Truth
Documents are stored on disk as plain UTF-8 Markdown (`.md`) files with LF (`\n`) line endings.

### Supported Constructs (Core Prose)
- Headings: `H1`–`H6` (ATX syntax `#`..`######`)
- Paragraphs
- Inline marks: **bold** (`**`), *italic* (`*`), ~~strikethrough~~ (`~~`), `inline code` (`` ` ``), links (`[text](url)`)
- Lists: unordered (`-`), ordered (`1.`), task lists (`- [ ]` / `- [x]`)
- Blockquotes (`>`)
- Fenced code blocks (` ```lang `)
- Horizontal rules (`---`)

### Editing Experience
- **Typora-style live rendering:** Markdown syntax markers (`#`, `**`, etc.) are hidden; headings render immediately at their configured font sizes.
- **Markdown input rules:** Typing `# ` through `###### ` at the start of a line converts that block to the corresponding heading level. Standard inline Markdown triggers (`**bold**`, `*italic*`, `` `code` ``, `- `, `1. `, `> `, `---`) work automatically.
- **Clean round-trip:** Loading a `.md` file and saving without changes produces clean, canonical Markdown with no spurious HTML tags.

---

## 4. Heading Shortcuts & Flow-State Contract

### Default Keybindings
All shortcuts use `Mod` (`Ctrl` on Linux/Windows, `Cmd` on macOS) and are rebindable in `config.toml`.

| Action ID | Default Shortcut | Behavior |
|---|---|---|
| `heading_1` .. `heading_6` | `Mod+1` .. `Mod+6` | Convert current textblock to H1..H6 |
| `paragraph` | `Mod+0` | Convert current textblock to Body paragraph |
| `heading_size_up` | `Mod+]` | Step block visually larger: `Body → H6 → H5 → H4 → H3 → H2 → H1` (clamps at H1) |
| `heading_size_down` | `Mod+[` | Step block visually smaller: `H1 → H2 → H3 → H4 → H5 → H6 → Body` (clamps at Body) |
| `toggle_toc` | `Mod+\` | Toggle Table of Contents sidenav |
| `file_new` | `Mod+N` | Create new blank document (prompts if dirty) |
| `file_open` | `Mod+O` | Open native `.md` file picker (prompts if dirty) |
| `file_save` | `Mod+S` | Save to current path (or trigger Save As if untitled) |
| `file_save_as` | `Mod+Shift+S` | Save As via native dialog |
| `quick_open` | `Mod+P` | Open minimal recent-files quick-open palette |

### Flow-Preserving Enter
- Pressing `Enter` at the end of a heading (`H1`–`H6`) creates a new **Body** paragraph below it so the writer immediately continues in body prose without reaching for a shortcut.
- Pressing `Enter` in the middle of a heading splits the heading cleanly; the trailing text becomes a Body paragraph if split at the end, or continues naturally.

---

## 5. Table of Contents (ToC) Sidenav Contract

### Heading Extraction & Anchors
- Derived reactively from the ProseMirror document whenever heading nodes change.
- Each entry has `{ id: string, level: 1..6, text: string, pos: number }`.
- Anchor `id` is generated via deterministic slugification (lowercase, strip punctuation, spaces to `-`). Duplicate headings receive `-2`, `-3`, etc.
- Empty headings render as a muted placeholder (`Untitled heading`) in the ToC so structure remains visible while typing.

### Behavior & Layout
- Collapsible left sidebar; toggled via `toggle_toc` shortcut or the footer ToC icon.
- Open/closed state is persisted across launches in `~/.local/share/cadence/state.json`.
- Displays nested H1–H6 hierarchy with subtle indentation per level.
- **Active section tracking:** Highlights the heading that owns the current cursor position; when scrolling without moving the cursor, highlights the top-most visible heading.
- **Jump to section:** Clicking a ToC item smoothly scrolls the target heading into view and focuses the editor at that heading.
- **Dim while typing:** When `toc.dim_while_typing = true`, the ToC gently fades to reduced opacity while typing and restores to full opacity on pointer hover or after a brief typing pause.

---

## 6. Minimal Footer Contract

The footer is the **only** surface containing icons or UI controls. It stays low-contrast and unobtrusive at the bottom of the window, modeled directly after Omawrite's footer.

| Region | Contents |
|---|---|
| Left | Minimal icon controls: **ToC toggle icon** (reflects open/closed state), **Folder/Open icon** (`file_open`), **Save icon** (`file_save`), and **Font/Block style icon + chooser** (`Body`, `H1`–`H6`) synced to the current cursor/selection (clicking opens an upward minimal popover listing `Body` and `H1`–`H6` with active shortcut hints) |
| Right | Subtle document name (or `Untitled`), an **`Unsaved` tag** when the buffer has unsaved edits, and live **word count** (e.g., `412 words`) |
| Transient status | Non-intrusive inline message in footer when config reloads or has a TOML parse error (auto-clears after 4s) |

---

## 7. File Lifecycle, Auto-Save & Crash Recovery

### Opening & Launching
- If invoked with a file path CLI argument (`cadence notes.md`), opens that file directly.
- Otherwise opens the most recent existing file (or a clean blank document if none/deleted).
- Recent files list (up to 20 entries) is stored in `~/.local/share/cadence/state.json` and accessible via `Mod+P` quick-open palette.
- Attempting to discard unsaved changes (`New`, `Open`, window close) prompts a confirmation dialog (`Save`, `Discard`, `Cancel`).

### Auto-Save & Crash Recovery
- **Crash recovery (always enabled):** Any unsaved edit is debounced (`editor.recovery_debounce_ms`, default `1000`ms) and atomically written (temp file + rename) to `~/.local/share/cadence/recovery/current.json` containing `{ file_path, content, updated_at }`.
- **Clean exit / save:** Saving to disk or explicitly discarding clears the recovery snapshot.
- **Startup restore:** If a recovery snapshot exists on launch and differs from disk (or has no backing file), Cadence restores the buffer and marks the document dirty so zero work is lost.
- **Optional auto-save:** When `editor.auto_save = true` (default `false`), edits to an already-saved file are also written directly to disk after the debounce interval.

---

## 8. Dotfile-First Customization Contract

### File Locations (XDG-compliant)
- Config: `$XDG_CONFIG_HOME/cadence/config.toml` (default `~/.config/cadence/config.toml`)
- User CSS: `$XDG_CONFIG_HOME/cadence/theme.css` (default `~/.config/cadence/theme.css`)
- App state & recovery: `$XDG_DATA_HOME/cadence/` (default `~/.local/share/cadence/`)

On first launch, if `config.toml` does not exist, Cadence writes a cleanly commented default `config.toml`. Both `config.toml` and `theme.css` are watched by the Rust backend and live-reload without restarting the app. If `config.toml` has a syntax error, Cadence retains the last valid config and displays a brief parse error in the footer.

### `config.toml` Schema & Defaults
```toml
[theme]
# "system" | "light" | "dark" | "sepia"
preset = "system"

[typography]
font_family = "Inter, system-ui, sans-serif"
mono_font_family = "JetBrains Mono, ui-monospace, monospace"
base_size_px = 17
line_height = 1.7
column_width_px = 720

[typography.heading_scales]
h1 = 2.0
h2 = 1.6
h3 = 1.35
h4 = 1.15
h5 = 1.05
h6 = 0.95

[toc]
dim_while_typing = true
width_px = 240

[editor]
auto_save = false
recovery_debounce_ms = 1000
spellcheck = true

[keybindings]
heading_1 = "Mod+1"
heading_2 = "Mod+2"
heading_3 = "Mod+3"
heading_4 = "Mod+4"
heading_5 = "Mod+5"
heading_6 = "Mod+6"
paragraph = "Mod+0"
heading_size_up = "Mod+]"
heading_size_down = "Mod+["
toggle_toc = "Mod+\\"
file_new = "Mod+N"
file_open = "Mod+O"
file_save = "Mod+S"
file_save_as = "Mod+Shift+S"
quick_open = "Mod+P"
```

### CSS Custom Properties (for `theme.css`)
`theme.css` is injected last in `<head>` so any variable or selector override wins cleanly:
- `--cadence-bg`, `--cadence-surface`, `--cadence-fg`, `--cadence-fg-muted`, `--cadence-border`, `--cadence-accent`
- `--cadence-font`, `--cadence-font-mono`, `--cadence-font-size`, `--cadence-line-height`, `--cadence-column-width`
- `--cadence-h1-scale` .. `--cadence-h6-scale`
- `--cadence-toc-width`

---

## 9. Tauri IPC Contract

### Commands (`invoke`)
| Command | Arguments | Returns |
|---|---|---|
| `get_initial_file` | — | `Option<String>` (CLI file path if passed) |
| `read_file` | `{ path: string }` | `string` |
| `write_file` | `{ path: string, content: string }` | `()` (atomic write) |
| `load_config` | — | `{ config: AppConfig, error: Option<string> }` |
| `load_user_css` | — | `string` |
| `save_recovery` | `{ file_path: Option<string>, content: string }` | `()` |
| `load_recovery` | — | `Option<RecoverySnapshot>` |
| `clear_recovery` | — | `()` |
| `load_ui_state` | — | `UiState` (`{ toc_open: bool, recent_files: string[] }`) |
| `save_ui_state` | `{ state: UiState }` | `()` |

### Events (`listen`)
- `config-changed`: payload `{ config: AppConfig, error: Option<string> }`
- `user-css-changed`: payload `string`

---

## 10. Implementation Slices & Acceptance Criteria (SDD)

Each slice is built TDD-first (failing tests before production code) and verified before moving to the next:

1. **Slice 1 — Project Scaffold & Core Markdown Editor**
   - Tauri v2 + React + TS + Vite + Vitest + Cargo workspace compiles and passes smoke tests.
   - TipTap renders core prose Markdown cleanly and round-trips to `.md`.
2. **Slice 2 — Heading Shortcuts & Minimal Footer**
   - `Mod+1..6`, `Mod+0`, `Mod+]`, `Mod+[`, `# ` triggers, and Enter-after-heading-returns-to-Body all work and pass unit tests.
   - Footer displays the Omawrite-style minimal controls (ToC icon, Folder/Open icon, Save icon, Font/Block style icon + live-synced `Body`/`H1`–`H6` chooser), filename, `Unsaved` tag when dirty, and live word count; no chrome exists outside the footer.
3. **Slice 3 — Table of Contents Sidenav**
   - Extracts nested H1–H6 with disambiguated anchor slugs.
   - Toggleable via shortcut and footer icon; persists state; tracks active section; clicks scroll smoothly to heading; dims while typing when configured.
4. **Slice 4 — File Lifecycle, Quick Open & Crash Recovery**
   - Open/Save/Save As/New with dirty confirmation, CLI file argument, `Mod+P` recent-files palette.
   - Debounced atomic recovery snapshots restore unsaved work on relaunch and clear on save/discard.
5. **Slice 5 — Live-Reloading Dotfiles (`config.toml` & `theme.css`)**
   - Auto-creates default `config.toml` on first launch; live-reloads typography, theme presets, keybindings, ToC settings, and `theme.css` without restart; gracefully surfaces TOML parse errors in the footer.
