use chrono::{DateTime, Duration, Local, NaiveDate, NaiveTime, Utc};
use rusqlite::{params, Connection, Result as SqlResult};
use std::collections::HashMap;
use std::path::Path;
use uuid::Uuid;

use crate::models::{
    ActiveSession, Chapter, DailyBarPoint, DeviceEntry, DistractionAttempt, InsightsSummary,
    RestrictedAppRule, StudyBlock, Subject, SubjectStat, TemporaryAccessGrant, UserProfile,
};

pub fn init_db(db_path: &Path) -> SqlResult<Connection> {
    let conn = Connection::open(db_path)?;
    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS profile (
            id TEXT PRIMARY KEY,
            nickname TEXT NOT NULL DEFAULT '',
            academic_level TEXT NOT NULL DEFAULT '',
            upcoming_exams_json TEXT NOT NULL DEFAULT '[]',
            academic_targets_json TEXT NOT NULL DEFAULT '[]',
            dream_universities_json TEXT NOT NULL DEFAULT '[]',
            career_ambitions TEXT NOT NULL DEFAULT '',
            bedtime TEXT NOT NULL DEFAULT '23:00',
            connected_devices_json TEXT NOT NULL DEFAULT '[]',
            onboarding_completed INTEGER NOT NULL DEFAULT 0,
            enforcement_mode TEXT NOT NULL DEFAULT 'minimize',
            notifications_enabled INTEGER NOT NULL DEFAULT 1,
            reduce_motion INTEGER NOT NULL DEFAULT 0,
            high_contrast_timers INTEGER NOT NULL DEFAULT 0,
            supabase_url TEXT NOT NULL DEFAULT '',
            supabase_anon_key TEXT NOT NULL DEFAULT '',
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS subjects (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            accent TEXT NOT NULL DEFAULT 'purple',
            exam_name TEXT NOT NULL DEFAULT '',
            exam_date TEXT NOT NULL DEFAULT '',
            target_hours REAL NOT NULL DEFAULT 20.0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS chapters (
            id TEXT PRIMARY KEY,
            subject_id TEXT NOT NULL,
            title TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'not_started',
            notes TEXT NOT NULL DEFAULT '',
            estimated_minutes INTEGER NOT NULL DEFAULT 90,
            completed_at TEXT,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS study_blocks (
            id TEXT PRIMARY KEY,
            schedule_date TEXT NOT NULL,
            block_type TEXT NOT NULL DEFAULT 'study',
            subject_id TEXT,
            chapter_id TEXT,
            subject_name TEXT NOT NULL,
            chapter_title TEXT NOT NULL DEFAULT '',
            objective TEXT NOT NULL DEFAULT '',
            start_minutes INTEGER NOT NULL,
            end_minutes INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'planned',
            actual_minutes INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS active_session (
            singleton_id INTEGER PRIMARY KEY CHECK (singleton_id = 1),
            mode TEXT NOT NULL DEFAULT 'idle',
            active_block_id TEXT,
            is_instant INTEGER NOT NULL DEFAULT 0,
            subject_name TEXT NOT NULL DEFAULT '',
            chapter_title TEXT NOT NULL DEFAULT '',
            objective TEXT NOT NULL DEFAULT '',
            started_at TEXT NOT NULL DEFAULT '',
            ends_at TEXT NOT NULL DEFAULT '',
            next_block_id TEXT,
            next_break_label TEXT NOT NULL DEFAULT '',
            bedtime_cutoff_at TEXT NOT NULL DEFAULT '',
            enforcement_active INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS restricted_apps (
            id TEXT PRIMARY KEY,
            process_name TEXT NOT NULL UNIQUE,
            display_name TEXT NOT NULL,
            category TEXT NOT NULL,
            enabled INTEGER NOT NULL DEFAULT 1,
            strict_terminate INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS temporary_grants (
            id TEXT PRIMARY KEY,
            process_name TEXT NOT NULL,
            display_name TEXT NOT NULL,
            reason TEXT NOT NULL,
            outcome TEXT NOT NULL,
            granted_at TEXT NOT NULL,
            expires_at TEXT NOT NULL,
            revoked_early INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS distraction_attempts (
            id TEXT PRIMARY KEY,
            session_block_id TEXT,
            process_name TEXT NOT NULL,
            app_label TEXT NOT NULL,
            category TEXT NOT NULL,
            action_taken TEXT NOT NULL,
            occurred_at TEXT NOT NULL
        );
        ",
    )?;

    seed_defaults(&conn)?;
    reconcile_startup_session(&conn)?;
    Ok(conn)
}

fn seed_defaults(conn: &Connection) -> SqlResult<()> {
    let now = Utc::now().to_rfc3339();
    let profile_exists: i64 =
        conn.query_row("SELECT COUNT(*) FROM profile", [], |r| r.get(0))?;
    if profile_exists == 0 {
        let default_devices = serde_json::to_string(&vec![
            DeviceEntry {
                id: "win-local".into(),
                name: "Windows Laptop".into(),
                platform: "windows".into(),
                status: "active".into(),
            },
            DeviceEntry {
                id: "android-companion".into(),
                name: "Android Phone".into(),
                platform: "android".into(),
                status: "planned".into(),
            },
            DeviceEntry {
                id: "ipad-companion".into(),
                name: "iPad".into(),
                platform: "ipad".into(),
                status: "planned".into(),
            },
        ])
        .unwrap_or_else(|_| "[]".into());

        conn.execute(
            "INSERT INTO profile (id, bedtime, connected_devices_json, updated_at) VALUES ('primary', '23:00', ?1, ?2)",
            params![default_devices, now],
        )?;
    }

    let session_exists: i64 =
        conn.query_row("SELECT COUNT(*) FROM active_session", [], |r| r.get(0))?;
    if session_exists == 0 {
        conn.execute(
            "INSERT INTO active_session (singleton_id, mode) VALUES (1, 'idle')",
            [],
        )?;
    }

    let rules_count: i64 =
        conn.query_row("SELECT COUNT(*) FROM restricted_apps", [], |r| r.get(0))?;
    if rules_count == 0 {
        let defaults = [
            // Browsers
            ("chrome.exe", "Google Chrome", "browsers", 1, 0),
            ("msedge.exe", "Microsoft Edge", "browsers", 1, 0),
            ("firefox.exe", "Mozilla Firefox", "browsers", 1, 0),
            ("brave.exe", "Brave Browser", "browsers", 1, 0),
            ("opera.exe", "Opera", "browsers", 1, 0),
            ("arc.exe", "Arc Browser", "browsers", 1, 0),
            ("vivaldi.exe", "Vivaldi", "browsers", 1, 0),
            // Social Media & Messaging
            ("discord.exe", "Discord", "social", 1, 0),
            ("whatsapp.exe", "WhatsApp Desktop", "social", 1, 0),
            ("telegram.exe", "Telegram", "social", 1, 0),
            ("slack.exe", "Slack", "social", 1, 0),
            ("instagram.exe", "Instagram", "social", 1, 0),
            // Games & Launchers
            ("steam.exe", "Steam", "games", 1, 1),
            ("steamwebhelper.exe", "Steam Client", "games", 1, 1),
            ("epicgameslauncher.exe", "Epic Games", "games", 1, 1),
            ("riotclientservices.exe", "Riot Client", "games", 1, 1),
            ("valorant.exe", "Valorant", "games", 1, 1),
            ("xboxapp.exe", "Xbox App", "games", 1, 1),
            // Entertainment
            ("spotify.exe", "Spotify", "entertainment", 1, 0),
            ("vlc.exe", "VLC Media Player", "entertainment", 1, 0),
            ("netflix.exe", "Netflix", "entertainment", 1, 0),
            ("primevideo.exe", "Prime Video", "entertainment", 1, 0),
            // Other AI Platforms (ChatGPT is explicitly never blocked)
            ("claude.exe", "Claude Desktop", "other_ai", 1, 0),
            ("perplexity.exe", "Perplexity", "other_ai", 1, 0),
            ("copilot.exe", "Microsoft Copilot", "other_ai", 1, 0),
            // Calendar / Email distractions
            ("olk.exe", "Outlook", "calendar", 1, 0),
            ("hxcalendarappimm.exe", "Windows Calendar", "calendar", 1, 0),
        ];

        for (proc_name, display, cat, enabled, strict) in defaults {
            conn.execute(
                "INSERT INTO restricted_apps (id, process_name, display_name, category, enabled, strict_terminate)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![Uuid::new_v4().to_string(), proc_name, display, cat, enabled, strict],
            )?;
        }
    }

    Ok(())
}

/// Ensures an interrupted crash or closed window never leaves stale enforcement or uncredited study time.
pub fn reconcile_startup_session(conn: &Connection) -> SqlResult<()> {
    let session = get_active_session(conn)?;
    if session.mode == "idle" {
        return Ok(());
    }

    let now = Utc::now();
    let ends = DateTime::parse_from_rfc3339(&session.ends_at)
        .map(|d| d.with_timezone(&Utc))
        .unwrap_or(now);
    let cutoff = DateTime::parse_from_rfc3339(&session.bedtime_cutoff_at)
        .map(|d| d.with_timezone(&Utc))
        .unwrap_or(ends);
    let effective_end = if cutoff < ends { cutoff } else { ends };

    if now >= effective_end {
        if session.mode == "lockdown" {
            if let Some(block_id) = &session.active_block_id {
                let started = DateTime::parse_from_rfc3339(&session.started_at)
                    .map(|d| d.with_timezone(&Utc))
                    .unwrap_or(effective_end);
                let elapsed_mins = (effective_end - started).num_minutes().max(1);
                conn.execute(
                    "UPDATE study_blocks SET status = 'completed', actual_minutes = ?1 WHERE id = ?2",
                    params![elapsed_mins, block_id],
                )?;
            }
        }
        clear_active_session(conn)?;
    }

    Ok(())
}

pub fn get_profile(conn: &Connection) -> SqlResult<UserProfile> {
    conn.query_row(
        "SELECT id, nickname, academic_level, upcoming_exams_json, academic_targets_json,
                dream_universities_json, career_ambitions, bedtime, connected_devices_json,
                onboarding_completed, enforcement_mode, notifications_enabled, reduce_motion,
                high_contrast_timers, supabase_url, supabase_anon_key, updated_at
         FROM profile WHERE id = 'primary'",
        [],
        |row| {
            let exams_json: String = row.get(3)?;
            let targets_json: String = row.get(4)?;
            let unis_json: String = row.get(5)?;
            let devices_json: String = row.get(8)?;

            Ok(UserProfile {
                id: row.get(0)?,
                nickname: row.get(1)?,
                academic_level: row.get(2)?,
                upcoming_exams: serde_json::from_str(&exams_json).unwrap_or_default(),
                academic_targets: serde_json::from_str(&targets_json).unwrap_or_default(),
                dream_universities: serde_json::from_str(&unis_json).unwrap_or_default(),
                career_ambitions: row.get(6)?,
                bedtime: row.get(7)?,
                connected_devices: serde_json::from_str(&devices_json).unwrap_or_default(),
                onboarding_completed: row.get::<_, i64>(9)? != 0,
                enforcement_mode: row.get(10)?,
                notifications_enabled: row.get::<_, i64>(11)? != 0,
                reduce_motion: row.get::<_, i64>(12)? != 0,
                high_contrast_timers: row.get::<_, i64>(13)? != 0,
                supabase_url: row.get(14)?,
                supabase_anon_key: row.get(15)?,
                updated_at: row.get(16)?,
            })
        },
    )
}

pub fn save_profile(conn: &Connection, p: &UserProfile) -> SqlResult<UserProfile> {
    let now = Utc::now().to_rfc3339();
    let exams_json = serde_json::to_string(&p.upcoming_exams).unwrap_or_else(|_| "[]".into());
    let targets_json = serde_json::to_string(&p.academic_targets).unwrap_or_else(|_| "[]".into());
    let unis_json = serde_json::to_string(&p.dream_universities).unwrap_or_else(|_| "[]".into());
    let devices_json = serde_json::to_string(&p.connected_devices).unwrap_or_else(|_| "[]".into());

    conn.execute(
        "UPDATE profile SET
            nickname = ?1,
            academic_level = ?2,
            upcoming_exams_json = ?3,
            academic_targets_json = ?4,
            dream_universities_json = ?5,
            career_ambitions = ?6,
            bedtime = ?7,
            connected_devices_json = ?8,
            onboarding_completed = ?9,
            enforcement_mode = ?10,
            notifications_enabled = ?11,
            reduce_motion = ?12,
            high_contrast_timers = ?13,
            supabase_url = ?14,
            supabase_anon_key = ?15,
            updated_at = ?16
         WHERE id = 'primary'",
        params![
            p.nickname,
            p.academic_level,
            exams_json,
            targets_json,
            unis_json,
            p.career_ambitions,
            p.bedtime,
            devices_json,
            if p.onboarding_completed { 1 } else { 0 },
            p.enforcement_mode,
            if p.notifications_enabled { 1 } else { 0 },
            if p.reduce_motion { 1 } else { 0 },
            if p.high_contrast_timers { 1 } else { 0 },
            p.supabase_url,
            p.supabase_anon_key,
            now
        ],
    )?;
    get_profile(conn)
}

pub fn list_subjects(conn: &Connection) -> SqlResult<Vec<Subject>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, accent, exam_name, exam_date, target_hours, created_at FROM subjects ORDER BY created_at ASC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(Subject {
            id: r.get(0)?,
            name: r.get(1)?,
            accent: r.get(2)?,
            exam_name: r.get(3)?,
            exam_date: r.get(4)?,
            target_hours: r.get(5)?,
            created_at: r.get(6)?,
        })
    })?;
    rows.collect()
}

pub fn upsert_subject(conn: &Connection, s: &Subject) -> SqlResult<Subject> {
    let id = if s.id.trim().is_empty() {
        Uuid::new_v4().to_string()
    } else {
        s.id.clone()
    };
    let created = if s.created_at.trim().is_empty() {
        Utc::now().to_rfc3339()
    } else {
        s.created_at.clone()
    };
    conn.execute(
        "INSERT INTO subjects (id, name, accent, exam_name, exam_date, target_hours, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
         ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            accent = excluded.accent,
            exam_name = excluded.exam_name,
            exam_date = excluded.exam_date,
            target_hours = excluded.target_hours",
        params![id, s.name, s.accent, s.exam_name, s.exam_date, s.target_hours, created],
    )?;
    Ok(Subject {
        id,
        created_at: created,
        ..s.clone()
    })
}

pub fn delete_subject(conn: &Connection, subject_id: &str) -> SqlResult<()> {
    conn.execute("DELETE FROM subjects WHERE id = ?1", params![subject_id])?;
    Ok(())
}

pub fn list_chapters(conn: &Connection) -> SqlResult<Vec<Chapter>> {
    let mut stmt = conn.prepare(
        "SELECT id, subject_id, title, status, notes, estimated_minutes, completed_at, updated_at
         FROM chapters ORDER BY updated_at DESC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(Chapter {
            id: r.get(0)?,
            subject_id: r.get(1)?,
            title: r.get(2)?,
            status: r.get(3)?,
            notes: r.get(4)?,
            estimated_minutes: r.get(5)?,
            completed_at: r.get(6)?,
            updated_at: r.get(7)?,
        })
    })?;
    rows.collect()
}

pub fn upsert_chapter(conn: &Connection, c: &Chapter) -> SqlResult<Chapter> {
    let id = if c.id.trim().is_empty() {
        Uuid::new_v4().to_string()
    } else {
        c.id.clone()
    };
    let now = Utc::now().to_rfc3339();
    let completed_at = if c.status == "completed" {
        c.completed_at.clone().or_else(|| Some(now.clone()))
    } else {
        None
    };

    conn.execute(
        "INSERT INTO chapters (id, subject_id, title, status, notes, estimated_minutes, completed_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
         ON CONFLICT(id) DO UPDATE SET
            subject_id = excluded.subject_id,
            title = excluded.title,
            status = excluded.status,
            notes = excluded.notes,
            estimated_minutes = excluded.estimated_minutes,
            completed_at = excluded.completed_at,
            updated_at = excluded.updated_at",
        params![
            id,
            c.subject_id,
            c.title,
            c.status,
            c.notes,
            c.estimated_minutes,
            completed_at,
            now
        ],
    )?;

    Ok(Chapter {
        id,
        completed_at,
        updated_at: now,
        ..c.clone()
    })
}

pub fn delete_chapter(conn: &Connection, chapter_id: &str) -> SqlResult<()> {
    conn.execute("DELETE FROM chapters WHERE id = ?1", params![chapter_id])?;
    Ok(())
}

pub fn list_study_blocks(conn: &Connection, schedule_date: &str) -> SqlResult<Vec<StudyBlock>> {
    let mut stmt = conn.prepare(
        "SELECT id, schedule_date, block_type, subject_id, chapter_id, subject_name, chapter_title,
                objective, start_minutes, end_minutes, status, actual_minutes, created_at
         FROM study_blocks WHERE schedule_date = ?1 ORDER BY start_minutes ASC",
    )?;
    let rows = stmt.query_map(params![schedule_date], |r| {
        Ok(StudyBlock {
            id: r.get(0)?,
            schedule_date: r.get(1)?,
            block_type: r.get(2)?,
            subject_id: r.get(3)?,
            chapter_id: r.get(4)?,
            subject_name: r.get(5)?,
            chapter_title: r.get(6)?,
            objective: r.get(7)?,
            start_minutes: r.get(8)?,
            end_minutes: r.get(9)?,
            status: r.get(10)?,
            actual_minutes: r.get(11)?,
            created_at: r.get(12)?,
        })
    })?;
    rows.collect()
}

pub fn upsert_study_block(conn: &Connection, b: &StudyBlock) -> SqlResult<StudyBlock> {
    let id = if b.id.trim().is_empty() {
        Uuid::new_v4().to_string()
    } else {
        b.id.clone()
    };
    let created = if b.created_at.trim().is_empty() {
        Utc::now().to_rfc3339()
    } else {
        b.created_at.clone()
    };
    conn.execute(
        "INSERT INTO study_blocks (
            id, schedule_date, block_type, subject_id, chapter_id, subject_name,
            chapter_title, objective, start_minutes, end_minutes, status, actual_minutes, created_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
         ON CONFLICT(id) DO UPDATE SET
            schedule_date = excluded.schedule_date,
            block_type = excluded.block_type,
            subject_id = excluded.subject_id,
            chapter_id = excluded.chapter_id,
            subject_name = excluded.subject_name,
            chapter_title = excluded.chapter_title,
            objective = excluded.objective,
            start_minutes = excluded.start_minutes,
            end_minutes = excluded.end_minutes,
            status = excluded.status,
            actual_minutes = excluded.actual_minutes",
        params![
            id,
            b.schedule_date,
            b.block_type,
            b.subject_id,
            b.chapter_id,
            b.subject_name,
            b.chapter_title,
            b.objective,
            b.start_minutes,
            b.end_minutes,
            b.status,
            b.actual_minutes,
            created
        ],
    )?;
    Ok(StudyBlock {
        id,
        created_at: created,
        ..b.clone()
    })
}

pub fn delete_study_block(conn: &Connection, block_id: &str) -> SqlResult<()> {
    conn.execute("DELETE FROM study_blocks WHERE id = ?1", params![block_id])?;
    Ok(())
}

pub fn commit_schedule_for_date(conn: &Connection, schedule_date: &str) -> SqlResult<Vec<StudyBlock>> {
    conn.execute(
        "UPDATE study_blocks SET status = 'committed' WHERE schedule_date = ?1 AND status = 'planned'",
        params![schedule_date],
    )?;
    list_study_blocks(conn, schedule_date)
}

pub fn get_active_session(conn: &Connection) -> SqlResult<ActiveSession> {
    conn.query_row(
        "SELECT mode, active_block_id, is_instant, subject_name, chapter_title, objective,
                started_at, ends_at, next_block_id, next_break_label, bedtime_cutoff_at, enforcement_active
         FROM active_session WHERE singleton_id = 1",
        [],
        |r| {
            Ok(ActiveSession {
                mode: r.get(0)?,
                active_block_id: r.get(1)?,
                is_instant: r.get::<_, i64>(2)? != 0,
                subject_name: r.get(3)?,
                chapter_title: r.get(4)?,
                objective: r.get(5)?,
                started_at: r.get(6)?,
                ends_at: r.get(7)?,
                next_block_id: r.get(8)?,
                next_break_label: r.get(9)?,
                bedtime_cutoff_at: r.get(10)?,
                enforcement_active: r.get::<_, i64>(11)? != 0,
            })
        },
    )
}

pub fn save_active_session(conn: &Connection, s: &ActiveSession) -> SqlResult<()> {
    conn.execute(
        "UPDATE active_session SET
            mode = ?1,
            active_block_id = ?2,
            is_instant = ?3,
            subject_name = ?4,
            chapter_title = ?5,
            objective = ?6,
            started_at = ?7,
            ends_at = ?8,
            next_block_id = ?9,
            next_break_label = ?10,
            bedtime_cutoff_at = ?11,
            enforcement_active = ?12
         WHERE singleton_id = 1",
        params![
            s.mode,
            s.active_block_id,
            if s.is_instant { 1 } else { 0 },
            s.subject_name,
            s.chapter_title,
            s.objective,
            s.started_at,
            s.ends_at,
            s.next_block_id,
            s.next_break_label,
            s.bedtime_cutoff_at,
            if s.enforcement_active { 1 } else { 0 }
        ],
    )?;
    Ok(())
}

pub fn clear_active_session(conn: &Connection) -> SqlResult<()> {
    save_active_session(
        conn,
        &ActiveSession {
            mode: "idle".into(),
            active_block_id: None,
            is_instant: false,
            subject_name: String::new(),
            chapter_title: String::new(),
            objective: String::new(),
            started_at: String::new(),
            ends_at: String::new(),
            next_block_id: None,
            next_break_label: String::new(),
            bedtime_cutoff_at: String::new(),
            enforcement_active: false,
        },
    )
}

pub fn compute_bedtime_cutoff(bedtime_hhmm: &str) -> DateTime<Utc> {
    let now_local = Local::now();
    let parsed = NaiveTime::parse_from_str(bedtime_hhmm, "%H:%M")
        .unwrap_or_else(|_| NaiveTime::from_hms_opt(23, 0, 0).unwrap());
    let today_target = now_local
        .date_naive()
        .and_time(parsed)
        .and_local_timezone(Local)
        .single()
        .unwrap_or(now_local + Duration::hours(4));

    let cutoff_local = if today_target <= now_local {
        today_target + Duration::days(1)
    } else {
        today_target
    };
    cutoff_local.with_timezone(&Utc)
}

pub fn list_restricted_apps(conn: &Connection) -> SqlResult<Vec<RestrictedAppRule>> {
    let mut stmt = conn.prepare(
        "SELECT id, process_name, display_name, category, enabled, strict_terminate
         FROM restricted_apps ORDER BY category ASC, display_name ASC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(RestrictedAppRule {
            id: r.get(0)?,
            process_name: r.get(1)?,
            display_name: r.get(2)?,
            category: r.get(3)?,
            enabled: r.get::<_, i64>(4)? != 0,
            strict_terminate: r.get::<_, i64>(5)? != 0,
        })
    })?;
    rows.collect()
}

pub fn upsert_restricted_app(conn: &Connection, rule: &RestrictedAppRule) -> SqlResult<RestrictedAppRule> {
    let normalized = rule.process_name.trim().to_lowercase();
    if normalized.contains("chatgpt") || normalized == "lockd.exe" {
        return Ok(RestrictedAppRule {
            enabled: false,
            ..rule.clone()
        });
    }
    let id = if rule.id.trim().is_empty() {
        Uuid::new_v4().to_string()
    } else {
        rule.id.clone()
    };
    conn.execute(
        "INSERT INTO restricted_apps (id, process_name, display_name, category, enabled, strict_terminate)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(process_name) DO UPDATE SET
            display_name = excluded.display_name,
            category = excluded.category,
            enabled = excluded.enabled,
            strict_terminate = excluded.strict_terminate",
        params![
            id,
            normalized,
            rule.display_name,
            rule.category,
            if rule.enabled { 1 } else { 0 },
            if rule.strict_terminate { 1 } else { 0 }
        ],
    )?;
    Ok(RestrictedAppRule {
        id,
        process_name: normalized,
        ..rule.clone()
    })
}

pub fn delete_restricted_app(conn: &Connection, rule_id: &str) -> SqlResult<()> {
    conn.execute("DELETE FROM restricted_apps WHERE id = ?1", params![rule_id])?;
    Ok(())
}

pub fn insert_temporary_grant(conn: &Connection, grant: &TemporaryAccessGrant) -> SqlResult<()> {
    conn.execute(
        "INSERT INTO temporary_grants (id, process_name, display_name, reason, outcome, granted_at, expires_at, revoked_early)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![
            grant.id,
            grant.process_name.to_lowercase(),
            grant.display_name,
            grant.reason,
            grant.outcome,
            grant.granted_at,
            grant.expires_at,
            if grant.revoked_early { 1 } else { 0 }
        ],
    )?;
    Ok(())
}

