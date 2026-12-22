use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExamInfo {
    pub id: String,
    pub name: String,
    pub date: String,
    pub target_score: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceEntry {
    pub id: String,
    pub name: String,
    pub platform: String, // "windows" | "android" | "ipad"
    pub status: String,   // "active" | "planned"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserProfile {
    pub id: String,
    pub nickname: String,
    pub academic_level: String,
    pub upcoming_exams: Vec<ExamInfo>,
    pub academic_targets: Vec<String>,
    pub dream_universities: Vec<String>,
    pub career_ambitions: String,
    pub bedtime: String, // "HH:MM" 24-hour
    pub connected_devices: Vec<DeviceEntry>,
    pub onboarding_completed: bool,
    pub enforcement_mode: String, // "minimize" | "terminate"
    pub notifications_enabled: bool,
    pub reduce_motion: bool,
    pub high_contrast_timers: bool,
    pub supabase_url: String,
    pub supabase_anon_key: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Subject {
    pub id: String,
    pub name: String,
    pub accent: String, // "purple" | "copper" | "plum" | "slate"
    pub exam_name: String,
    pub exam_date: String,
    pub target_hours: f64,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Chapter {
    pub id: String,
    pub subject_id: String,
    pub title: String,
    pub status: String, // "not_started" | "in_progress" | "completed" | "revision_required"
    pub notes: String,
    pub estimated_minutes: i64,
    pub completed_at: Option<String>,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StudyBlock {
    pub id: String,
    pub schedule_date: String, // YYYY-MM-DD
    pub block_type: String,    // "study" | "break"
    pub subject_id: Option<String>,
    pub chapter_id: Option<String>,
    pub subject_name: String,
    pub chapter_title: String,
    pub objective: String,
    pub start_minutes: i64, // minutes from midnight (0..1440)
    pub end_minutes: i64,
    pub status: String, // "planned" | "committed" | "active" | "completed" | "missed" | "skipped"
    pub actual_minutes: i64,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActiveSession {
    pub mode: String, // "idle" | "lockdown" | "break"
    pub active_block_id: Option<String>,
    pub is_instant: bool,
    pub subject_name: String,
    pub chapter_title: String,
    pub objective: String,
    pub started_at: String,
    pub ends_at: String,
    pub next_block_id: Option<String>,
    pub next_break_label: String,
    pub bedtime_cutoff_at: String,
    pub enforcement_active: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RestrictedAppRule {
    pub id: String,
    pub process_name: String, // lowercase exe name e.g. "chrome.exe"
    pub display_name: String,
    pub category: String, // "browsers" | "social" | "games" | "entertainment" | "other_ai" | "calendar" | "custom"
    pub enabled: bool,
    pub strict_terminate: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TemporaryAccessGrant {
    pub id: String,
    pub process_name: String,
    pub display_name: String,
    pub reason: String,
    pub outcome: String, // "approved" | "deferred" | "rejected"
    pub granted_at: String,
    pub expires_at: String,
    pub revoked_early: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DistractionAttempt {
    pub id: String,
    pub session_block_id: Option<String>,
    pub process_name: String,
    pub app_label: String,
    pub category: String,
    pub action_taken: String,
    pub occurred_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunningAppInfo {
    pub process_name: String,
    pub window_title: String,
    pub pid: u32,
    pub is_essential: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatGptStatus {
    pub desktop_installed: bool,
    pub package_family_name: String,
    pub protocol_uri: String,
    pub integration_honest_note: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyBarPoint {
    pub date: String,
    pub label: String,
    pub scheduled_minutes: i64,
    pub completed_minutes: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubjectStat {
    pub subject_name: String,
    pub completed_minutes: i64,
    pub scheduled_minutes: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InsightsSummary {
    pub scheduled_minutes_today: i64,
    pub completed_minutes_today: i64,
    pub remaining_minutes_today: i64,
    pub total_completed_minutes_7d: i64,
    pub total_scheduled_minutes_7d: i64,
    pub session_completion_rate: f64,
    pub consistency_days_7d: i64,
    pub chapters_not_started: i64,
    pub chapters_in_progress: i64,
    pub chapters_completed: i64,
    pub chapters_revision: i64,
    pub measured_distractions_7d: i64,
    pub weekly_bars: Vec<DailyBarPoint>,
    pub subject_distribution: Vec<SubjectStat>,
    pub recent_distractions: Vec<DistractionAttempt>,
}
