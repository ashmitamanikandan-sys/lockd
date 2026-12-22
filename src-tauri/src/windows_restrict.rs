use crate::models::{RestrictedAppRule, RunningAppInfo, TemporaryAccessGrant};
use std::collections::HashSet;

const ESSENTIAL_PROCESSES: &[&str] = &[
    "lockd.exe",
    "chatgpt classic.exe",
    "chatgpt.exe",
    "explorer.exe",
    "dwm.exe",
    "csrss.exe",
    "lsass.exe",
    "services.exe",
    "winlogon.exe",
    "svchost.exe",
    "taskmgr.exe",
    "narrator.exe",
    "magnify.exe",
    "osk.exe",
    "sethc.exe",
    "phonelink.exe",
    "yourphone.exe",
    "shellexperiencehost.exe",
    "searchhost.exe",
    "textinputhost.exe",
    "applicationframehost.exe",
    "systemsettings.exe",
    "startmenuexperiencehost.exe",
    "lockapp.exe",
    "runtimebroker.exe",
];

pub fn is_essential_process(process_name_lower: &str, full_path_lower: &str) -> bool {
    if ESSENTIAL_PROCESSES.contains(&process_name_lower) {
        return true;
    }
    if process_name_lower.contains("chatgpt") {
        return true;
    }
    if full_path_lower.contains("\\windows\\system32\\")
        || full_path_lower.contains("\\windows\\syswow64\\")
    {
        return true;
    }
    false
}

#[derive(Debug, Clone)]
pub struct EnforcementHit {
    pub process_name: String,
    pub display_name: String,
    pub category: String,
    pub action_taken: String,
}

