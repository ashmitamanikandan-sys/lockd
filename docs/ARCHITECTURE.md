# lockd. — Platform Capabilities, Restrictions & Cross-Device Architecture

## 1. Windows Native Restriction Assessment

### What IS natively supported and implemented in lockd. (Standard User Context)
1. **Active Process & Foreground Window Enforcement (Win32 API via `windows` crate)**:
   - Polls foreground window (`GetForegroundWindow` -> `GetWindowThreadProcessId` -> `OpenProcess` + `QueryFullProcessImageNameW`) and running user processes (`CreateToolhelp32Snapshot`).
   - Enforces a user-authorized **Restricted Apps Policy** across categories:
     - Browsers (`chrome.exe`, `msedge.exe`, `firefox.exe`, `brave.exe`, `opera.exe`, `arc.exe`, `vivaldi.exe`)
     - Social Media & Messaging (`discord.exe`, `slack.exe`, `telegram.exe`, `whatsapp.exe`, `instagram`, etc.)
     - Games & Launchers (`steam.exe`, `epicgameslauncher.exe`, `riotclientservices.exe`, `xboxapp`, etc.)
     - Entertainment (`spotify.exe`, `vlc.exe`, `netflix`, `primevideo`, etc.)
     - Other AI Platforms (`claude.exe`, `perplexity`, `copilot`, etc.)
     - Calendar & Distracting Utilities (`olk.exe`, `hxcalendarappimm.exe`, etc.)
   - **Two Enforcement Modes (User-Configurable)**:
     - *Redirect & Minimize (Default)*: Minimizes (`ShowWindow(SW_MINIMIZE)`) any restricted foreground window and restores focus to `lockd.`, while logging a verified distraction attempt in SQLite.
     - *Strict Terminate*: Calls `TerminateProcess` on explicit user-blocked non-system executables (excluding OS-critical binaries, accessibility tools, essential communication, and `ChatGPT Classic.exe`).
2. **Smart Focus-Yielding Lockdown Window**:
   - Full-screen borderless lockdown (`set_fullscreen(true)`) with intelligent `always_on_top` management.
   - Automatically yields top-most z-order when the user opens the official **ChatGPT** desktop app, an approved **Temporary Access** window, or **Essential Communication / Accessibility** tools—while keeping the study timer running and continuing to block unapproved apps.
3. **Safe Recovery & Automatic Failsafes**:
   - Never disables Windows Defender, UAC, Task Manager, or critical system processes (`explorer.exe`, `dwm.exe`, `csrss.exe`, `lsass.exe`, `svchost.exe`, `System32` binaries).
   - Never blocks Windows Accessibility (`Narrator.exe`, `Magnify.exe`, `osk.exe`) or emergency exit.
   - Automatically terminates lockdown at configured **Bedtime** and reconciles interrupted sessions cleanly on relaunch.

### What is NOT claimed or requires Enterprise/Elevated OS Configuration
- **Not a kernel driver or MDM kiosk**: A standard Win32 user-space desktop app cannot prevent a determined user from opening Task Manager (`Ctrl+Shift+Esc`) or killing `lockd.exe`.
- **Browser URL filtering without closing browsers**: Because browsers are restricted as whole applications during lockdown, distracting sites are blocked by restricting browsers themselves. Per-domain hosts-file blocking requires UAC elevation (`Administrator`), which is intentionally avoided by default to keep restrictions safe, transparent, and reversible.
- **System-wide Notification Suppression**: Windows Focus Assist / Do Not Disturb does not expose a stable public Win32 API for third-party apps to toggle programmatically on Windows 11; lockd. remains silent itself and surfaces a one-click prompt to Windows Focus settings where desired.

---

## 2. Official ChatGPT Desktop Integration Assessment

Verified against the installed Windows Store package on this machine (`OpenAI.ChatGPT-Desktop_1.2026.190.0_x64__2p2nqsd0c76g0`):

### Verified Supported Mechanisms
- **Official Protocol Handler**: `chatgpt://` (`<uap:Protocol Name="chatgpt" />`)
- **Official Execution Alias**: `chatgpt-classic.exe`
- **Official AppUserModelID**: `OpenAI.ChatGPT-Desktop_2p2nqsd0c76g0!ChatGPT` (`app\ChatGPT Classic.exe`)
- **Allowlisting**: `ChatGPT Classic.exe` is permanently allowlisted in the Rust enforcement engine so it stays usable while browsers and other AI clients remain restricted.

### Verified Limitations (Unsupported by OpenAI Desktop App)
- `ChatGPT Classic` does **not** expose a public local IPC API, COM interface, or deep-link query-submission protocol that allows third-party apps to silently inject system instructions, read private conversations, or receive programmatic `Approved / Deferred / Rejected` authorization callbacks.
- Therefore, `lockd.` does **not** fabricate an integration or claim ChatGPT controls Windows process permissions.

### Honest, User-Authorized Implementation
1. **Launch & Focus**: `Ask ChatGPT` launches/focuses the native `ChatGPT Classic` desktop app via `chatgpt://` (with AUMID fallback `shell:AppsFolder\OpenAI.ChatGPT-Desktop_2p2nqsd0c76g0!ChatGPT`) and yields lockdown z-order while keeping the timer active.
2. **One-Click Study Context Clipboard Briefing**: Clicking `Ask ChatGPT` copies a clean, structured session context prompt (subject, chapter, academic objective, remaining duration, upcoming exam, and a gentle instruction to defer off-topic questions until the next break) so the user can paste (`Ctrl+V`) straight into their official ChatGPT thread.
3. **Temporary Access & Early Completion Accountability**:
   - *Temporary Access*: Users can request time-boxed access (e.g., 5–15 min) to a specific app (e.g., Chrome for past papers), optionally copying an academic justification check prompt for ChatGPT, then confirming their time-boxed grant inside `lockd.`. Rust enforces automatic expiry and re-locks the app when the timer hits zero.
   - *Early Completion*: Clicking `Complete Chapter Early` copies a 2–3 question verification prompt tailored to the active subject/chapter to clipboard and opens ChatGPT so the user can test their understanding before marking the chapter complete in `lockd.`. Rest, illness, emergency access, and accessibility never depend on AI approval.

---

## 3. Cross-Device Architecture (Future Android & iPad Support)

- **Shared Domain & Sync Contract (`src/shared/syncContract.ts`)**:
  - Normalized entities (`Profile`, `Subject`, `Chapter`, `StudyBlock`, `SessionLog`, `DistractionAttempt`, `TemporaryAccessGrant`, `DeviceRegistration`) designed for bidirectional sync via Supabase (`PostgreSQL` + Row-Level Security + Realtime) with offline-first local SQLite truth on each device.
- **Android Companion (Future)**:
  - Native Kotlin app using Android `UsageStatsManager` + user-authorized `AccessibilityService` / `DevicePolicyManager` (or Digital Wellbeing / Family Link style app-shielding with explicit owner consent), retaining access to Phone Dialer, SMS/OTP notifications, Emergency calls, and official `com.openai.chatgpt`.
- **iPad Companion (Future)**:
  - Native Swift/SwiftUI app using Apple `FamilyControls` (`AuthorizationCenter`), `ManagedSettings` (`ManagedSettingsStore.shield.applications`), and `DeviceActivity` (`DeviceActivitySchedule`) — shielding distracting apps while keeping ChatGPT and essential system utilities permitted.
