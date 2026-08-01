mod mock_server;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            mock_server::start_mock_server,
            mock_server::stop_mock_server,
            mock_server::sync_mock_routes
        ])
        .run(tauri::generate_context!())
        .expect("error while running Apexios");
}
