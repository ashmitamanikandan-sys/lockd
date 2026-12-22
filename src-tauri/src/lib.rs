mod chatgpt;
mod db;
mod models;
mod windows_restrict;

use chrono::{DateTime, Duration, Local, Utc};
use models::{
    ActiveSession, Chapter, ChatGptStatus, DistractionAttempt, InsightsSummary,
    RestrictedAppRule, RunningAppInfo, StudyBlock, Subject, TemporaryAccessGrant, UserProfile,
};
use rusqlite::Connection;
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Instant;
use tauri::{AppHandle, Emitter, Manager, RunEvent};
use uuid::Uuid;

pub struct AppState {
    pub db: Arc<Mutex<Connection>>,
    pub lockdown_active: Arc<AtomicBool>,
    pub yielding_focus: Arc<AtomicBool>,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartLockdownPayload {
    pub block_id: Option<String>,
    pub is_instant: bool,
    pub subject_name: String,
    pub chapter_title: String,
    pub objective: String,
    pub duration_minutes: i64,
    pub next_block_id: Option<String>,
    pub next_break_label: String,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TemporaryAccessPayload {
    pub process_name: String,
    pub display_name: String,
    pub reason: String,
    pub duration_minutes: i64,
    pub outcome: String, // "approved" | "deferred" | "rejected"
}

fn emit_session_update(app: &AppHandle, session: &ActiveSession) {
    let _ = app.emit("lockd://session-changed", session);
}

fn set_window_lockdown_presentation(app: &AppHandle, fullscreen: bool, always_on_top: bool) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.set_always_on_top(always_on_top);
        let _ = win.set_fullscreen(fullscreen);
        if always_on_top {
            let _ = win.set_focus();
        }
    }
}

#[tauri::command]
fn get_profile(state: tauri::State<AppState>) -> Result<UserProfile, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::get_profile(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn save_profile(
    state: tauri::State<AppState>,
    profile: UserProfile,
) -> Result<UserProfile, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::save_profile(&conn, &profile).map_err(|e| e.to_string())
}