#[cfg(target_os = "windows")]
mod win_impl {
    use super::*;
    use std::path::Path;
    use windows::core::PWSTR;
    use windows::Win32::Foundation::{CloseHandle, BOOL, HWND, LPARAM};
    use windows::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
        TH32CS_SNAPPROCESS,
    };
    use windows::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, TerminateProcess, PROCESS_NAME_WIN32,
        PROCESS_QUERY_LIMITED_INFORMATION, PROCESS_TERMINATE,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetForegroundWindow, GetWindowTextLengthW, GetWindowTextW,
        GetWindowThreadProcessId, IsWindowVisible, SetForegroundWindow, ShowWindow, SW_MINIMIZE,
        SW_RESTORE,
    };

    fn query_process_image(pid: u32) -> Option<(String, String)> {
        unsafe {
            let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid).ok()?;
            let mut buf = [0u16; 1024];
            let mut len = buf.len() as u32;
            let ok = QueryFullProcessImageNameW(
                handle,
                PROCESS_NAME_WIN32,
                PWSTR(buf.as_mut_ptr()),
                &mut len,
            )
            .is_ok();
            let _ = CloseHandle(handle);
            if !ok || len == 0 {
                return None;
            }
            let full_path = String::from_utf16_lossy(&buf[..len as usize]);
            let full_lower = full_path.to_lowercase();
            let exe_name = Path::new(&full_lower)
                .file_name()
                .and_then(|s| s.to_str())
                .unwrap_or("")
                .to_string();
            Some((exe_name, full_lower))
        }
    }

    pub fn get_foreground_process() -> Option<(HWND, u32, String, String)> {
        unsafe {
            let hwnd = GetForegroundWindow();
            if hwnd.0.is_null() {
                return None;
            }
            let mut pid: u32 = 0;
            GetWindowThreadProcessId(hwnd, Some(&mut pid));
            if pid == 0 {
                return None;
            }
            let (exe_name, full_path) = query_process_image(pid)?;
            Some((hwnd, pid, exe_name, full_path))
        }
    }

    pub fn enforce_tick(
        own_pid: u32,
        own_hwnd_raw: Option<isize>,
        rules: &[RestrictedAppRule],
        active_grants: &[TemporaryAccessGrant],
        global_mode: &str,
        yielding_to_permitted: bool,
    ) -> Option<EnforcementHit> {
        let granted_set: HashSet<String> = active_grants
            .iter()
            .filter(|g| g.outcome == "approved" && !g.revoked_early)
            .map(|g| g.process_name.to_lowercase())
            .collect();

        // 1. Check foreground window first (immediate redirect + minimize/terminate)
        if let Some((hwnd, pid, proc_lower, full_lower)) = get_foreground_process() {
            if pid != own_pid
                && !is_essential_process(&proc_lower, &full_lower)
                && !granted_set.contains(&proc_lower)
            {
                if let Some(rule) = rules
                    .iter()
                    .find(|r| r.enabled && r.process_name.to_lowercase() == proc_lower)
                {
                    let should_terminate = rule.strict_terminate || global_mode == "terminate";
                    let action_taken = if should_terminate {
                        if terminate_pid(pid) {
                            "terminated".to_string()
                        } else {
                            unsafe {
                                let _ = ShowWindow(hwnd, SW_MINIMIZE);
                            }
                            "minimized".to_string()
                        }
                    } else {
                        unsafe {
                            let _ = ShowWindow(hwnd, SW_MINIMIZE);
                        }
                        "minimized".to_string()
                    };

                    if !yielding_to_permitted {
                        if let Some(raw) = own_hwnd_raw {
                            let own_hwnd = HWND(raw as *mut core::ffi::c_void);
                            unsafe {
                                let _ = ShowWindow(own_hwnd, SW_RESTORE);
                                let _ = SetForegroundWindow(own_hwnd);
                            }
                        }
                    }

                    return Some(EnforcementHit {
                        process_name: rule.process_name.clone(),
                        display_name: rule.display_name.clone(),
                        category: rule.category.clone(),
                        action_taken,
                    });
                }
            }
        }

        // 2. For strict_terminate rules, also scan background processes so games/launchers cannot linger
        let strict_rules: Vec<&RestrictedAppRule> = rules
            .iter()
            .filter(|r| {
                r.enabled
                    && (r.strict_terminate || global_mode == "terminate")
                    && !granted_set.contains(&r.process_name.to_lowercase())
            })
            .collect();

        if strict_rules.is_empty() {
            return None;
        }

        unsafe {
            let snapshot = match CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) {
                Ok(h) => h,
                Err(_) => return None,
            };
            let mut entry = PROCESSENTRY32W::default();
            entry.dwSize = std::mem::size_of::<PROCESSENTRY32W>() as u32;

            let mut hit: Option<EnforcementHit> = None;
            if Process32FirstW(snapshot, &mut entry).is_ok() {
                loop {
                    let pid = entry.th32ProcessID;
                    if pid != 0 && pid != own_pid {
                        let end = entry
                            .szExeFile
                            .iter()
                            .position(|&c| c == 0)
                            .unwrap_or(entry.szExeFile.len());
                        let exe_lower = String::from_utf16_lossy(&entry.szExeFile[..end]).to_lowercase();

                        if !is_essential_process(&exe_lower, "") && !granted_set.contains(&exe_lower)
                        {
                            if let Some(rule) = strict_rules
                                .iter()
                                .find(|r| r.process_name.to_lowercase() == exe_lower)
                            {
                                if terminate_pid(pid) {
                                    hit = Some(EnforcementHit {
                                        process_name: rule.process_name.clone(),
                                        display_name: rule.display_name.clone(),
                                        category: rule.category.clone(),
                                        action_taken: "terminated".to_string(),
                                    });
                                    break;
                                }
                            }
                        }
                    }
                    if Process32NextW(snapshot, &mut entry).is_err() {
                        break;
                    }
                }
            }
            let _ = CloseHandle(snapshot);
            hit
        }
    }

    fn terminate_pid(pid: u32) -> bool {
        unsafe {
            match OpenProcess(PROCESS_TERMINATE, false, pid) {
                Ok(handle) => {
                    let ok = TerminateProcess(handle, 1).is_ok();
                    let _ = CloseHandle(handle);
                    ok
                }
                Err(_) => false,
            }
        }
    }

    pub fn list_running_windowed_apps(own_pid: u32) -> Vec<RunningAppInfo> {
        struct EnumCtx {
            own_pid: u32,
            items: Vec<RunningAppInfo>,
            seen: HashSet<String>,
        }

        unsafe extern "system" fn enum_cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
            let ctx = &mut *(lparam.0 as *mut EnumCtx);
            if !IsWindowVisible(hwnd).as_bool() {
                return BOOL(1);
            }
            let title_len = GetWindowTextLengthW(hwnd);
            if title_len <= 0 {
                return BOOL(1);
            }
            let mut pid: u32 = 0;
            GetWindowThreadProcessId(hwnd, Some(&mut pid));
            if pid == 0 || pid == ctx.own_pid {
                return BOOL(1);
            }
            let mut buf = vec![0u16; (title_len as usize) + 1];
            let read_len = GetWindowTextW(hwnd, &mut buf);
            if read_len <= 0 {
                return BOOL(1);
            }
            let title = String::from_utf16_lossy(&buf[..read_len as usize]);
            if let Some((exe_name, full_lower)) = query_process_image(pid) {
                if !exe_name.is_empty() && !ctx.seen.contains(&exe_name) {
                    ctx.seen.insert(exe_name.clone());
                    let essential = is_essential_process(&exe_name, &full_lower);
                    ctx.items.push(RunningAppInfo {
                        process_name: exe_name,
                        window_title: title,
                        pid,
                        is_essential: essential,
                    });
                }
            }
            BOOL(1)
        }

        let mut ctx = EnumCtx {
            own_pid,
            items: Vec::new(),
            seen: HashSet::new(),
        };
        unsafe {
            let _ = EnumWindows(
                Some(enum_cb),
                LPARAM(&mut ctx as *mut EnumCtx as isize),
            );
        }
        ctx.items.sort_by(|a, b| a.process_name.cmp(&b.process_name));
        ctx.items
    }
}

#[cfg(target_os = "windows")]
pub use win_impl::{enforce_tick, get_foreground_process, list_running_windowed_apps};

#[cfg(not(target_os = "windows"))]
pub fn enforce_tick(
    _own_pid: u32,
    _own_hwnd_raw: Option<isize>,
    _rules: &[RestrictedAppRule],
    _active_grants: &[TemporaryAccessGrant],
    _global_mode: &str,
    _yielding_to_permitted: bool,
) -> Option<EnforcementHit> {
    None
}

#[cfg(not(target_os = "windows"))]
pub fn list_running_windowed_apps(_own_pid: u32) -> Vec<RunningAppInfo> {
    Vec::new()
}
