pub fn app_name() -> &'static str {
    "cadence"
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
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