#[tauri::command]
fn list_subjects(state: tauri::State<AppState>) -> Result<Vec<Subject>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_subjects(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn upsert_subject(state: tauri::State<AppState>, subject: Subject) -> Result<Subject, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::upsert_subject(&conn, &subject).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_subject(state: tauri::State<AppState>, subject_id: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::delete_subject(&conn, &subject_id).map_err(|e| e.to_string())
}

#[tauri::command]
fn list_chapters(state: tauri::State<AppState>) -> Result<Vec<Chapter>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_chapters(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn upsert_chapter(state: tauri::State<AppState>, chapter: Chapter) -> Result<Chapter, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::upsert_chapter(&conn, &chapter).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_chapter(state: tauri::State<AppState>, chapter_id: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::delete_chapter(&conn, &chapter_id).map_err(|e| e.to_string())
}

#[tauri::command]
fn list_study_blocks(
    state: tauri::State<AppState>,
    schedule_date: String,
) -> Result<Vec<StudyBlock>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_study_blocks(&conn, &schedule_date).map_err(|e| e.to_string())
}

#[tauri::command]
fn upsert_study_block(
    state: tauri::State<AppState>,
    block: StudyBlock,
) -> Result<StudyBlock, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::upsert_study_block(&conn, &block).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_study_block(state: tauri::State<AppState>, block_id: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::delete_study_block(&conn, &block_id).map_err(|e| e.to_string())
}

#[tauri::command]
fn commit_schedule(
    state: tauri::State<AppState>,
    schedule_date: String,
) -> Result<Vec<StudyBlock>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::commit_schedule_for_date(&conn, &schedule_date).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_active_session(state: tauri::State<AppState>) -> Result<ActiveSession, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::get_active_session(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn start_lockdown(
    app: AppHandle,
    state: tauri::State<AppState>,
    payload: StartLockdownPayload,
) -> Result<ActiveSession, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let profile = db::get_profile(&conn).map_err(|e| e.to_string())?;

    let now = Utc::now();
    let duration_mins = payload.duration_minutes.max(1);
    let ends_at_raw = now + Duration::minutes(duration_mins);
    let bedtime_cutoff = db::compute_bedtime_cutoff(&profile.bedtime);
    let effective_end = if bedtime_cutoff < ends_at_raw {
        bedtime_cutoff
    } else {
        ends_at_raw
    };

    // If instant session, create a tracked study block for today so Insights stays accurate & measurable.
    let block_id = if let Some(existing_id) = payload.block_id.clone() {
        conn.execute(
            "UPDATE study_blocks SET status = 'active' WHERE id = ?1",
            rusqlite::params![existing_id],
        )
        .map_err(|e| e.to_string())?;
        Some(existing_id)
    } else {
        let local_now = Local::now();
        let start_m = (local_now.hour_minutes_from_midnight()) as i64;
        let end_m = (start_m + duration_mins).min(1440);
        let new_block = StudyBlock {
            id: Uuid::new_v4().to_string(),
            schedule_date: local_now.format("%Y-%m-%d").to_string(),
            block_type: "study".into(),
            subject_id: None,
            chapter_id: None,
            subject_name: payload.subject_name.clone(),
            chapter_title: payload.chapter_title.clone(),
            objective: payload.objective.clone(),
            start_minutes: start_m,
            end_minutes: end_m.max(start_m + 1),
            status: "active".into(),
            actual_minutes: 0,
            created_at: now.to_rfc3339(),
        };
        let saved = db::upsert_study_block(&conn, &new_block).map_err(|e| e.to_string())?;
        Some(saved.id)
    };

    let session = ActiveSession {
        mode: "lockdown".into(),
        active_block_id: block_id,
        is_instant: payload.is_instant,
        subject_name: payload.subject_name,
        chapter_title: payload.chapter_title,
        objective: payload.objective,
        started_at: now.to_rfc3339(),
        ends_at: effective_end.to_rfc3339(),
        next_block_id: payload.next_block_id,
        next_break_label: payload.next_break_label,
        bedtime_cutoff_at: bedtime_cutoff.to_rfc3339(),
        enforcement_active: true,
    };

    db::save_active_session(&conn, &session).map_err(|e| e.to_string())?;
    state.yielding_focus.store(false, Ordering::SeqCst);
    state.lockdown_active.store(true, Ordering::SeqCst);

    set_window_lockdown_presentation(&app, true, true);
    emit_session_update(&app, &session);

    Ok(session)
}

#[tauri::command]
fn start_break_mode(
    app: AppHandle,
    state: tauri::State<AppState>,
    break_minutes: i64,
    next_block_id: Option<String>,
    completed_subject: String,
) -> Result<ActiveSession, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let prev = db::get_active_session(&conn).map_err(|e| e.to_string())?;
    let profile = db::get_profile(&conn).map_err(|e| e.to_string())?;

    finalize_active_block(&conn, &prev, "completed")?;

    let now = Utc::now();
    let ends_at = now + Duration::minutes(break_minutes.max(1));
    let bedtime_cutoff = db::compute_bedtime_cutoff(&profile.bedtime);

    let session = ActiveSession {
        mode: "break".into(),
        active_block_id: None,
        is_instant: false,
        subject_name: completed_subject,
        chapter_title: "Scheduled Recovery Break".into(),
        objective: "Step back, hydrate, and return sharp.".into(),
        started_at: now.to_rfc3339(),
        ends_at: ends_at.to_rfc3339(),
        next_block_id,
        next_break_label: "Break active".into(),
        bedtime_cutoff_at: bedtime_cutoff.to_rfc3339(),
        enforcement_active: false,
    };

    db::save_active_session(&conn, &session).map_err(|e| e.to_string())?;
    state.lockdown_active.store(false, Ordering::SeqCst);
    state.yielding_focus.store(false, Ordering::SeqCst);

    set_window_lockdown_presentation(&app, true, false);
    emit_session_update(&app, &session);
    Ok(session)
}

