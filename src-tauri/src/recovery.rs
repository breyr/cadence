use std::collections::HashSet;
use std::fs;
use std::io;
use std::time::{SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};

use crate::files::write_text_file_atomic;
use crate::paths::AppPaths;

pub const MAX_RECENT_FILES: usize = 20;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct RecoverySnapshot {
    pub file_path: Option<String>,
    pub content: String,
    pub updated_at: u64,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default)]
pub struct UiState {
    pub toc_open: bool,
    pub recent_files: Vec<String>,
    pub font_family: Option<String>,
}

pub fn save_recovery_to(
    paths: &AppPaths,
    file_path: Option<String>,
    content: String,
    updated_at: u64,
) -> Result<(), String> {
    let snapshot = RecoverySnapshot {
        file_path,
        content,
        updated_at,
    };
    let json = serde_json::to_string_pretty(&snapshot)
        .map_err(|err| format!("failed to serialize recovery snapshot: {err}"))?;
    write_text_file_atomic(&paths.recovery_file(), &json)
}

pub fn load_recovery_from(paths: &AppPaths) -> Result<Option<RecoverySnapshot>, String> {
    let path = paths.recovery_file();
    match fs::read_to_string(&path) {
        Ok(contents) => serde_json::from_str::<RecoverySnapshot>(&contents)
            .map(Some)
            .map_err(|err| format!("failed to parse recovery snapshot {}: {err}", path.display())),
        Err(err) if err.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(err) => Err(format!(
            "failed to read recovery snapshot {}: {err}",
            path.display()
        )),
    }
}

pub fn clear_recovery_at(paths: &AppPaths) -> Result<(), String> {
    let path = paths.recovery_file();
    match fs::remove_file(&path) {
        Ok(()) => Ok(()),
        Err(err) if err.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(err) => Err(format!(
            "failed to remove recovery snapshot {}: {err}",
            path.display()
        )),
    }
}

pub fn load_ui_state_from(paths: &AppPaths) -> Result<UiState, String> {
    let path = paths.ui_state_file();
    match fs::read_to_string(&path) {
        Ok(contents) => serde_json::from_str::<UiState>(&contents)
            .map_err(|err| format!("failed to parse UI state {}: {err}", path.display())),
        Err(err) if err.kind() == io::ErrorKind::NotFound => Ok(UiState::default()),
        Err(err) => Err(format!(
            "failed to read UI state {}: {err}",
            path.display()
        )),
    }
}

pub fn save_ui_state_to(paths: &AppPaths, state: &UiState) -> Result<(), String> {
    let mut seen = HashSet::new();
    let recent_files: Vec<String> = state
        .recent_files
        .iter()
        .filter(|entry| seen.insert((*entry).clone()))
        .take(MAX_RECENT_FILES)
        .cloned()
        .collect();

    let normalized = UiState {
        toc_open: state.toc_open,
        recent_files,
        font_family: state.font_family.clone(),
    };

    let json = serde_json::to_string_pretty(&normalized)
        .map_err(|err| format!("failed to serialize UI state: {err}"))?;
    write_text_file_atomic(&paths.ui_state_file(), &json)
}

#[tauri::command(rename_all = "snake_case")]
pub fn save_recovery(file_path: Option<String>, content: String) -> Result<(), String> {
    let paths = AppPaths::resolve()?;
    let updated_at = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|err| format!("system clock error: {err}"))?
        .as_secs();
    save_recovery_to(&paths, file_path, content, updated_at)
}

#[tauri::command]
pub fn load_recovery() -> Result<Option<RecoverySnapshot>, String> {
    let paths = AppPaths::resolve()?;
    load_recovery_from(&paths)
}

#[tauri::command]
pub fn clear_recovery() -> Result<(), String> {
    let paths = AppPaths::resolve()?;
    clear_recovery_at(&paths)
}

#[tauri::command]
pub fn load_ui_state() -> Result<UiState, String> {
    let paths = AppPaths::resolve()?;
    load_ui_state_from(&paths)
}

