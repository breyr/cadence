use std::ffi::OsStr;
use std::fs;
use std::io;
use std::sync::{Arc, Mutex};

use notify::{Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use tauri::Emitter;

use crate::files::write_text_file_atomic;
use crate::paths::AppPaths;

pub const CONFIG_CHANGED_EVENT: &str = "config-changed";
pub const USER_CSS_CHANGED_EVENT: &str = "user-css-changed";

pub const DEFAULT_CONFIG_TOML: &str = r#"# Cadence configuration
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
"#;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(default)]
pub struct AppConfig {
    pub theme: ThemeConfig,
    pub typography: TypographyConfig,
    pub toc: TocConfig,
    pub editor: EditorConfig,
    pub keybindings: KeybindingsConfig,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct ThemeConfig {
    pub preset: String,
    pub opacity: f64,
}

impl Default for ThemeConfig {
    fn default() -> Self {
        Self {
            preset: "omarchy".to_string(),
            opacity: 0.92,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct TypographyConfig {
    pub font_family: String,
    pub mono_font_family: String,
    pub base_size_px: u32,
    pub line_height: f64,
    pub column_width_px: u32,
    pub page_margin_px: u32,
    pub heading_scales: HeadingScalesConfig,
}

impl Default for TypographyConfig {
    fn default() -> Self {
        Self {
            font_family: "'iA Writer Mono S', 'JetBrainsMono Nerd Font', 'JetBrains Mono', ui-monospace, monospace".to_string(),
            mono_font_family: "'iA Writer Mono S', 'JetBrainsMono Nerd Font', 'JetBrains Mono', ui-monospace, monospace".to_string(),
            base_size_px: 17,
            line_height: 1.85,
            column_width_px: 640,
            page_margin_px: 96,
            heading_scales: HeadingScalesConfig::default(),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct HeadingScalesConfig {
    pub h1: f64,
    pub h2: f64,
    pub h3: f64,
    pub h4: f64,
    pub h5: f64,
    pub h6: f64,
}

impl Default for HeadingScalesConfig {
    fn default() -> Self {
        Self {
            h1: 1.75,
            h2: 1.45,
            h3: 1.25,
            h4: 1.12,
            h5: 1.04,
            h6: 0.96,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct TocConfig {
    pub dim_while_typing: bool,
    pub width_px: u32,
}

impl Default for TocConfig {
    fn default() -> Self {
        Self {
            dim_while_typing: true,
            width_px: 220,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct EditorConfig {
    pub auto_save: bool,
    pub recovery_debounce_ms: u64,
    pub spellcheck: bool,
}

impl Default for EditorConfig {
    fn default() -> Self {
        Self {
            auto_save: false,
            recovery_debounce_ms: 1000,
            spellcheck: true,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct KeybindingsConfig {
    pub heading_1: String,
    pub heading_2: String,
    pub heading_3: String,
    pub heading_4: String,
    pub heading_5: String,
    pub heading_6: String,
    pub paragraph: String,
    pub blockquote: String,
    pub heading_size_up: String,
    pub heading_size_down: String,
    pub toggle_toc: String,
    pub file_new: String,
    pub file_open: String,
    pub file_save: String,
    pub file_save_as: String,
    pub quick_open: String,
}

impl Default for KeybindingsConfig {
    fn default() -> Self {
        Self {
            heading_1: "Mod+1".to_string(),
            heading_2: "Mod+2".to_string(),
            heading_3: "Mod+3".to_string(),
            heading_4: "Mod+4".to_string(),
            heading_5: "Mod+5".to_string(),
            heading_6: "Mod+6".to_string(),
            paragraph: "Mod+0".to_string(),
            blockquote: "Mod+Shift+B".to_string(),
            heading_size_up: "Mod+]".to_string(),
            heading_size_down: "Mod+[".to_string(),
            toggle_toc: "Mod+\\".to_string(),
            file_new: "Mod+N".to_string(),
            file_open: "Mod+O".to_string(),
            file_save: "Mod+S".to_string(),
            file_save_as: "Mod+Shift+S".to_string(),
            quick_open: "Mod+P".to_string(),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct ConfigLoadResult {
    pub config: AppConfig,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ConfigWatchChanges {
    pub config_changed: bool,
    pub css_changed: bool,
}

pub struct ConfigState {
    last_valid: Arc<Mutex<AppConfig>>,
}

impl ConfigState {
    pub fn new() -> Self {
        Self {
            last_valid: Arc::new(Mutex::new(AppConfig::default())),
        }
    }

    pub fn shared(&self) -> Arc<Mutex<AppConfig>> {
        Arc::clone(&self.last_valid)
    }
}

impl Default for ConfigState {
    fn default() -> Self {
        Self::new()
    }
}

pub struct ConfigWatcher {
    _watcher: Mutex<RecommendedWatcher>,
}

pub fn ensure_and_load_config(paths: &AppPaths, previous_valid: &AppConfig) -> ConfigLoadResult {
    let config_path = paths.config_file();
    match fs::read_to_string(&config_path) {
        Ok(contents) => match toml::from_str::<AppConfig>(&contents) {
            Ok(config) => ConfigLoadResult {
                config,
                error: None,
            },
            Err(err) => ConfigLoadResult {
                config: previous_valid.clone(),
                error: Some(format!("failed to parse {}: {err}", config_path.display())),
            },
        },
        Err(err) if err.kind() == io::ErrorKind::NotFound => {
            match write_text_file_atomic(&config_path, DEFAULT_CONFIG_TOML) {
                Ok(()) => ConfigLoadResult {
                    config: AppConfig::default(),
                    error: None,
                },
                Err(write_err) => ConfigLoadResult {
                    config: previous_valid.clone(),
                    error: Some(write_err),
                },
            }
        }
        Err(err) => ConfigLoadResult {
            config: previous_valid.clone(),
            error: Some(format!("failed to read {}: {err}", config_path.display())),
        },
    }
}

pub fn load_user_css_from(paths: &AppPaths) -> Result<String, String> {
    let css_path = paths.theme_css_file();
    match fs::read_to_string(&css_path) {
        Ok(contents) => Ok(contents),
        Err(err) if err.kind() == io::ErrorKind::NotFound => Ok(String::new()),
        Err(err) => Err(format!("failed to read {}: {err}", css_path.display())),
    }
}

pub fn classify_watch_event(event: &Event) -> ConfigWatchChanges {
    if matches!(event.kind, EventKind::Access(_)) {
        return ConfigWatchChanges {
            config_changed: false,
            css_changed: false,
        };
    }

    let mut config_changed = false;
    let mut css_changed = false;

    for path in &event.paths {
        match path.file_name().and_then(OsStr::to_str) {
            Some("config.toml") => config_changed = true,
            Some("theme.css") => css_changed = true,
            _ => {}
        }
    }

    ConfigWatchChanges {
        config_changed,
        css_changed,
    }
}

pub fn start_config_watcher(
    app_handle: tauri::AppHandle,
    paths: AppPaths,
    last_valid: Arc<Mutex<AppConfig>>,
) -> Result<ConfigWatcher, String> {
    fs::create_dir_all(&paths.config_dir).map_err(|err| {
        format!(
            "failed to create config directory {}: {err}",
            paths.config_dir.display()
        )
    })?;

    let watch_paths = paths.clone();
    let mut watcher = notify::recommended_watcher(move |event_result: notify::Result<Event>| {
        let event = match event_result {
            Ok(event) => event,
            Err(err) => {
                eprintln!("config watcher error: {err}");
                return;
            }
        };

        let changes = classify_watch_event(&event);

        if changes.config_changed {
            let result = {
                let mut guard = last_valid
                    .lock()
                    .unwrap_or_else(|poisoned| poisoned.into_inner());
                let loaded = ensure_and_load_config(&watch_paths, &guard);
                if loaded.error.is_none() {
                    *guard = loaded.config.clone();
                }
                loaded
            };

            if let Err(err) = app_handle.emit(CONFIG_CHANGED_EVENT, &result) {
                eprintln!("failed to emit {CONFIG_CHANGED_EVENT}: {err}");
            }
        }

        if changes.css_changed {
            match load_user_css_from(&watch_paths) {
                Ok(css) => {
                    if let Err(err) = app_handle.emit(USER_CSS_CHANGED_EVENT, css) {
                        eprintln!("failed to emit {USER_CSS_CHANGED_EVENT}: {err}");
                    }
                }
                Err(err) => {
                    eprintln!("failed to reload user CSS: {err}");
                }
            }
        }
    })
    .map_err(|err| format!("failed to create config watcher: {err}"))?;

    watcher
        .watch(&paths.config_dir, RecursiveMode::NonRecursive)
        .map_err(|err| {
            format!(
                "failed to watch config directory {}: {err}",
                paths.config_dir.display()
            )
        })?;

    Ok(ConfigWatcher {
        _watcher: Mutex::new(watcher),
    })
}

#[tauri::command]
pub fn load_config(state: tauri::State<'_, ConfigState>) -> ConfigLoadResult {
    let mut guard = state
        .last_valid
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());

    let paths = match AppPaths::resolve() {
        Ok(paths) => paths,
        Err(err) => {
            return ConfigLoadResult {
                config: guard.clone(),
                error: Some(err),
            };
        }
    };

    let result = ensure_and_load_config(&paths, &guard);
    if result.error.is_none() {
        *guard = result.config.clone();
    }
    result
}

#[tauri::command]
pub fn load_user_css() -> Result<String, String> {
    let paths = AppPaths::resolve()?;
    load_user_css_from(&paths)
}

#[cfg(test)]
mod tests {
    use super::*;
    use notify::event::{AccessKind, CreateKind, DataChange, ModifyKind, RenameMode};
    use std::fs;
    use std::path::PathBuf;
    use tempfile::TempDir;

    fn test_paths(dir: &TempDir) -> AppPaths {
        AppPaths::from_roots(dir.path().join("config"), dir.path().join("data"))
    }

    #[test]
    fn default_config_matches_spec_and_default_toml_parses_identically() {
        let defaults = AppConfig::default();

        assert_eq!(defaults.theme.preset, "omarchy");
        assert_eq!(defaults.theme.opacity, 0.92);
        assert_eq!(
            defaults.typography.font_family,
            "'iA Writer Mono S', 'JetBrainsMono Nerd Font', 'JetBrains Mono', ui-monospace, monospace"
        );
        assert_eq!(
            defaults.typography.mono_font_family,
            "'iA Writer Mono S', 'JetBrainsMono Nerd Font', 'JetBrains Mono', ui-monospace, monospace"
        );
        assert_eq!(defaults.typography.base_size_px, 17);
        assert_eq!(defaults.typography.line_height, 1.85);
        assert_eq!(defaults.typography.column_width_px, 640);
        assert_eq!(defaults.typography.page_margin_px, 96);
        assert_eq!(defaults.typography.heading_scales.h1, 1.75);
        assert_eq!(defaults.typography.heading_scales.h2, 1.45);
        assert_eq!(defaults.typography.heading_scales.h3, 1.25);
        assert_eq!(defaults.typography.heading_scales.h4, 1.12);
        assert_eq!(defaults.typography.heading_scales.h5, 1.04);
        assert_eq!(defaults.typography.heading_scales.h6, 0.96);
        assert!(defaults.toc.dim_while_typing);
        assert_eq!(defaults.toc.width_px, 220);
        assert!(!defaults.editor.auto_save);
        assert_eq!(defaults.editor.recovery_debounce_ms, 1000);
        assert!(defaults.editor.spellcheck);
        assert_eq!(defaults.keybindings.heading_1, "Mod+1");
        assert_eq!(defaults.keybindings.heading_2, "Mod+2");
        assert_eq!(defaults.keybindings.heading_3, "Mod+3");
        assert_eq!(defaults.keybindings.heading_4, "Mod+4");
        assert_eq!(defaults.keybindings.heading_5, "Mod+5");
        assert_eq!(defaults.keybindings.heading_6, "Mod+6");
        assert_eq!(defaults.keybindings.paragraph, "Mod+0");
        assert_eq!(defaults.keybindings.heading_size_up, "Mod+]");
        assert_eq!(defaults.keybindings.heading_size_down, "Mod+[");
        assert_eq!(defaults.keybindings.toggle_toc, "Mod+\\");
        assert_eq!(defaults.keybindings.file_new, "Mod+N");
        assert_eq!(defaults.keybindings.file_open, "Mod+O");
        assert_eq!(defaults.keybindings.file_save, "Mod+S");
        assert_eq!(defaults.keybindings.file_save_as, "Mod+Shift+S");
        assert_eq!(defaults.keybindings.quick_open, "Mod+P");

        let parsed: AppConfig =
            toml::from_str(DEFAULT_CONFIG_TOML).expect("DEFAULT_CONFIG_TOML should parse cleanly");
        assert_eq!(parsed, defaults);
    }

    #[test]
    fn creates_default_config_file_when_missing() {
        let dir = TempDir::new().expect("tempdir");
        let paths = test_paths(&dir);

        let result = ensure_and_load_config(&paths, &AppConfig::default());

        assert_eq!(result.error, None);
        assert_eq!(result.config, AppConfig::default());
        assert!(paths.config_file().exists());
        let written = fs::read_to_string(paths.config_file()).expect("read written config");
        assert_eq!(written, DEFAULT_CONFIG_TOML);
    }

    #[test]
    fn merges_partial_config_with_defaults() {
        let dir = TempDir::new().expect("tempdir");
        let paths = test_paths(&dir);
        fs::create_dir_all(&paths.config_dir).expect("mkdir");
        fs::write(
            paths.config_file(),
            r#"
[theme]
preset = "sepia"

[typography]
base_size_px = 20

[typography.heading_scales]
h1 = 2.4

[keybindings]
toggle_toc = "Mod+B"
"#,
        )
        .expect("write partial config");

        let result = ensure_and_load_config(&paths, &AppConfig::default());

        assert_eq!(result.error, None);
        assert_eq!(result.config.theme.preset, "sepia");
        assert_eq!(result.config.typography.base_size_px, 20);
        assert_eq!(
            result.config.typography.font_family,
            AppConfig::default().typography.font_family
        );
        assert_eq!(result.config.typography.heading_scales.h1, 2.4);
        assert_eq!(result.config.typography.heading_scales.h2, 1.45);
        assert_eq!(result.config.toc, TocConfig::default());
        assert_eq!(result.config.editor, EditorConfig::default());
        assert_eq!(result.config.keybindings.toggle_toc, "Mod+B");
        assert_eq!(result.config.keybindings.file_save, "Mod+S");
    }

    #[test]
    fn retains_previous_valid_config_and_reports_error_on_invalid_toml_syntax() {
        let dir = TempDir::new().expect("tempdir");
        let paths = test_paths(&dir);
        fs::create_dir_all(&paths.config_dir).expect("mkdir");
        fs::write(paths.config_file(), "[theme\npreset = ").expect("write broken toml");

        let mut previous = AppConfig::default();
        previous.theme.preset = "dark".to_string();

        let result = ensure_and_load_config(&paths, &previous);

        assert_eq!(result.config, previous);
        assert!(result.error.is_some());
    }

    #[test]
    fn retains_previous_valid_config_and_reports_error_on_type_mismatch() {
        let dir = TempDir::new().expect("tempdir");
        let paths = test_paths(&dir);
        fs::create_dir_all(&paths.config_dir).expect("mkdir");
        fs::write(
            paths.config_file(),
            "[typography]\nbase_size_px = \"not-a-number\"\n",
        )
        .expect("write invalid type");

        let mut previous = AppConfig::default();
        previous.typography.base_size_px = 19;

        let result = ensure_and_load_config(&paths, &previous);

        assert_eq!(result.config, previous);
        assert!(result.error.is_some());
    }

    #[test]
    fn loads_empty_string_when_user_css_is_missing() {
        let dir = TempDir::new().expect("tempdir");
        let paths = test_paths(&dir);

        let css = load_user_css_from(&paths).expect("missing theme.css should return empty string");

        assert_eq!(css, "");
    }

    #[test]
    fn loads_existing_user_css_contents() {
        let dir = TempDir::new().expect("tempdir");
        let paths = test_paths(&dir);
        fs::create_dir_all(&paths.config_dir).expect("mkdir");
        let expected = ":root { --cadence-accent: #ff5500; }\n";
        fs::write(paths.theme_css_file(), expected).expect("write theme.css");

        let css = load_user_css_from(&paths).expect("should read theme.css");

        assert_eq!(css, expected);
    }

    #[test]
    fn classifies_watch_events_for_config_and_theme_css() {
        let config_modify = Event {
            kind: EventKind::Modify(ModifyKind::Data(DataChange::Content)),
            paths: vec![PathBuf::from("/tmp/cadence/config.toml")],
            attrs: Default::default(),
        };
        assert_eq!(
            classify_watch_event(&config_modify),
            ConfigWatchChanges {
                config_changed: true,
                css_changed: false,
            }
        );

        let css_create = Event {
            kind: EventKind::Create(CreateKind::File),
            paths: vec![PathBuf::from("/tmp/cadence/theme.css")],
            attrs: Default::default(),
        };
        assert_eq!(
            classify_watch_event(&css_create),
            ConfigWatchChanges {
                config_changed: false,
                css_changed: true,
            }
        );

        let atomic_rename = Event {
            kind: EventKind::Modify(ModifyKind::Name(RenameMode::Both)),
            paths: vec![
                PathBuf::from("/tmp/cadence/.cadence-tmp-1-0"),
                PathBuf::from("/tmp/cadence/config.toml"),
            ],
            attrs: Default::default(),
        };
        assert_eq!(
            classify_watch_event(&atomic_rename),
            ConfigWatchChanges {
                config_changed: true,
                css_changed: false,
            }
        );

        let access_event = Event {
            kind: EventKind::Access(AccessKind::Read),
            paths: vec![PathBuf::from("/tmp/cadence/config.toml")],
            attrs: Default::default(),
        };
        assert_eq!(
            classify_watch_event(&access_event),
            ConfigWatchChanges {
                config_changed: false,
                css_changed: false,
            }
        );

        let unrelated = Event {
            kind: EventKind::Modify(ModifyKind::Data(DataChange::Content)),
            paths: vec![PathBuf::from("/tmp/cadence/other.txt")],
            attrs: Default::default(),
        };
        assert_eq!(
            classify_watch_event(&unrelated),
            ConfigWatchChanges {
                config_changed: false,
                css_changed: false,
            }
        );
    }
}
