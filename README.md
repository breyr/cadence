# Cadence

A lightweight, distraction-free Markdown writer built with Tauri v2, React, TypeScript, and TipTap.

Cadence keeps the entire window focused on writing—zero toolbars, a borderless minimal footer, instant keyboard shortcuts for switching heading sizes and blockquotes without breaking flow, a right-edge Table of Contents minimap, live Omarchy theme sync, and dotfile-first customization.

## Install

Download the file for your system from the [latest release](https://github.com/breyr/cadence/releases/latest). The builds are not code-signed, so macOS and Windows warn you the first time.

### macOS

1. Download `Cadence_<version>_aarch64.dmg` (Apple Silicon) or `Cadence_<version>_x64.dmg` (Intel).
2. Open it and drag **Cadence** into **Applications**.
3. Remove the quarantine flag, or macOS will refuse to open it:

   ```bash
   xattr -cr /Applications/Cadence.app
   ```

4. Open Cadence from Applications.

Repeat step 3 after each update.

### Linux

| Distribution | File | Install |
|---|---|---|
| Debian, Ubuntu | `.deb` | `sudo apt install ./Cadence_<version>_amd64.deb` |
| Fedora | `.rpm` | `sudo dnf install ./Cadence-<version>-1.x86_64.rpm` |
| Arch, Omarchy, others | `.AppImage` | `chmod +x Cadence_<version>_amd64.AppImage`, then run it |

If the AppImage does not start, install FUSE 2 (`fuse2` on Arch).

### Windows

Run `Cadence_<version>_x64-setup.exe`. If SmartScreen blocks it, choose **More info**, then **Run anyway**.

## Features

- **Live-rendered Markdown:** Typora-style WYSIWYG backed by plain UTF-8 `.md` files (H1–H6, bold, italic, strikethrough, inline code, links, bullet/ordered/task lists, blockquotes, fenced code blocks, horizontal rules).
- **Flow-state heading shortcuts:** Jump directly to any heading level (`Ctrl+1`–`6`), Body (`Ctrl+0`), Blockquote (`Ctrl+Shift+B`), or step heading size up/down (`Ctrl+]` / `Ctrl+[`). Pressing `Enter` at the end of a heading returns to Body text.
- **Right-edge ToC minimap:** Vertically centered indented lines at rest; hover anywhere on the lines to expand a floating outline of all headings and jump smoothly to any section.
- **Minimal footer:** ToC toggle, Save, Open, `A` style & writing font picker (`Mono`, `Duo`, `Quattro`, `Sans`, `Serif`), filename/`Unsaved` status, word count, and a read-only `[i]` shortcuts map.
- **Live Omarchy theme & transparency:** Reads and watches `~/.local/state/omarchy/current/theme/colors.toml` for live theme switching, with configurable window opacity and 1-inch page margins. On macOS the window has a native blur behind it and no separate title bar.
- **Atomic saves & crash recovery:** Debounced shadow backups in the data directory's `recovery/` folder restore unsaved work on relaunch.
- **Unsaved-work warning:** Closing the window (or `⌘Q` on macOS) with unsaved changes asks first.
- **Open from the file manager:** Installed builds register for `.md` and `.markdown`, so Finder's "Open With" works on macOS.

## Default Shortcuts

`Mod` is `Ctrl` on Linux/Windows and `Cmd` on macOS. All of these except bold, italic, strikethrough and inline code can be rebound in [`config.toml`](#configuration).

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

## Configuration

Cadence creates `config.toml` on first launch. Saved changes apply without a restart.

| System | `config.toml` and `theme.css` |
|---|---|
| macOS | `~/Library/Application Support/cadence/` |
| Linux | `~/.config/cadence/` |
| Windows | `%APPDATA%\cadence\` |

Setting `XDG_CONFIG_HOME` changes the location. App state and crash recovery files are in the same folder on macOS and Windows, and in `~/.local/share/cadence/` on Linux.

### Configure it with an agent

Paste one of these into a coding agent that can edit files on your machine. Start with this context, replacing the path with yours from the table above:

> My Markdown editor Cadence reads `~/Library/Application Support/cadence/config.toml` and an optional `theme.css` in the same folder. Read the Configuration section of https://github.com/breyr/cadence#configuration for the valid keys. Only use those keys, because unknown keys are silently ignored. Keep my other settings.

Then add what you want:

- **Match the system:** "Set the theme preset to `system` and make the window fully opaque."
- **More see-through:** "Lower the window opacity to 0.8."
- **Long-form writing:** "Make the text 19px, the column 720px wide and the line height 1.9."
- **Different font:** "Find the monospace fonts installed on this machine, let me pick one, and set it as `font_family` and `mono_font_family`."
- **Rebind keys:** "Make the table of contents toggle `Mod+Shift+T`. Check it does not clash with another binding."
- **Custom colors:** "Create `theme.css` with a warm dark palette. Override the `--cadence-*` color variables on `:root` and mark each one `!important`."
- **Auto-save:** "Turn on auto-save."

A font picked from the footer's **A** menu takes priority over `font_family`. If a change breaks the TOML, Cadence keeps the last valid settings and shows the error in the footer.

### All settings

The default `omarchy` preset follows your Omarchy theme, and is plain dark elsewhere. `system` follows the light or dark appearance, checked when the config loads.

```toml
# Cadence configuration
# Changes reload live without restarting the app.

[theme]
# "omarchy" | "system" | "light" | "dark" | "sepia"
preset = "omarchy"
# Window background opacity (0.2 to 1.0; 1.0 is fully opaque)
opacity = 0.92

[typography]
font_family = "'iA Writer Mono S', 'JetBrainsMono Nerd Font', 'JetBrains Mono', ui-monospace, monospace"
mono_font_family = "'iA Writer Mono S', 'JetBrainsMono Nerd Font', 'JetBrains Mono', ui-monospace, monospace"
base_size_px = 17
line_height = 1.85
column_width_px = 640
# 96px = 1 inch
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

[keybindings]
heading_1 = "Mod+1"
heading_2 = "Mod+2"
heading_3 = "Mod+3"
heading_4 = "Mod+4"
heading_5 = "Mod+5"
heading_6 = "Mod+6"
paragraph = "Mod+0"
blockquote = "Mod+Shift+B"
heading_size_up = "Mod+]"
heading_size_down = "Mod+["
toggle_toc = "Mod+\\"
file_new = "Mod+N"
file_open = "Mod+O"
file_save = "Mod+S"
file_save_as = "Mod+Shift+S"
quick_open = "Mod+P"
```

`theme.css` can restyle anything. Variables need `!important` to beat the built-in theme:

```css
:root {
  --cadence-bg: #101014 !important;
  --cadence-fg: #e6e1cf !important;
  --cadence-accent: #ffb454 !important;
}
```

## Development

Prerequisites: Node.js 22+, Rust toolchain, and on Linux `webkit2gtk-4.1`, `gtk3`, `openssl`, `librsvg`.

```bash
npm install
npm run tauri dev
```

On macOS, Homebrew's `rustup` does not put `cargo` on your `PATH`. If you see `failed to run 'cargo metadata'`, add this to `~/.zshrc`:

```bash
export PATH="$(dirname "$(rustup which cargo)"):$PATH"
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

Pushing a `v*` tag (for example `v0.1.0`) runs [release.yml](.github/workflows/release.yml), which builds and publishes the installers above.

## Acknowledgments & License

Inspired by [Omawrite](https://github.com/omacom/omawrite). Licensed under the [MIT License](LICENSE).
