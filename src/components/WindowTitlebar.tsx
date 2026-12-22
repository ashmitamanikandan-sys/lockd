import React from 'react';
import { Minus, Square, X } from 'lucide-react';
import { api, isTauriEnv } from '../services/api';
import { SessionMode } from '../types/lockd';

interface WindowTitlebarProps {
  mode: SessionMode;
  activeSubject?: string;
}

export const WindowTitlebar: React.FC<WindowTitlebarProps> = ({ mode, activeSubject }) => {
  const isLocked = mode === 'lockdown';
  const isBreak = mode === 'break';

  const statusLabel =
    isLocked && activeSubject
      ? `locked in · ${activeSubject}`
      : isLocked
      ? 'locked in'
      : isBreak
      ? 'break · restrictions released'
      : 'observatory';

  return (
    <header
      data-tauri-drag-region={!isLocked ? true : undefined}
      className="relative z-40 flex h-11 w-full select-none items-center justify-between px-6"
    >
      <div
        data-tauri-drag-region={!isLocked ? true : undefined}
        className="flex items-center gap-3"
      >
        <span className="wordmark text-[21px] leading-none text-[#F7F7FA]">lockd.</span>
        <span className="flex items-center gap-2 text-[10.5px] uppercase tracking-[0.2em] text-[#8C919B]">
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full ${
              isLocked
                ? 'bg-[#DFC9A6] shadow-[0_0_10px_rgba(223,201,166,0.9)]'
                : isBreak
                ? 'bg-[#86A8AA] shadow-[0_0_10px_rgba(134,168,170,0.85)]'
                : 'bg-[#666B75]'
            }`}
          />
          {statusLabel}
        </span>
      </div>

      {!isLocked && isTauriEnv() && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => api.windowControl('minimize')}
            title="Minimize"
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#8C919B] transition hover:bg-white/[0.06] hover:text-[#F7F7FA]"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => api.windowControl('toggle_maximize')}
            title="Maximize"
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#8C919B] transition hover:bg-white/[0.06] hover:text-[#F7F7FA]"
          >
            <Square className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => api.windowControl('close')}
            title="Close"
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#8C919B] transition hover:bg-white/[0.08] hover:text-[#F7F7FA]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </header>
  );
};
