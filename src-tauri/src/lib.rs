pub mod files;
pub mod paths;
pub mod recovery;

pub fn app_name() -> &'static str {
    "cadence"
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            files::get_initial_file,
            files::read_file,
            files::write_file,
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