pub fn list_active_grants(conn: &Connection) -> SqlResult<Vec<TemporaryAccessGrant>> {
    let now = Utc::now().to_rfc3339();
    let mut stmt = conn.prepare(
        "SELECT id, process_name, display_name, reason, outcome, granted_at, expires_at, revoked_early
         FROM temporary_grants
         WHERE outcome = 'approved' AND revoked_early = 0 AND expires_at > ?1
         ORDER BY expires_at ASC",
    )?;
    let rows = stmt.query_map(params![now], |r| {
        Ok(TemporaryAccessGrant {
            id: r.get(0)?,
            process_name: r.get(1)?,
            display_name: r.get(2)?,
            reason: r.get(3)?,
            outcome: r.get(4)?,
            granted_at: r.get(5)?,
            expires_at: r.get(6)?,
            revoked_early: r.get::<_, i64>(7)? != 0,
        })
    })?;
    rows.collect()
}

pub fn revoke_temporary_grant(conn: &Connection, grant_id: &str) -> SqlResult<()> {
    conn.execute(
        "UPDATE temporary_grants SET revoked_early = 1 WHERE id = ?1",
        params![grant_id],
    )?;
    Ok(())
}

pub fn log_distraction_attempt(conn: &Connection, attempt: &DistractionAttempt) -> SqlResult<()> {
    conn.execute(
        "INSERT INTO distraction_attempts (id, session_block_id, process_name, app_label, category, action_taken, occurred_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            attempt.id,
            attempt.session_block_id,
            attempt.process_name,
            attempt.app_label,
            attempt.category,
            attempt.action_taken,
            attempt.occurred_at
        ],
    )?;
    Ok(())
}

