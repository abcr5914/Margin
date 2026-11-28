use notify::{EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use std::{
    collections::HashMap,
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::{AppHandle, Emitter, Manager, State};
use walkdir::WalkDir;

#[derive(Serialize)]
struct FileEntry {
    path: String,
    name: String,
    rel: String,
}

/// Active file watchers, keyed by the path the page asked for.
#[derive(Default)]
struct Watchers(Mutex<HashMap<String, RecommendedWatcher>>);

/// Paths passed on the command line at startup.
struct Launch(Vec<String>);

const MARKDOWN_EXT: [&str; 4] = ["md", "markdown", "mdown", "mdx"];
const SKIP_DIRS: [&str; 4] = ["node_modules", "target", ".git", "dist"];

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

/// Turns command-line arguments into absolute paths that exist.
fn to_paths(args: &[String], cwd: Option<&Path>) -> Vec<String> {
    args.iter()
        .filter(|a| !a.starts_with('-'))
        .filter_map(|a| {
            let p = PathBuf::from(a);
            let abs = if p.is_absolute() {
                p
            } else {
                cwd.map(|c| c.join(&p)).or_else(|| std::env::current_dir().ok().map(|c| c.join(&p)))?
            };
            dunce::canonicalize(abs).ok()
        })
        .map(|p| p.to_string_lossy().into_owned())
        .collect()
}

/// Widens the asset scope to a folder (or a file's folder) so its images can load.
fn allow_folder(app: &AppHandle, path: &Path) {
    let dir = if path.is_dir() { path } else { path.parent().unwrap_or(path) };
    let _ = app.asset_protocol_scope().allow_directory(dir, true);
}

#[tauri::command]
fn read_text(app: AppHandle, path: String) -> Result<String, String> {
    let bytes = fs::read(&path).map_err(err)?;
    // Documents reach the page from the dialog, the command line, a second launch,
    // a restored session or a link; whichever it was, its images should load.
    allow_folder(&app, Path::new(&path));
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

#[tauri::command]
fn read_text_opt(path: String) -> Result<Option<String>, String> {
    match fs::read(&path) {
        Ok(bytes) => Ok(Some(String::from_utf8_lossy(&bytes).into_owned())),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(err(e)),
    }
}

#[tauri::command]
fn write_text(path: String, text: String) -> Result<(), String> {
    fs::write(&path, text).map_err(err)
}

#[tauri::command]
fn delete_file(path: String) -> Result<(), String> {
    match fs::remove_file(&path) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(err(e)),
    }
}

#[tauri::command]
fn is_dir(path: String) -> bool {
    Path::new(&path).is_dir()
}

#[tauri::command]
fn list_markdown(dir: String) -> Result<Vec<FileEntry>, String> {
    let root = PathBuf::from(&dir);
    let mut out: Vec<FileEntry> = WalkDir::new(&root)
        .max_depth(8)
        .into_iter()
        .filter_entry(|e| {
            let name = e.file_name().to_string_lossy();
            e.depth() == 0 || !(name.starts_with('.') || SKIP_DIRS.contains(&name.as_ref()))
        })
        .filter_map(Result::ok)
        .filter(|e| e.file_type().is_file())
        .filter(|e| {
            e.path()
                .extension()
                .and_then(|x| x.to_str())
                .map(|x| MARKDOWN_EXT.contains(&x.to_ascii_lowercase().as_str()))
                .unwrap_or(false)
        })
        .take(5000)
        .map(|e| {
            let rel = e
                .path()
                .strip_prefix(&root)
                .unwrap_or(e.path())
                .to_string_lossy()
                .replace('\\', "/");
            FileEntry {
                path: e.path().to_string_lossy().into_owned(),
                name: e.file_name().to_string_lossy().into_owned(),
                rel,
            }
        })
        .collect();
    out.sort_by(|a, b| a.rel.to_lowercase().cmp(&b.rel.to_lowercase()));
    Ok(out)
}

/// Lets the page load images that sit next to the document (and nowhere else).
#[tauri::command]
fn allow_dir(app: AppHandle, path: String) {
    allow_folder(&app, Path::new(&path));
}

#[tauri::command]
fn watch_file(app: AppHandle, state: State<Watchers>, path: String) -> Result<(), String> {
    let target = PathBuf::from(&path);
    let parent = target.parent().ok_or("file has no folder")?.to_path_buf();
    let key = path.clone();
    let handle = app.clone();
    // Watch the folder, not the file: editors that save by replacing the file would
    // otherwise silently end the watch.
    let mut watcher = notify::recommended_watcher(move |res: notify::Result<notify::Event>| {
        if let Ok(ev) = res {
            let relevant = matches!(ev.kind, EventKind::Modify(_) | EventKind::Create(_) | EventKind::Remove(_));
            if relevant && ev.paths.iter().any(|p| p == &target) {
                let _ = handle.emit("file-changed", key.clone());
            }
        }
    })
    .map_err(err)?;
    watcher.watch(&parent, RecursiveMode::NonRecursive).map_err(err)?;
    state.0.lock().map_err(err)?.insert(path, watcher);
    Ok(())
}

#[tauri::command]
fn unwatch_file(state: State<Watchers>, path: String) {
    if let Ok(mut map) = state.0.lock() {
        map.remove(&path);
    }
}

#[tauri::command]
fn launch_paths(state: State<Launch>) -> Vec<String> {
    state.0.clone()
}

pub fn run() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let launch = Launch(to_paths(&args, None));

    let app = tauri::Builder::default()
        // A second launch (for example `margin notes.md` from a terminal) hands its files
        // to the window that is already open.
        .plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
            let paths = to_paths(&argv[1.min(argv.len())..], Some(Path::new(&cwd)));
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
            if !paths.is_empty() {
                let _ = app.emit("open-paths", paths);
            }
        }))
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(Watchers::default())
        .manage(launch)
        .invoke_handler(tauri::generate_handler![
            read_text,
            read_text_opt,
            write_text,
            delete_file,
            is_dir,
            list_markdown,
            allow_dir,
            watch_file,
            unwatch_file,
            launch_paths,
        ])
        .build(tauri::generate_context!())
        .expect("error while building Margin");

    app.run(|_app, _event| {
        // Opening a file from Finder on macOS arrives as an event, not as an argument.
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Opened { urls } = _event {
            let paths: Vec<String> = urls
                .iter()
                .filter_map(|u| u.to_file_path().ok())
                .map(|p| p.to_string_lossy().into_owned())
                .collect();
            if !paths.is_empty() {
                let _ = _app.emit("open-paths", paths);
            }
        }
    });
}
