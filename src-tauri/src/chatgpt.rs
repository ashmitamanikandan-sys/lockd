use crate::models::ChatGptStatus;
use std::process::Command;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

const CHATGPT_AUMID: &str = "OpenAI.ChatGPT-Desktop_2p2nqsd0c76g0!ChatGPT";

pub fn detect_chatgpt_desktop() -> ChatGptStatus {
    #[cfg(target_os = "windows")]
    {
        let output = Command::new("powershell")
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-Command",
                "(Get-AppxPackage OpenAI.ChatGPT-Desktop -ErrorAction SilentlyContinue).PackageFamilyName",
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .output();

        let family = match output {
            Ok(out) => String::from_utf8_lossy(&out.stdout).trim().to_string(),
            Err(_) => String::new(),
        };

        let installed = !family.is_empty();
        return ChatGptStatus {
            desktop_installed: installed,
            package_family_name: if installed {
                family
            } else {
                "Not detected".into()
            },
            protocol_uri: "chatgpt://".into(),
            integration_honest_note: if installed {
                "Official ChatGPT Classic Desktop detected via Windows Store package. lockd. launches ChatGPT natively via chatgpt:// and copies your active study session briefing to the clipboard for seamless pasting. OpenAI's desktop app does not expose a third-party IPC API for silent prompt injection or automated permission callbacks.".into()
            } else {
                "Official ChatGPT Desktop app was not detected on this Windows account. Install ChatGPT from the Microsoft Store for native lockdown access without unlocking browsers.".into()
            },
        };
    }

    #[cfg(not(target_os = "windows"))]
    {
        ChatGptStatus {
            desktop_installed: false,
            package_family_name: "Unsupported OS".into(),
            protocol_uri: "chatgpt://".into(),
            integration_honest_note: "Windows Desktop integration only active on Windows.".into(),
        }
    }
}

pub fn launch_chatgpt_desktop() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        // Prefer official chatgpt:// protocol first
        let proto_res = Command::new("cmd")
            .args(["/C", "start", "", "chatgpt://"])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn();

        if proto_res.is_ok() {
            return Ok("chatgpt://".into());
        }

        // Fallback to Windows Store AUMID shell launch
        let shell_arg = format!("shell:AppsFolder\\{}", CHATGPT_AUMID);
        Command::new("explorer.exe")
            .arg(shell_arg)
            .spawn()
            .map_err(|e| format!("Failed to launch official ChatGPT Desktop: {}", e))?;

        Ok("shell:AppsFolder".into())
    }

    #[cfg(not(target_os = "windows"))]
    {
        Err("ChatGPT Windows desktop launcher is only available on Windows".into())
    }
}
