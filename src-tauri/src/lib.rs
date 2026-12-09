pub mod config;
pub mod files;
#[cfg(target_os = "macos")]
mod menu;
pub mod omarchy;
pub mod paths;
pub mod recovery;

#[cfg(target_os = "macos")]
use tauri::Emitter;
use tauri::Manager;

pub fn app_name() -> &'static str {
    "cadence"
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(target_os = "macos")]
    let builder = builder
        .menu(menu::build)
        .on_menu_event(menu::handle_event);

    builder
        .plugin(tauri_plugin_dialog::init())
        .manage(config::ConfigState::new())
        .manage(files::PendingOpen::default())
        .setup(|app| {
            let paths = paths::AppPaths::resolve().map_err(std::io::Error::other)?;
            let last_valid = app.state::<config::ConfigState>().shared();
            let watcher = config::start_config_watcher(app.handle().clone(), paths, last_valid)
                .map_err(std::io::Error::other)?;
            app.manage(watcher);
            show_window_if_page_never_does(app.handle().clone());
            if let Some(omarchy_dir) = omarchy::resolve_omarchy_state_dir() {
                if let Ok(omarchy_watcher) =
                    omarchy::start_omarchy_theme_watcher(app.handle().clone(), omarchy_dir)
                {
                    app.manage(omarchy_watcher);
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            files::get_initial_file,
            files::take_pending_open,
            files::read_file,
            files::write_file,
            config::load_config,
            config::load_user_css,
            omarchy::load_omarchy_theme,
            recovery::save_recovery,
            recovery::load_recovery,
            recovery::clear_recovery,
            recovery::load_ui_state,
            recovery::save_ui_state,
        ])
        .build(tauri::generate_context!())
        .expect("error while building Cadence")
        .run(|_app, _event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Opened { urls } = _event {
                open_requested_file(_app, &urls);
            }
        });
}

/// The page shows the window once it has drawn; a broken page must not leave the app invisible.
fn show_window_if_page_never_does(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(3));
        let Some(window) = app.get_webview_window("main") else {
            return;
        };
        if let Err(err) = window.show() {
            eprintln!("failed to show the main window: {err}");
        }
    });
}

#[cfg(target_os = "macos")]
fn open_requested_file(app: &tauri::AppHandle, urls: &[tauri::Url]) {
    let Some(path) = files::opened_path(urls) else {
        return;
    };
    app.state::<files::PendingOpen>().set(path);
    if let Err(err) = app.emit("open-file-requested", ()) {
        eprintln!("failed to announce an opened file: {err}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reports_application_name() {
        assert_eq!(app_name(), "cadence");
    }
}