#[tauri::command]
pub fn save_ui_state(state: UiState) -> Result<(), String> {
    let paths = AppPaths::resolve()?;
    save_ui_state_to(&paths, &state)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use tempfile::TempDir;

    fn test_paths(dir: &TempDir) -> AppPaths {
        AppPaths::from_roots(dir.path().join("config"), dir.path().join("data"))
    }

    #[test]
    fn loads_none_when_no_recovery_snapshot_exists() {
        let dir = TempDir::new().expect("tempdir");
        let paths = test_paths(&dir);

        let loaded = load_recovery_from(&paths).expect("load should succeed");

        assert_eq!(loaded, None);
    }

    #[test]
    fn saves_loads_and_clears_recovery_snapshot() {
        let dir = TempDir::new().expect("tempdir");
        let paths = test_paths(&dir);

        save_recovery_to(
            &paths,
            Some("/tmp/draft.md".to_string()),
            "# Unsaved\n".to_string(),
            1_700_000_000,
        )
        .expect("save should succeed");

        let loaded = load_recovery_from(&paths).expect("load should succeed");
        assert_eq!(
            loaded,
            Some(RecoverySnapshot {
                file_path: Some("/tmp/draft.md".to_string()),
                content: "# Unsaved\n".to_string(),
                updated_at: 1_700_000_000,
            })
        );

        clear_recovery_at(&paths).expect("clear should succeed");
        assert_eq!(load_recovery_from(&paths).expect("load after clear"), None);
    }

    #[test]
    fn clear_recovery_is_idempotent_when_missing() {
        let dir = TempDir::new().expect("tempdir");
        let paths = test_paths(&dir);

        clear_recovery_at(&paths).expect("clear missing file should succeed");
        clear_recovery_at(&paths).expect("second clear should succeed");
    }

    #[test]
    fn returns_error_on_corrupt_recovery_snapshot() {
        let dir = TempDir::new().expect("tempdir");
        let paths = test_paths(&dir);
        fs::create_dir_all(paths.recovery_file().parent().expect("parent")).expect("mkdir");
        fs::write(paths.recovery_file(), "{not valid json").expect("write corrupt");

        let result = load_recovery_from(&paths);

        assert!(result.is_err());
    }

    #[test]
    fn loads_default_ui_state_when_file_is_missing() {
        let dir = TempDir::new().expect("tempdir");
        let paths = test_paths(&dir);

        let state = load_ui_state_from(&paths).expect("load default");

        assert_eq!(
            state,
            UiState {
                toc_open: false,
                recent_files: Vec::new(),
                font_family: None,
            }
        );
    }

    #[test]
    fn saves_and_loads_ui_state_deduplicating_and_capping_recent_files() {
        let dir = TempDir::new().expect("tempdir");
        let paths = test_paths(&dir);

        let mut recent: Vec<String> = (0..25).map(|i| format!("/docs/file-{i}.md")).collect();
        recent.insert(2, "/docs/file-0.md".to_string());
        recent.insert(5, "/docs/file-1.md".to_string());

        let state = UiState {
            toc_open: true,
            recent_files: recent,
            font_family: Some("Georgia, serif".to_string()),
        };

        save_ui_state_to(&paths, &state).expect("save ui state");
        let loaded = load_ui_state_from(&paths).expect("load ui state");

        assert!(loaded.toc_open);
        assert_eq!(loaded.font_family.as_deref(), Some("Georgia, serif"));
        assert_eq!(loaded.recent_files.len(), MAX_RECENT_FILES);
        let expected: Vec<String> = (0..20).map(|i| format!("/docs/file-{i}.md")).collect();
        assert_eq!(loaded.recent_files, expected);
    }

    #[test]
    fn returns_error_on_corrupt_ui_state_file() {
        let dir = TempDir::new().expect("tempdir");
        let paths = test_paths(&dir);
        fs::create_dir_all(&paths.data_dir).expect("mkdir");
        fs::write(paths.ui_state_file(), "corrupt json").expect("write corrupt");

        let result = load_ui_state_from(&paths);

        assert!(result.is_err());
    }
}
