use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::Path;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Mutex, PoisonError};

static TEMP_COUNTER: AtomicU64 = AtomicU64::new(0);

pub fn read_text_file(path: &Path) -> Result<String, String> {
    fs::read_to_string(path).map_err(|err| format!("failed to read {}: {err}", path.display()))
}

pub fn write_text_file_atomic(path: &Path, content: &str) -> Result<(), String> {
    let parent = match path.parent() {
        Some(dir) if !dir.as_os_str().is_empty() => dir,
        _ => Path::new("."),
    };

    fs::create_dir_all(parent)
        .map_err(|err| format!("failed to create directory {}: {err}", parent.display()))?;

    let seq = TEMP_COUNTER.fetch_add(1, Ordering::Relaxed);
    let tmp_path = parent.join(format!(".cadence-tmp-{}-{seq}", std::process::id()));

    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&tmp_path)
        .map_err(|err| format!("failed to create temp file {}: {err}", tmp_path.display()))?;

    let write_result = file
        .write_all(content.as_bytes())
        .and_then(|()| file.sync_all());
    drop(file);

    if let Err(err) = write_result {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!(
            "failed to write temp file {}: {err}",
            tmp_path.display()
        ));
    }

    if let Err(err) = fs::rename(&tmp_path, path) {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!(
            "failed to replace {}: {err}",
            path.display()
        ));
    }

    Ok(())
}

pub fn extract_initial_file_from_args(args: &[String]) -> Option<String> {
    let mut after_double_dash = false;
    for arg in args.iter().skip(1) {
        if !after_double_dash {
            if arg == "--" {
                after_double_dash = true;
                continue;
            }
            if arg.starts_with('-') {
                continue;
            }
        }
        if !arg.is_empty() {
            return Some(arg.clone());
        }
    }
    None
}

/// A file the OS asked to open that the frontend has not taken yet.
#[derive(Default)]
pub struct PendingOpen(Mutex<Option<String>>);

impl PendingOpen {
    #[cfg(any(target_os = "macos", test))]
    pub fn set(&self, path: String) {
        *self.0.lock().unwrap_or_else(PoisonError::into_inner) = Some(path);
    }

    pub fn take(&self) -> Option<String> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner).take()
    }
}

/// The single-document window shows one file, so the last one requested wins.
#[cfg(any(target_os = "macos", test))]
pub fn opened_path(urls: &[tauri::Url]) -> Option<String> {
    urls.iter()
        .rev()
        .find_map(|url| url.to_file_path().ok())
        .and_then(|path| path.into_os_string().into_string().ok())
}

/// macOS delivers opened files as events; Linux and Windows pass them as arguments.
#[tauri::command]
pub fn get_initial_file(pending: tauri::State<'_, PendingOpen>) -> Option<String> {
    pending.take().or_else(|| {
        let args: Vec<String> = std::env::args().collect();
        extract_initial_file_from_args(&args)
    })
}

#[tauri::command]
pub fn take_pending_open(pending: tauri::State<'_, PendingOpen>) -> Option<String> {
    pending.take()
}

#[tauri::command]
pub fn read_file(path: String) -> Result<String, String> {
    read_text_file(Path::new(&path))
}

#[tauri::command]
pub fn write_file(path: String, content: String) -> Result<(), String> {
    write_text_file_atomic(Path::new(&path), &content)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn url(raw: &str) -> tauri::Url {
        tauri::Url::parse(raw).expect("valid url")
    }

    #[test]
    fn decodes_percent_encoded_file_urls_into_paths() {
        let urls = [url("file:///notes/My%20Draft.md")];

        assert_eq!(opened_path(&urls).as_deref(), Some("/notes/My Draft.md"));
    }

    #[test]
    fn picks_the_last_file_url_and_skips_other_schemes() {
        let urls = [
            url("file:///notes/a.md"),
            url("file:///notes/b.md"),
            url("https://example.com/c.md"),
        ];

        assert_eq!(opened_path(&urls).as_deref(), Some("/notes/b.md"));
    }

    #[test]
    fn hands_out_a_pending_open_only_once() {
        let pending = PendingOpen::default();
        pending.set("/notes/a.md".to_string());

        assert_eq!(pending.take().as_deref(), Some("/notes/a.md"));
        assert_eq!(pending.take(), None);
    }
    use std::fs;
    use tempfile::TempDir;

    #[test]
    fn writes_and_reads_utf8_text_atomically() {
        let dir = TempDir::new().expect("tempdir");
        let file_path = dir.path().join("notes.md");
        let content = "# Cadence\n\nHello — world.\n";

        write_text_file_atomic(&file_path, content).expect("write should succeed");
        let read_back = read_text_file(&file_path).expect("read should succeed");

        assert_eq!(read_back, content);

        let entries: Vec<_> = fs::read_dir(dir.path())
            .expect("read_dir")
            .map(|e| e.expect("entry").file_name())
            .collect();
        assert_eq!(entries.len(), 1);
    }

    #[test]
    fn creates_missing_parent_directories_on_atomic_write() {
        let dir = TempDir::new().expect("tempdir");
        let nested = dir.path().join("a").join("b").join("draft.md");

        write_text_file_atomic(&nested, "nested content").expect("nested write should succeed");

        assert_eq!(read_text_file(&nested).expect("read"), "nested content");
    }

    #[test]
    fn overwrites_existing_file_content_atomically() {
        let dir = TempDir::new().expect("tempdir");
        let file_path = dir.path().join("doc.md");

        write_text_file_atomic(&file_path, "first version").expect("first write");
        write_text_file_atomic(&file_path, "second").expect("second write");

        assert_eq!(read_text_file(&file_path).expect("read"), "second");
    }

    #[test]
    fn returns_error_when_reading_missing_file() {
        let dir = TempDir::new().expect("tempdir");
        let missing = dir.path().join("does-not-exist.md");

        let result = read_text_file(&missing);

        assert!(result.is_err());
    }

    #[test]
    fn extracts_first_positional_argument_skipping_binary_and_flags() {
        let args: Vec<String> = vec![
            "cadence".into(),
            "--verbose".into(),
            "-x".into(),
            "notes.md".into(),
            "second.md".into(),
        ];

        assert_eq!(
            extract_initial_file_from_args(&args),
            Some("notes.md".to_string())
        );
    }

    #[test]
    fn returns_none_when_no_positional_argument_is_present() {
        let only_bin: Vec<String> = vec!["cadence".into()];
        let only_flags: Vec<String> = vec!["cadence".into(), "--version".into()];

        assert_eq!(extract_initial_file_from_args(&only_bin), None);
        assert_eq!(extract_initial_file_from_args(&only_flags), None);
    }

    #[test]
    fn accepts_dash_prefixed_filename_after_double_dash() {
        let args: Vec<String> = vec!["cadence".into(), "--".into(), "-notes.md".into()];

        assert_eq!(
            extract_initial_file_from_args(&args),
            Some("-notes.md".to_string())
        );
    }
}
