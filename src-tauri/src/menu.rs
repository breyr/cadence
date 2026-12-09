use tauri::menu::{Menu, MenuEvent, MenuItem};
use tauri::{AppHandle, Manager};

const QUIT_ID: &str = "cadence-quit";

/// Tauri's default menu with a Quit item that goes through the window's close request.
/// The predefined Quit sends `terminate:`, which exits without asking about unsaved work.
pub fn build(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let menu = Menu::default(app)?;
    if let Some(app_menu) = menu.items()?.first().and_then(|item| item.as_submenu()) {
        let item_count = app_menu.items()?.len();
        app_menu.remove_at(item_count - 1)?;
        app_menu.append(&MenuItem::with_id(
            app,
            QUIT_ID,
            "Quit Cadence",
            true,
            Some("CmdOrCtrl+Q"),
        )?)?;
    }
    Ok(menu)
}

pub fn handle_event(app: &AppHandle, event: MenuEvent) {
    if event.id() != QUIT_ID {
        return;
    }
    let Some(window) = app.get_webview_window("main") else {
        app.exit(0);
        return;
    };
    // A minimized window would hide the unsaved-changes prompt.
    if let Err(err) = window.unminimize().and_then(|()| window.close()) {
        eprintln!("failed to close the main window on quit: {err}");
    }
}
