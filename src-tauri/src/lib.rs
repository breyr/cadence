pub mod config;
pub mod files;
pub mod paths;
pub mod recovery;

use tauri::Manager;

pub fn app_name() -> &'static str {
    "cadence"
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(config::ConfigState::new())
        .setup(|app| {
            let paths = paths::AppPaths::resolve().map_err(std::io::Error::other)?;
            let last_valid = app.state::<config::ConfigState>().shared();
            let watcher = config::start_config_watcher(app.handle().clone(), paths, last_valid)
                .map_err(std::io::Error::other)?;
            app.manage(watcher);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            files::get_initial_file,
            files::read_file,
            files::write_file,
            config::load_config,
            config::load_user_css,
            recovery::save_recovery,
            recovery::load_recovery,
            recovery::clear_recovery,
            recovery::load_ui_state,
            recovery::save_ui_state,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Cadence");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reports_application_name() {
        assert_eq!(app_name(), "cadence");
    }
}