#[tauri::command]
fn end_session_or_recover(
    app: AppHandle,
    state: tauri::State<AppState>,
    mark_completed: bool,
) -> Result<ActiveSession, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let prev = db::get_active_session(&conn).map_err(|e| e.to_string())?;
    if prev.mode == "lockdown" {
        let status = if mark_completed { "completed" } else { "skipped" };
        finalize_active_block(&conn, &prev, status)?;
    }

    db::clear_active_session(&conn).map_err(|e| e.to_string())?;
    state.lockdown_active.store(false, Ordering::SeqCst);
    state.yielding_focus.store(false, Ordering::SeqCst);

    set_window_lockdown_presentation(&app, false, false);
    let cleared = db::get_active_session(&conn).map_err(|e| e.to_string())?;
    emit_session_update(&app, &cleared);
    Ok(cleared)
}

fn finalize_active_block(
    conn: &Connection,
    session: &ActiveSession,
    final_status: &str,
) -> Result<(), String> {
    if let Some(block_id) = &session.active_block_id {
        let now = Utc::now();
        let started = DateTime::parse_from_rfc3339(&session.started_at)
            .map(|d| d.with_timezone(&Utc))
            .unwrap_or(now);
        let elapsed_mins = (now - started).num_minutes().max(1);
        conn.execute(
            "UPDATE study_blocks SET status = ?1, actual_minutes = ?2 WHERE id = ?3",
            rusqlite::params![final_status, elapsed_mins, block_id],
        )
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn restore_lockdown_focus(app: AppHandle, state: tauri::State<AppState>) -> Result<(), String> {
    state.yielding_focus.store(false, Ordering::SeqCst);
    if state.lockdown_active.load(Ordering::SeqCst) {
        set_window_lockdown_presentation(&app, true, true);
    }
    Ok(())
}

#[tauri::command]
fn list_restricted_apps(state: tauri::State<AppState>) -> Result<Vec<RestrictedAppRule>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_restricted_apps(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn upsert_restricted_app(
    state: tauri::State<AppState>,
    rule: RestrictedAppRule,
) -> Result<RestrictedAppRule, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::upsert_restricted_app(&conn, &rule).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_restricted_app(state: tauri::State<AppState>, rule_id: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::delete_restricted_app(&conn, &rule_id).map_err(|e| e.to_string())
}

#[tauri::command]
fn list_running_apps() -> Result<Vec<RunningAppInfo>, String> {
    Ok(windows_restrict::list_running_windowed_apps(std::process::id()))
}

#[tauri::command]
fn request_temporary_access(
    app: AppHandle,
    state: tauri::State<AppState>,
    payload: TemporaryAccessPayload,
) -> Result<TemporaryAccessGrant, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let now = Utc::now();
    let expires = now + Duration::minutes(payload.duration_minutes.clamp(1, 30));

    let grant = TemporaryAccessGrant {
        id: Uuid::new_v4().to_string(),
        process_name: payload.process_name.to_lowercase(),
        display_name: payload.display_name,
        reason: payload.reason,
        outcome: payload.outcome.clone(),
        granted_at: now.to_rfc3339(),
        expires_at: expires.to_rfc3339(),
        revoked_early: false,
    };

    db::insert_temporary_grant(&conn, &grant).map_err(|e| e.to_string())?;

    if payload.outcome == "approved" {
        state.yielding_focus.store(true, Ordering::SeqCst);
        set_window_lockdown_presentation(&app, true, false);
    }

    Ok(grant)
}

#[tauri::command]
fn list_active_grants(state: tauri::State<AppState>) -> Result<Vec<TemporaryAccessGrant>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_active_grants(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn revoke_temporary_grant(
    app: AppHandle,
    state: tauri::State<AppState>,
    grant_id: String,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::revoke_temporary_grant(&conn, &grant_id).map_err(|e| e.to_string())?;
    let remaining = db::list_active_grants(&conn).map_err(|e| e.to_string())?;
    if remaining.is_empty() && state.lockdown_active.load(Ordering::SeqCst) {
        state.yielding_focus.store(false, Ordering::SeqCst);
        set_window_lockdown_presentation(&app, true, true);
    }
    Ok(())
}

#[tauri::command]
fn get_chatgpt_status() -> ChatGptStatus {
    chatgpt::detect_chatgpt_desktop()
}

#[tauri::command]
fn open_chatgpt_session(app: AppHandle, state: tauri::State<AppState>) -> Result<String, String> {
    if state.lockdown_active.load(Ordering::SeqCst) {
        state.yielding_focus.store(true, Ordering::SeqCst);
        set_window_lockdown_presentation(&app, true, false);
    }
    chatgpt::launch_chatgpt_desktop()
}

#[tauri::command]
fn get_insights(
    state: tauri::State<AppState>,
    today_date: String,
) -> Result<InsightsSummary, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::compute_insights(&conn, &today_date).map_err(|e| e.to_string())
}

#[tauri::command]
fn window_control(app: AppHandle, action: String) -> Result<(), String> {
    let win = app
        .get_webview_window("main")
        .ok_or_else(|| "Main window not found".to_string())?;
    match action.as_str() {
        "minimize" => win.minimize().map_err(|e| e.to_string()),
        "toggle_maximize" => {
            if win.is_maximized().unwrap_or(false) {
                win.unmaximize().map_err(|e| e.to_string())
            } else {
                win.maximize().map_err(|e| e.to_string())
            }
        }
        "close" => win.close().map_err(|e| e.to_string()),
        _ => Ok(()),
    }
}

trait LocalTimeExt {
    fn hour_minutes_from_midnight(&self) -> u32;
}

impl LocalTimeExt for chrono::DateTime<Local> {
    fn hour_minutes_from_midnight(&self) -> u32 {
        use chrono::Timelike;
        self.hour() * 60 + self.minute()
    }
}

fn spawn_enforcement_and_scheduler_loop(
    app: AppHandle,
    db: Arc<Mutex<Connection>>,
    lockdown_active: Arc<AtomicBool>,
    yielding_focus: Arc<AtomicBool>,
) {
    thread::spawn(move || {
        let own_pid = std::process::id();
        let mut last_logged: HashMap<String, Instant> = HashMap::new();
        let mut warned_session_id = String::new();

        loop {
            thread::sleep(std::time::Duration::from_millis(550));

            let is_locked = lockdown_active.load(Ordering::SeqCst);
            let snapshot = {
                let conn = match db.lock() {
                    Ok(c) => c,
                    Err(_) => continue,
                };
                let session = db::get_active_session(&conn).ok();
                let profile = db::get_profile(&conn).ok();
                let rules = if is_locked {
                    db::list_restricted_apps(&conn).unwrap_or_default()
                } else {
                    Vec::new()
                };
                let grants = if is_locked {
                    db::list_active_grants(&conn).unwrap_or_default()
                } else {
                    Vec::new()
                };
                (session, profile, rules, grants)
            };

            let (Some(session), Some(profile), rules, grants) = snapshot else {
                continue;
            };

            if session.mode == "idle" {
                if is_locked {
                    lockdown_active.store(false, Ordering::SeqCst);
                }
                continue;
            }

            let now = Utc::now();
            let ends_at = DateTime::parse_from_rfc3339(&session.ends_at)
                .map(|d| d.with_timezone(&Utc))
                .unwrap_or(now);
            let bedtime_cutoff = DateTime::parse_from_rfc3339(&session.bedtime_cutoff_at)
                .map(|d| d.with_timezone(&Utc))
                .unwrap_or(ends_at);

            // Enforce automatic bedtime termination
            if now >= bedtime_cutoff {
                if let Ok(conn) = db.lock() {
                    if session.mode == "lockdown" {
                        let _ = finalize_active_block(&conn, &session, "completed");
                    }
                    let _ = db::clear_active_session(&conn);
                    if let Ok(cleared) = db::get_active_session(&conn) {
                        emit_session_update(&app, &cleared);
                    }
                }
                lockdown_active.store(false, Ordering::SeqCst);
                yielding_focus.store(false, Ordering::SeqCst);
                set_window_lockdown_presentation(&app, false, false);
                let _ = app.emit("lockd://bedtime-ended", ());
                continue;
            }

            // One-minute warning in break mode
            if session.mode == "break" {
                let secs_left = (ends_at - now).num_seconds();
                if secs_left <= 60 && secs_left > 0 && warned_session_id != session.started_at {
                    warned_session_id = session.started_at.clone();
                    let _ = app.emit("lockd://break-one-minute-warning", secs_left);
                }
            }

            // Active restriction enforcement during lockdown
            if session.mode == "lockdown" {
                let yielding = yielding_focus.load(Ordering::SeqCst);
                let own_hwnd_raw = app
                    .get_webview_window("main")
                    .and_then(|w| w.hwnd().ok())
                    .map(|h| h.0 as isize);

                // If active grant just expired and we were yielding for it (and not in ChatGPT), reclaim focus
                if yielding && grants.is_empty() {
                    if let Some((_, _, fg_proc, _)) = windows_restrict::get_foreground_process() {
                        if !fg_proc.contains("chatgpt") {
                            yielding_focus.store(false, Ordering::SeqCst);
                            set_window_lockdown_presentation(&app, true, true);
                        }
                    }
                }

                if let Some(hit) = windows_restrict::enforce_tick(
                    own_pid,
                    own_hwnd_raw,
                    &rules,
                    &grants,
                    &profile.enforcement_mode,
                    yielding,
                ) {
                    let should_log = last_logged
                        .get(&hit.process_name)
                        .map(|t| t.elapsed().as_secs() >= 4)
                        .unwrap_or(true);

                    if should_log {
                        last_logged.insert(hit.process_name.clone(), Instant::now());
                        let attempt = DistractionAttempt {
                            id: Uuid::new_v4().to_string(),
                            session_block_id: session.active_block_id.clone(),
                            process_name: hit.process_name.clone(),
                            app_label: hit.display_name.clone(),
                            category: hit.category.clone(),
                            action_taken: hit.action_taken.clone(),
                            occurred_at: Utc::now().to_rfc3339(),
                        };
                        if let Ok(conn) = db.lock() {
                            let _ = db::log_distraction_attempt(&conn, &attempt);
                        }
                        let _ = app.emit("lockd://distraction-blocked", &attempt);
                    }
                }
            }
        }
    });
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            let app_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve app data dir");
            std::fs::create_dir_all(&app_dir).expect("failed to create app data dir");
            let db_path = app_dir.join("lockd.db");
            let conn = db::init_db(&db_path).expect("failed to initialize SQLite database");

            let initial_session = db::get_active_session(&conn).ok();
            let initial_locked = initial_session
                .as_ref()
                .map(|s| s.mode == "lockdown")
                .unwrap_or(false);

            let db_arc = Arc::new(Mutex::new(conn));
            let lockdown_active = Arc::new(AtomicBool::new(initial_locked));
            let yielding_focus = Arc::new(AtomicBool::new(false));

            if initial_locked {
                set_window_lockdown_presentation(app.handle(), true, true);
            }

            spawn_enforcement_and_scheduler_loop(
                app.handle().clone(),
                Arc::clone(&db_arc),
                Arc::clone(&lockdown_active),
                Arc::clone(&yielding_focus),
            );

            app.manage(AppState {
                db: db_arc,
                lockdown_active,
                yielding_focus,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_profile,
            save_profile,
            list_subjects,
            upsert_subject,
            delete_subject,
            list_chapters,
            upsert_chapter,
            delete_chapter,
            list_study_blocks,
            upsert_study_block,
            delete_study_block,
            commit_schedule,
            get_active_session,
            start_lockdown,
            start_break_mode,
            end_session_or_recover,
            restore_lockdown_focus,
            list_restricted_apps,
            upsert_restricted_app,
            delete_restricted_app,
            list_running_apps,
            request_temporary_access,
            list_active_grants,
            revoke_temporary_grant,
            get_chatgpt_status,
            open_chatgpt_session,
            get_insights,
            window_control
        ])
        .build(tauri::generate_context!())
        .expect("error while building lockd.");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            if let Some(state) = app_handle.try_state::<AppState>() {
                state.lockdown_active.store(false, Ordering::SeqCst);
            }
            set_window_lockdown_presentation(app_handle, false, false);
        }
    });
}
