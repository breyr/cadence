use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use notify::{Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use tauri::Emitter;

pub const OMARCHY_THEME_CHANGED_EVENT: &str = "omarchy-theme-changed";

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(default)]
pub struct OmarchyTheme {
    pub mode: Option<String>,
    pub background: Option<String>,
    pub dark_background: Option<String>,
    pub lighter_background: Option<String>,
    pub foreground: Option<String>,
    pub bright_foreground: Option<String>,
    pub dark_foreground: Option<String>,
    pub muted: Option<String>,
    pub accent: Option<String>,
    pub selection: Option<String>,
}

pub struct OmarchyThemeWatcher {
    _watcher: Mutex<RecommendedWatcher>,
}

pub fn resolve_omarchy_state_dir() -> Option<PathBuf> {
    if let Ok(xdg_state) = std::env::var("XDG_STATE_HOME") {
        let trimmed = xdg_state.trim();
        if !trimmed.is_empty() {
            return Some(PathBuf::from(trimmed).join("omarchy"));
        }
    }
    dirs::home_dir().map(|home| home.join(".local").join("state").join("omarchy"))
}

pub fn omarchy_colors_path(omarchy_state_dir: &Path) -> PathBuf {
    omarchy_state_dir
        .join("current")
        .join("theme")
        .join("colors.toml")
}

pub fn load_omarchy_theme_from(colors_path: &Path) -> Option<OmarchyTheme> {
    let raw = fs::read_to_string(colors_path).ok()?;
    toml::from_str::<OmarchyTheme>(&raw).ok()
}

pub fn should_reload_omarchy_theme(event: &Event) -> bool {
    if matches!(event.kind, EventKind::Access(_)) {
        return false;
    }
    event.paths.iter().any(|path| {
        matches!(
            path.file_name().and_then(|name| name.to_str()),
            Some("theme" | "colors.toml" | "current")
        )
    })
}

pub fn start_omarchy_theme_watcher(
    app_handle: tauri::AppHandle,
    omarchy_state_dir: PathBuf,
) -> Result<OmarchyThemeWatcher, String> {
    let colors_path = omarchy_colors_path(&omarchy_state_dir);
    let current_dir = omarchy_state_dir.join("current");
    let theme_dir = current_dir.join("theme");

    let mut watcher = notify::recommended_watcher(move |event_res: notify::Result<Event>| {
        if let Ok(event) = event_res {
            if should_reload_omarchy_theme(&event) {
                let theme = load_omarchy_theme_from(&colors_path);
                let _ = app_handle.emit(OMARCHY_THEME_CHANGED_EVENT, theme);
            }
        }
    })
    .map_err(|err| format!("failed to initialize omarchy theme watcher: {err}"))?;

    if current_dir.exists() {
        let _ = watcher.watch(&current_dir, RecursiveMode::NonRecursive);
    } else if omarchy_state_dir.exists() {
        let _ = watcher.watch(&omarchy_state_dir, RecursiveMode::NonRecursive);
    }
    if theme_dir.exists() {
        let _ = watcher.watch(&theme_dir, RecursiveMode::NonRecursive);
    }

    Ok(OmarchyThemeWatcher {
        _watcher: Mutex::new(watcher),
    })
}

#[tauri::command]
pub fn load_omarchy_theme() -> Option<OmarchyTheme> {
    let state_dir = resolve_omarchy_state_dir()?;
    load_omarchy_theme_from(&omarchy_colors_path(&state_dir))
}

#[cfg(test)]
mod tests {
    use super::*;
    use notify::event::{AccessKind, CreateKind, DataChange, ModifyKind};
    use tempfile::TempDir;

    #[test]
    fn parses_omarchy_colors_toml() {
        let dir = TempDir::new().expect("tempdir");
        let colors = omarchy_colors_path(dir.path());
        fs::create_dir_all(colors.parent().expect("parent")).expect("mkdir");
        fs::write(
            &colors,
            r##"
mode = "dark"
accent = "#7aa2f7"
selection = "#292e42"
muted = "#414868"
background = "#1a1b26"
dark_background = "#13141c"
lighter_background = "#24283b"
foreground = "#a9b1d6"
dark_foreground = "#565f89"
bright_foreground = "#c0caf5"
"##,
        )
        .expect("write colors");

        let parsed = load_omarchy_theme_from(&colors).expect("parsed theme");
        assert_eq!(parsed.mode.as_deref(), Some("dark"));
        assert_eq!(parsed.background.as_deref(), Some("#1a1b26"));
        assert_eq!(parsed.bright_foreground.as_deref(), Some("#c0caf5"));
        assert_eq!(parsed.dark_foreground.as_deref(), Some("#565f89"));
        assert_eq!(parsed.accent.as_deref(), Some("#7aa2f7"));
        assert_eq!(parsed.selection.as_deref(), Some("#292e42"));
    }

    #[test]
    fn returns_none_when_colors_toml_is_missing_or_invalid() {
        let dir = TempDir::new().expect("tempdir");
        let missing = omarchy_colors_path(dir.path());
        assert_eq!(load_omarchy_theme_from(&missing), None);

        fs::create_dir_all(missing.parent().expect("parent")).expect("mkdir");
        fs::write(&missing, "background = [unterminated").expect("write invalid");
        assert_eq!(load_omarchy_theme_from(&missing), None);
    }

    #[test]
    fn detects_watch_events_for_theme_symlink_and_colors_toml() {
        let colors_modify = Event {
            kind: EventKind::Modify(ModifyKind::Data(DataChange::Content)),
            paths: vec![PathBuf::from("/state/omarchy/current/theme/colors.toml")],
            attrs: Default::default(),
        };
        assert!(should_reload_omarchy_theme(&colors_modify));

        let symlink_swap = Event {
            kind: EventKind::Create(CreateKind::Any),
            paths: vec![PathBuf::from("/state/omarchy/current/theme")],
            attrs: Default::default(),
        };
        assert!(should_reload_omarchy_theme(&symlink_swap));

        let access_only = Event {
            kind: EventKind::Access(AccessKind::Read),
            paths: vec![PathBuf::from("/state/omarchy/current/theme/colors.toml")],
            attrs: Default::default(),
        };
        assert!(!should_reload_omarchy_theme(&access_only));
    }
}
