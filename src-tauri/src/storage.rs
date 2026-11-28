use serde_json::Value;
use std::{
    fs::{self, File},
    io::Write,
    path::PathBuf,
    sync::Mutex,
};
use tauri::{AppHandle, Manager, State};

#[derive(Default)]
pub struct StorageLock(Mutex<()>);

fn state_path(app: &AppHandle) -> Result<PathBuf, String> {
    let directory = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("Não foi possível localizar os dados locais: {error}"))?;
    fs::create_dir_all(&directory)
        .map_err(|error| format!("Não foi possível criar a pasta de dados: {error}"))?;
    Ok(directory.join("workspace-v1.json"))
}

fn validate(state: &Value) -> Result<(), String> {
    if state.get("version").and_then(Value::as_u64) != Some(1) {
        return Err("Versão de dados locais não suportada".into());
    }
    for key in [
        "workspaces",
        "collections",
        "folders",
        "requests",
        "environments",
        "mockServers",
        "history",
        "openTabs",
        "expandedCollectionIds",
        "expandedFolderIds",
    ] {
        if !state.get(key).is_some_and(Value::is_array) {
            return Err(format!("Dados locais inválidos: {key}"));
        }
    }
    if !state.get("preferences").is_some_and(Value::is_object)
        || !state.get("onboarded").is_some_and(Value::is_boolean)
    {
        return Err("Preferências locais inválidas".into());
    }
    Ok(())
}

fn read_state(path: &PathBuf) -> Result<Value, String> {
    let bytes =
        fs::read(path).map_err(|error| format!("Não foi possível ler os dados locais: {error}"))?;
    let state: Value = serde_json::from_slice(&bytes)
        .map_err(|error| format!("Arquivo de dados locais inválido: {error}"))?;
    validate(&state)?;
    Ok(state)
}

#[tauri::command]
pub fn load_app_state(
    app: AppHandle,
    lock: State<'_, StorageLock>,
) -> Result<Option<Value>, String> {
    let _guard = lock
        .0
        .lock()
        .map_err(|_| "Armazenamento local indisponível".to_string())?;
    let path = state_path(&app)?;
    let backup = path.with_extension("json.bak");
    if !path.exists() && !backup.exists() {
        return Ok(None);
    }
    match read_state(&path) {
        Ok(state) => Ok(Some(state)),
        Err(error) => {
            // Restore before the next save so the valid backup is never replaced with a corrupt file.
            let state = read_state(&backup).map_err(|_| error)?;
            fs::copy(&backup, &path)
                .map_err(|error| format!("Não foi possível recuperar o backup: {error}"))?;
            Ok(Some(state))
        }
    }
}

#[tauri::command]
pub fn save_app_state(
    app: AppHandle,
    lock: State<'_, StorageLock>,
    state: Value,
) -> Result<(), String> {
    validate(&state)?;
    let _guard = lock
        .0
        .lock()
        .map_err(|_| "Armazenamento local indisponível".to_string())?;
    write_state(state_path(&app)?, &state, true)
}

#[tauri::command]
pub fn reset_app_state(
    app: AppHandle,
    lock: State<'_, StorageLock>,
    state: Value,
) -> Result<(), String> {
    validate(&state)?;
    let _guard = lock
        .0
        .lock()
        .map_err(|_| "Armazenamento local indisponível".to_string())?;
    write_state(state_path(&app)?, &state, false)
}

fn write_state(path: PathBuf, state: &Value, preserve_backup: bool) -> Result<(), String> {
    let temporary = path.with_extension("json.tmp");
    let bytes = serde_json::to_vec(&state).map_err(|error| error.to_string())?;
    let mut file = File::create(&temporary)
        .map_err(|error| format!("Não foi possível salvar os dados: {error}"))?;
    file.write_all(&bytes)
        .and_then(|_| file.sync_all())
        .map_err(|error| format!("Não foi possível gravar os dados: {error}"))?;
    drop(file);
    if preserve_backup && path.exists() {
        fs::copy(&path, path.with_extension("json.bak"))
            .map_err(|error| format!("Não foi possível criar o backup: {error}"))?;
    }
    fs::rename(&temporary, &path)
        .map_err(|error| format!("Não foi possível concluir o salvamento: {error}"))?;
    if !preserve_backup {
        let backup = path.with_extension("json.bak");
        if backup.exists() {
            fs::remove_file(&backup)
                .map_err(|error| format!("Não foi possível remover o backup antigo: {error}"))?;
        }
    }
    Ok(())
}
