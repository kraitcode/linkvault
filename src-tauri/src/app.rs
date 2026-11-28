use crate::store::{Backup, CollectionInput, LinkInput, Settings, Snapshot, Store, TagInput};
use std::sync::Mutex;
use tauri::{Manager, State};

struct AppState {
    store: Mutex<Store>,
    db_path: std::path::PathBuf,
}

type CommandResult = Result<Snapshot, String>;

fn locked(state: &AppState) -> std::sync::MutexGuard<'_, Store> {
    match state.store.lock() {
        Ok(guard) => guard,
        // Паника в команде не должна навсегда блокировать хранилище.
        Err(poisoned) => poisoned.into_inner(),
    }
}

fn snapshot(state: &AppState) -> CommandResult {
    locked(state).snapshot().map_err(|error| error.to_string())
}

#[tauri::command]
fn get_snapshot(state: State<AppState>) -> CommandResult {
    snapshot(&state)
}

#[tauri::command]
fn create_link(state: State<AppState>, input: LinkInput) -> CommandResult {
    locked(&state).create_link(&input, "#64748b")?;
    snapshot(&state)
}

#[tauri::command]
fn update_link(state: State<AppState>, id: String, input: LinkInput) -> CommandResult {
    locked(&state).update_link(&id, &input, "#64748b")?;
    snapshot(&state)
}

#[tauri::command]
fn delete_link(state: State<AppState>, id: String) -> CommandResult {
    locked(&state).delete_link(&id).map_err(|error| error.to_string())?;
    snapshot(&state)
}

#[tauri::command]
fn toggle_favorite(state: State<AppState>, id: String) -> CommandResult {
    locked(&state).toggle_favorite(&id).map_err(|error| error.to_string())?;
    snapshot(&state)
}

#[tauri::command]
fn move_links(state: State<AppState>, ids: Vec<String>, collection_id: Option<String>) -> CommandResult {
    locked(&state)
        .move_links(&ids, collection_id.as_deref())
        .map_err(|error| error.to_string())?;
    snapshot(&state)
}

#[tauri::command]
fn save_collection(state: State<AppState>, input: CollectionInput) -> CommandResult {
    locked(&state).save_collection(&input).map_err(|error| error.to_string())?;
    snapshot(&state)
}

#[tauri::command]
fn delete_collection(state: State<AppState>, id: String) -> CommandResult {
    locked(&state)
        .delete_collection(&id)
        .map_err(|error| error.to_string())?;
    snapshot(&state)
}

#[tauri::command]
fn save_tag(state: State<AppState>, input: TagInput) -> CommandResult {
    locked(&state).save_tag(&input)?;
    snapshot(&state)
}

#[tauri::command]
fn delete_tag(state: State<AppState>, name: String) -> CommandResult {
    locked(&state).delete_tag(&name).map_err(|error| error.to_string())?;
    snapshot(&state)
}

#[tauri::command]
fn save_settings(state: State<AppState>, settings: Settings) -> CommandResult {
    locked(&state).save_settings(&settings).map_err(|error| error.to_string())?;
    snapshot(&state)
}

#[tauri::command]
fn import_backup(state: State<AppState>, backup: Backup) -> CommandResult {
    if backup.format != "linkvault-backup" {
        return Err("Неизвестный формат резервной копии".into());
    }
    locked(&state).replace(backup.data)?;
    snapshot(&state)
}

#[tauri::command]
fn reset_data(state: State<AppState>) -> CommandResult {
    locked(&state).clear_all().map_err(|error| error.to_string())?;
    snapshot(&state)
}

#[tauri::command]
fn data_path(state: State<AppState>) -> String {
    state.db_path.display().to_string()
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let dir = app
                .path()
                .app_data_dir()
                .map_err(|error| format!("Не удалось определить каталог данных: {error}"))?;
            std::fs::create_dir_all(&dir)?;
            let db_path = dir.join("linkvault.db");
            let store = Store::open(&db_path).map_err(|error| format!("Не удалось открыть базу: {error}"))?;
            app.manage(AppState {
                store: Mutex::new(store),
                db_path,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_snapshot,
            create_link,
            update_link,
            delete_link,
            toggle_favorite,
            move_links,
            save_collection,
            delete_collection,
            save_tag,
            delete_tag,
            save_settings,
            import_backup,
            reset_data,
            data_path
        ])
        .run(tauri::generate_context!())
        .expect("LinkVault не смог запуститься");
}
