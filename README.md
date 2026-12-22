# lockd.

**Become who you promised.**

A native Windows desktop study lockdown environment built with **Tauri v2**, **Rust**, **React**, **TypeScript**, **Tailwind CSS**, **Motion**, **Lucide**, **SQLite (`rusqlite`)**, and optional **Supabase** synchronization.

---

## Running the Application

```powershell
cd C:\Users\Manik\.gemini\antigravity\scratch\lockd
npm install
npm run tauri dev
```

For a release Windows installer / executable:

```powershell
npm run tauri build
```

---

## Implemented Native Capabilities (Windows)

- **Local Persistence (`src-tauri/src/db.rs`)**: Bundled SQLite database (`%APPDATA%\app.lockd.desktop\lockd.db`) storing profile, subjects, chapters, daily timeline blocks, restricted app rules, temporary grants, and measured distraction attempts.
- **Native Win32 App Restrictions (`src-tauri/src/windows_restrict.rs`)**: During active lockdown, polls foreground window & running processes (`GetForegroundWindow`, `QueryFullProcessImageNameW`, `CreateToolhelp32Snapshot`) and enforces user-configured rules across browsers, social media, games, entertainment, other AI platforms, and calendar utilities:
  - *Redirect & Minimize (Default)*: Minimizes distracting windows and restores focus to `lockd.`, logging verified distraction attempts to SQLite.
  - *Strict Terminate*: Terminates blocked non-system user processes.
  - Never touches critical OS services, Task Manager, or Windows accessibility tools.
- **Official ChatGPT Desktop Access (`src-tauri/src/chatgpt.rs`)**: Detects `OpenAI.ChatGPT-Desktop`, keeps `ChatGPT Classic.exe` permanently permitted during lockdown, launches via `chatgpt://`, and copies structured study session / temporary access / early completion verification prompts to the clipboard.
- **Automatic Transitions & Safe Recovery**:
  - Automatic bedtime cutoff ends lockdown and credits completed elapsed minutes.
  - Crash/restart reconciliation cleans up stale enforcement states on startup.
  - Safe Recovery is always available without AI approval.

## Architecture & Honest Scope Boundaries

- **Standard User Context**: Win32 user-space monitoring does not modify OS security protections or act as a kernel/MDM kiosk driver.
- **ChatGPT Desktop Limitations**: OpenAI's Windows Store app does not expose a third-party IPC API for silent prompt injection or automated authorization callbacks; `lockd.` provides honest clipboard context handoff and user-authorized, time-boxed temporary access enforcement.
- **Android & iPad Companions (Planned)**: Schema and sync contract prepared in `supabase/schema.sql` and `docs/ARCHITECTURE.md` for future Kotlin (`UsageStatsManager` / `DevicePolicyManager`) and SwiftUI (`FamilyControls`, `ManagedSettings`, `DeviceActivity`) native apps.