pub fn compute_insights(conn: &Connection, today_str: &str) -> SqlResult<InsightsSummary> {
    let today_blocks = list_study_blocks(conn, today_str)?;
    let mut scheduled_minutes_today = 0i64;
    let mut completed_minutes_today = 0i64;
    let mut remaining_minutes_today = 0i64;

    for b in &today_blocks {
        if b.block_type == "study" {
            let planned = (b.end_minutes - b.start_minutes).max(0);
            scheduled_minutes_today += planned;
            completed_minutes_today += b.actual_minutes;
            if b.status == "planned" || b.status == "committed" || b.status == "active" {
                remaining_minutes_today += (planned - b.actual_minutes).max(0);
            }
        }
    }

    let today_naive = NaiveDate::parse_from_str(today_str, "%Y-%m-%d")
        .unwrap_or_else(|_| Local::now().date_naive());

    let mut weekly_bars = Vec::new();
    let mut total_completed_minutes_7d = 0i64;
    let mut total_scheduled_minutes_7d = 0i64;
    let mut consistency_days_7d = 0i64;
    let mut total_study_blocks_7d = 0i64;
    let mut completed_study_blocks_7d = 0i64;
    let mut subject_map: HashMap<String, (i64, i64)> = HashMap::new();

    for offset in (0..7).rev() {
        let day = today_naive - Duration::days(offset);
        let d_str = day.format("%Y-%m-%d").to_string();
        let label = day.format("%a").to_string();
        let blocks = list_study_blocks(conn, &d_str)?;

        let mut day_sched = 0i64;
        let mut day_comp = 0i64;
        for b in blocks {
            if b.block_type == "study" {
                let planned = (b.end_minutes - b.start_minutes).max(0);
                day_sched += planned;
                day_comp += b.actual_minutes;
                total_study_blocks_7d += 1;
                if b.status == "completed" {
                    completed_study_blocks_7d += 1;
                }
                let entry = subject_map.entry(b.subject_name.clone()).or_insert((0, 0));
                entry.0 += b.actual_minutes;
                entry.1 += planned;
            }
        }

        if day_comp > 0 {
            consistency_days_7d += 1;
        }
        total_completed_minutes_7d += day_comp;
        total_scheduled_minutes_7d += day_sched;

        weekly_bars.push(DailyBarPoint {
            date: d_str,
            label,
            scheduled_minutes: day_sched,
            completed_minutes: day_comp,
        });
    }

    let mut subject_distribution: Vec<SubjectStat> = subject_map
        .into_iter()
        .map(|(subject_name, (completed_minutes, scheduled_minutes))| SubjectStat {
            subject_name,
            completed_minutes,
            scheduled_minutes,
        })
        .collect();
    subject_distribution.sort_by(|a, b| b.completed_minutes.cmp(&a.completed_minutes));

    let chapters = list_chapters(conn)?;
    let mut chapters_not_started = 0i64;
    let mut chapters_in_progress = 0i64;
    let mut chapters_completed = 0i64;
    let mut chapters_revision = 0i64;

    for c in chapters {
        match c.status.as_str() {
            "not_started" => chapters_not_started += 1,
            "in_progress" => chapters_in_progress += 1,
            "completed" => chapters_completed += 1,
            "revision_required" => chapters_revision += 1,
            _ => {}
        }
    }

    let week_start = (today_naive - Duration::days(6))
        .format("%Y-%m-%d")
        .to_string();
    let measured_distractions_7d: i64 = conn.query_row(
        "SELECT COUNT(*) FROM distraction_attempts WHERE substr(occurred_at, 1, 10) >= ?1",
        params![week_start],
        |r| r.get(0),
    )?;

    let mut stmt = conn.prepare(
        "SELECT id, session_block_id, process_name, app_label, category, action_taken, occurred_at
         FROM distraction_attempts ORDER BY occurred_at DESC LIMIT 20",
    )?;
    let recent_distractions = stmt
        .query_map([], |r| {
            Ok(DistractionAttempt {
                id: r.get(0)?,
                session_block_id: r.get(1)?,
                process_name: r.get(2)?,
                app_label: r.get(3)?,
                category: r.get(4)?,
                action_taken: r.get(5)?,
                occurred_at: r.get(6)?,
            })
        })?
        .collect::<SqlResult<Vec<_>>>()?;

    let session_completion_rate = if total_study_blocks_7d == 0 {
        0.0
    } else {
        (completed_study_blocks_7d as f64 / total_study_blocks_7d as f64) * 100.0
    };

    Ok(InsightsSummary {
        scheduled_minutes_today,
        completed_minutes_today,
        remaining_minutes_today,
        total_completed_minutes_7d,
        total_scheduled_minutes_7d,
        session_completion_rate,
        consistency_days_7d,
        chapters_not_started,
        chapters_in_progress,
        chapters_completed,
        chapters_revision,
        measured_distractions_7d,
        weekly_bars,
        subject_distribution,
        recent_distractions,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_db_path(name: &str) -> std::path::PathBuf {
        let mut p = std::env::temp_dir();
        p.push(format!("lockd_test_{}_{}.db", name, Uuid::new_v4()));
        p
    }

    #[test]
    fn test_db_seed_and_chatgpt_never_blocked() {
        let path = temp_db_path("seed");
        let conn = init_db(&path).expect("init db");
        let rules = list_restricted_apps(&conn).expect("list rules");
        assert!(!rules.is_empty());
        assert!(!rules.iter().any(|r| r.process_name.contains("chatgpt")));

        // Attempting to add ChatGPT as restricted should never enable it
        let attempted = upsert_restricted_app(
            &conn,
            &RestrictedAppRule {
                id: String::new(),
                process_name: "ChatGPT Classic.exe".into(),
                display_name: "ChatGPT".into(),
                category: "other_ai".into(),
                enabled: true,
                strict_terminate: true,
            },
        )
        .expect("upsert");
        assert!(!attempted.enabled);
        drop(conn);
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn test_expired_lockdown_reconciles_on_startup() {
        let path = temp_db_path("reconcile");
        {
            let conn = init_db(&path).expect("init db");
            let block = upsert_study_block(
                &conn,
                &StudyBlock {
                    id: String::new(),
                    schedule_date: "2026-12-13".into(),
                    block_type: "study".into(),
                    subject_id: None,
                    chapter_id: None,
                    subject_name: "Physics".into(),
                    chapter_title: "Electromagnetism".into(),
                    objective: "Solve Maxwell equations".into(),
                    start_minutes: 540,
                    end_minutes: 600,
                    status: "active".into(),
                    actual_minutes: 0,
                    created_at: Utc::now().to_rfc3339(),
                },
            )
            .expect("insert block");

            let past_start = (Utc::now() - Duration::minutes(45)).to_rfc3339();
            let past_end = (Utc::now() - Duration::minutes(10)).to_rfc3339();

            save_active_session(
                &conn,
                &ActiveSession {
                    mode: "lockdown".into(),
                    active_block_id: Some(block.id.clone()),
                    is_instant: false,
                    subject_name: "Physics".into(),
                    chapter_title: "Electromagnetism".into(),
                    objective: "Solve Maxwell equations".into(),
                    started_at: past_start,
                    ends_at: past_end.clone(),
                    next_block_id: None,
                    next_break_label: "".into(),
                    bedtime_cutoff_at: past_end,
                    enforcement_active: true,
                },
            )
            .expect("save session");
        }

        // Re-open db -> reconcile_startup_session should run automatically
        let conn2 = init_db(&path).expect("reopen db");
        let recovered_session = get_active_session(&conn2).expect("session");
        assert_eq!(recovered_session.mode, "idle");
        assert!(!recovered_session.enforcement_active);

        let blocks = list_study_blocks(&conn2, "2026-12-13").expect("blocks");
        assert_eq!(blocks.len(), 1);
        assert_eq!(blocks[0].status, "completed");
        assert!(blocks[0].actual_minutes >= 30);

        drop(conn2);
        let _ = std::fs::remove_file(path);
    }

    #[test]
    fn test_bedtime_cutoff_is_in_future() {
        let cutoff = compute_bedtime_cutoff("23:30");
        assert!(cutoff > Utc::now() - Duration::seconds(5));
    }
}
