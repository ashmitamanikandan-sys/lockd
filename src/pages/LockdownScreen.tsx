import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Coffee,
  KeyRound,
  LifeBuoy,
  MessageSquare,
  ShieldAlert,
  X,
} from 'lucide-react';
import { OpticalStarNode } from '../components/OpticalStarNode';
import {
  buildAskChatGptBriefing,
  buildEarlyCompletionCheckPrompt,
  buildTemporaryAccessPrompt,
} from '../services/chatgptContext';
import { buildPersonalizedQuotes, getBreakCongratulation } from '../services/motivation';
import { api, copyToClipboard } from '../services/api';
import {
  ActiveSession,
  DistractionAttempt,
  RestrictedAppRule,
  TemporaryAccessGrant,
  UserProfile,
} from '../types/lockd';

interface LockdownScreenProps {
  session: ActiveSession;
  profile: UserProfile;
  remainingDailyMinutes: number;
  restrictedApps: RestrictedAppRule[];
  activeGrants: TemporaryAccessGrant[];
  latestBlockedAttempt: DistractionAttempt | null;
  oneMinuteWarning: boolean;
  onEndSession: (markCompleted: boolean) => Promise<void>;
  onStartBreakOrComplete: () => Promise<void>;
  onResumeNextScheduled: () => Promise<void>;
  onRefreshGrants: () => Promise<void>;
  onMarkChapterCompleted: (chapterTitle: string) => Promise<void>;
}

function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(
      secs
    ).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

const CountdownDigit: React.FC<{ char: string; reduceMotion?: boolean }> = ({
  char,
  reduceMotion,
}) => {
  if (char === ':') {
    return (
      <span className="inline-flex w-[0.26em] justify-center font-light text-[#DFC9A6]/75">
        :
      </span>
    );
  }
  return (
    <span className="relative inline-flex h-[1.06em] w-[0.58em] items-center justify-center overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={char}
          initial={reduceMotion ? { opacity: 1 } : { y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { y: -14, opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block"
        >
          {char}
        </motion.span>
      </AnimatePresence>
    </span>
  );
};

export const LockdownScreen: React.FC<LockdownScreenProps> = ({
  session,
  profile,
  remainingDailyMinutes,
  restrictedApps,
  activeGrants,
  latestBlockedAttempt,
  oneMinuteWarning,
  onEndSession,
  onStartBreakOrComplete,
  onResumeNextScheduled,
  onRefreshGrants,
  onMarkChapterCompleted,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    const endMs = Date.parse(session.endsAt);
    return Number.isNaN(endMs) ? 0 : Math.max(0, Math.floor((endMs - Date.now()) / 1000));
  });
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [activationOverlay, setActivationOverlay] = useState(session.mode === 'lockdown');
  const [toast, setToast] = useState<string | null>(null);

  const [tempModalOpen, setTempModalOpen] = useState(false);
  const [earlyModalOpen, setEarlyModalOpen] = useState(false);
  const [recoveryModalOpen, setRecoveryModalOpen] = useState(false);

  const [reqApp, setReqApp] = useState(
    restrictedApps.find((r) => r.enabled)?.processName || 'chrome.exe'
  );
  const [reqReason, setReqReason] = useState('');
  const [reqDuration, setReqDuration] = useState(10);
  const [earlyNotesOpen, setEarlyNotesOpen] = useState(false);

  const isBreak = session.mode === 'break';

  const quotes = useMemo(
    () => buildPersonalizedQuotes(profile, session.chapterTitle, session.subjectName),
    [profile, session.chapterTitle, session.subjectName]
  );

  useEffect(() => {
    if (session.mode === 'lockdown' && !profile.reduceMotion) {
      setActivationOverlay(true);
      const t = window.setTimeout(() => setActivationOverlay(false), 1200);
      return () => window.clearTimeout(t);
    }
    setActivationOverlay(false);
  }, [session.mode, session.startedAt, profile.reduceMotion]);

  const totalDurationSeconds = useMemo(() => {
    const startMs = Date.parse(session.startedAt);
    const endMs = Date.parse(session.endsAt);
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) return 3600;
    return Math.max(60, Math.floor((endMs - startMs) / 1000));
  }, [session.startedAt, session.endsAt]);

  useEffect(() => {
    const update = () => {
      const endMs = Date.parse(session.endsAt);
      const bedtimeMs = Date.parse(session.bedtimeCutoffAt);
      const target =
        !Number.isNaN(bedtimeMs) && bedtimeMs < endMs ? bedtimeMs : endMs;
      const diff = Number.isNaN(target)
        ? 0
        : Math.max(0, Math.floor((target - Date.now()) / 1000));
      setSecondsLeft(diff);

      if (diff === 0) {
        if (session.mode === 'lockdown') {
          onStartBreakOrComplete();
        } else if (session.mode === 'break') {
          onResumeNextScheduled();
        }
      }
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [
    session.endsAt,
    session.bedtimeCutoffAt,
    session.mode,
    onStartBreakOrComplete,
    onResumeNextScheduled,
  ]);

  // Motivational quote fades smoothly every 5 minutes
  useEffect(() => {
    const id = window.setInterval(() => {
      setQuoteIdx((i) => (i + 1) % quotes.length);
    }, 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [quotes.length]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4500);
  };

  const handleAskChatGpt = async () => {
    const remainingMins = Math.ceil(secondsLeft / 60);
    const briefing = buildAskChatGptBriefing(session, profile, remainingMins);
    await copyToClipboard(briefing);
    try {
      await api.openChatGptSession();
      showToast('Study session context copied · Official ChatGPT opened.');
    } catch {
      showToast('Study session context copied to clipboard.');
    }
  };

  const handleCopyTempPrompt = async () => {
    const selectedRule = restrictedApps.find((r) => r.processName === reqApp);
    const prompt = buildTemporaryAccessPrompt(
      session,
      selectedRule?.displayName || reqApp,
      reqReason || 'Downloading academic reference materials',
      reqDuration
    );
    await copyToClipboard(prompt);
    try {
      await api.openChatGptSession();
      showToast('Evaluation prompt copied · Paste in ChatGPT.');
    } catch {
      showToast('Evaluation prompt copied to clipboard.');
    }
  };

  const handleGrantOutcome = async (outcome: 'approved' | 'deferred' | 'rejected') => {
    const selectedRule = restrictedApps.find((r) => r.processName === reqApp);
    await api.requestTemporaryAccess({
      processName: reqApp,
      displayName: selectedRule?.displayName || reqApp,
      reason: reqReason.trim() || 'Academic lookup',
      durationMinutes: reqDuration,
      outcome,
    });
    await onRefreshGrants();
    setTempModalOpen(false);
    setReqReason('');

    if (outcome === 'approved') {
      showToast(
        `Temporary ${reqDuration}m access granted to ${
          selectedRule?.displayName || reqApp
        }. Auto-locks when timer ends.`
      );
    } else if (outcome === 'deferred') {
      showToast('Deferred until current academic objective is complete.');
    } else {
      showToast('Deferred until your next scheduled break.');
    }
  };

  const handleStartEarlyCheck = async () => {
    const prompt = buildEarlyCompletionCheckPrompt(session);
    await copyToClipboard(prompt);
    setEarlyNotesOpen(true);
    try {
      await api.openChatGptSession();
      showToast('Verification prompt copied · Answer ChatGPT’s questions, then confirm.');
    } catch {
      showToast('Verification prompt copied to clipboard.');
    }
  };

  const progress = Math.max(0, Math.min(1, 1 - secondsLeft / totalDurationSeconds));
  const orbitR = 204;
  const orbitCirc = 2 * Math.PI * orbitR;
  const orbitOffset = orbitCirc * (1 - progress);
  const progressTip = polarToCartesian(220, 220, orbitR, progress * 360);

  const remainingHoursFormatted = `${(
    Math.max(remainingDailyMinutes, Math.ceil(secondsLeft / 60)) / 60
  ).toFixed(1)}h`;

  return (
    <div className="relative z-20 flex h-full w-full flex-col justify-between px-10 pb-10 pt-4 select-none">
      {/* Slow cinematic activation transition */}
      <AnimatePresence>
        {activationOverlay && (
          <motion.div
            initial={{ opacity: 0.96 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#020204]"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1.04, opacity: [0, 1, 0] }}
              transition={{ duration: 1.1 }}
              className="flex flex-col items-center"
            >
              <OpticalStarNode size={28} variant="bright" className="mb-4" />
              <span className="text-[11px] uppercase tracking-[0.38em] text-[#DFC9A6]">
                Lockdown Engaged
              </span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Peripheral Session Telemetry */}
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[10.5px] uppercase tracking-[0.22em]">
            {isBreak ? (
              <span className="flex items-center gap-2 text-[#86A8AA]">
                <Coffee className="h-3.5 w-3.5" />
                Break Mode · Restrictions Released
              </span>
            ) : (
              <span className="flex items-center gap-2 text-[#DFC9A6]">
                <OpticalStarNode size={12} variant="champagne" />
                {session.subjectName}
              </span>
            )}
          </div>
          <p className="text-sm font-light text-[#F7F7FA]">
            {session.chapterTitle || 'Deep Study Block'}
          </p>
          {session.objective && (
            <p className="max-w-md text-xs font-light text-[#8C919B]">{session.objective}</p>
          )}
        </div>

        <div className="flex items-center gap-6 text-right text-xs">
          <div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-[#666B75]">
              {isBreak ? 'Resumption' : 'Next Break'}
            </div>
            <div className="mt-0.5 tabular-nums text-[#F7F7FA]">
              {session.nextBreakLabel || 'End of session'}
            </div>
          </div>
          {!isBreak && (
            <div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#666B75]">
                Remaining Today
              </div>
              <div className="mt-0.5 tabular-nums text-[#DFC9A6]">
                {remainingHoursFormatted}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Center: Monumental Countdown inside Precision Orbital Progress Ring */}
      <div className="relative mx-auto flex flex-col items-center justify-center text-center">
        <div className="relative flex h-[350px] w-[350px] xl:h-[420px] xl:w-[420px] items-center justify-center">
          <svg
            viewBox="0 0 440 440"
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          >
            <defs>
              <linearGradient id="lock-orbit-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={isBreak ? '#86A8AA' : '#DFC9A6'} />
                <stop offset="100%" stopColor="#F7F7FA" />
              </linearGradient>
            </defs>

            {/* Hairline baseline orbit */}
            <circle
              cx="220"
              cy="220"
              r={orbitR}
              fill="none"
              stroke="rgba(226, 232, 240, 0.08)"
              strokeWidth="1"
            />
            <circle
              cx="220"
              cy="220"
              r={orbitR - 18}
              fill="none"
              stroke="rgba(226, 232, 240, 0.045)"
              strokeWidth="0.75"
              strokeDasharray="2 7"
            />

            {/* Elapsed orbital progress arc */}
            <circle
              cx="220"
              cy="220"
              r={orbitR}
              fill="none"
              stroke="url(#lock-orbit-grad)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray={orbitCirc}
              strokeDashoffset={orbitOffset}
              transform="rotate(-90 220 220)"
              className="transition-all duration-1000"
            />

            {/* Luminous star focal tip on orbital progress */}
            <g transform={`translate(${progressTip.x - 9}, ${progressTip.y - 9})`}>
              <OpticalStarNode size={18} variant={isBreak ? 'teal' : 'bright'} />
            </g>
          </svg>

          <div className="relative z-10 flex flex-col items-center">
            {isBreak && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-3 max-w-xs text-xs font-light text-[#DFC9A6]"
              >
                {getBreakCongratulation(profile, session.subjectName)}
              </motion.div>
            )}

            {isBreak && oneMinuteWarning && (
              <div className="mb-2 rounded-full border border-[#DFC9A6]/45 px-3.5 py-1 text-[10px] uppercase tracking-[0.2em] text-[#F2E5CE]">
                One minute before next session
              </div>
            )}

            <div
              className={`tabular-clock flex items-center font-light leading-none ${
                profile.highContrastTimers ? 'text-white' : 'text-[#F7F7FA]'
              } ${secondsLeft >= 3600 ? 'text-[66px] xl:text-[80px]' : 'text-[82px] xl:text-[100px]'}`}
            >
              {formatCountdown(secondsLeft)
                .split('')
                .map((ch, idx) => (
                  <CountdownDigit
                    key={idx}
                    char={ch}
                    reduceMotion={profile.reduceMotion}
                  />
                ))}
            </div>

            <div className="mt-5 h-10 max-w-xs">
              <AnimatePresence mode="wait">
                <motion.p
                  key={quoteIdx}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: profile.reduceMotion ? 0.1 : 1.4 }}
                  className="text-[12px] font-light leading-relaxed text-[#8C919B]"
                >
                  “{quotes[quoteIdx]}”
                </motion.p>
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Active Temporary Grants */}
        {!isBreak && activeGrants.length > 0 && (
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {activeGrants.map((g) => (
              <div
                key={g.id}
                className="smoked-glass flex items-center gap-2.5 rounded-full px-4 py-1.5 text-[11px] text-[#F7F7FA]"
              >
                <Clock className="h-3 w-3 text-[#DFC9A6]" />
                <span>
                  Temp Access: <strong>{g.displayName}</strong>
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await api.revokeTemporaryGrant(g.id);
                    await onRefreshGrants();
                  }}
                  className="ml-1 text-[10.5px] text-[#8C919B] hover:text-[#F7F7FA]"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Peripheral Controls */}
      <div className="flex items-end justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setRecoveryModalOpen(true)}
            className="smoked-glass diffraction-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs text-[#8C919B] hover:text-[#F7F7FA]"
          >
            <LifeBuoy className="h-3.5 w-3.5" />
            <span>{isBreak ? 'End Break' : 'Safe Recovery'}</span>
          </button>

          {!isBreak && (
            <>
              <button
                type="button"
                onClick={() => setTempModalOpen(true)}
                className="smoked-glass diffraction-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs text-[#8C919B] hover:text-[#F7F7FA]"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Temporary Access</span>
              </button>

              <button
                type="button"
                onClick={() => setEarlyModalOpen(true)}
                className="smoked-glass diffraction-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs text-[#8C919B] hover:text-[#F7F7FA]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Finish Early</span>
              </button>
            </>
          )}

          {isBreak && session.nextBlockId && (
            <button
              type="button"
              onClick={onResumeNextScheduled}
              className="diffraction-btn rounded-full border border-[#DFC9A6]/40 bg-white/[0.06] px-4 py-2 text-xs font-medium text-[#F7F7FA]"
            >
              Resume Next Session
            </button>
          )}
        </div>

        <div className="hidden md:flex flex-col items-center">
          {toast ? (
            <div className="smoked-glass rounded-full px-4 py-1.5 text-[11.5px] text-[#F7F7FA]">
              {toast}
            </div>
          ) : latestBlockedAttempt && !isBreak ? (
            <div className="smoked-glass flex items-center gap-2 rounded-full border-[#DFC9A6]/30 px-3.5 py-1.5 text-[11px] text-[#8C919B]">
              <ShieldAlert className="h-3.5 w-3.5 text-[#DFC9A6]" />
              <span>
                Redirected from {latestBlockedAttempt.appLabel} ({latestBlockedAttempt.actionTaken})
              </span>
            </div>
          ) : null}
        </div>

        {/* Illuminated Optical ChatGPT Button */}
        <button
          type="button"
          onClick={handleAskChatGpt}
          className="smoked-glass diffraction-btn flex items-center gap-2.5 rounded-full border-[#DFC9A6]/40 px-4 py-2 text-xs font-medium text-[#F7F7FA]"
        >
          <OpticalStarNode size={16} variant="bright" />
          <span>Ask ChatGPT</span>
        </button>
      </div>

      {/* Temporary Access Accountability Modal */}
      {tempModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="smoked-glass-elevated w-full max-w-lg rounded-2xl p-6">
            <div className="flex items-start justify-between border-b border-white/[0.08] pb-3.5">
              <div>
                <p className="text-[10.5px] uppercase tracking-[0.2em] text-[#86A8AA]">
                  Academic Accountability
                </p>
                <h3 className="mt-1 text-base font-light text-[#F7F7FA]">
                  Request Temporary Application Access
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTempModalOpen(false)}
                className="text-[#8C919B] hover:text-[#F7F7FA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="mb-1 block text-[11px] text-[#8C919B]">
                    Application needed
                  </label>
                  <select
                    value={reqApp}
                    onChange={(e) => setReqApp(e.target.value)}
                    className="lockd-input w-full rounded-xl px-3 py-2.5 text-xs"
                  >
                    {restrictedApps.map((r) => (
                      <option key={r.id} value={r.processName} className="bg-[#0B0C0F]">
                        {r.displayName} ({r.processName})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#8C919B]">Minutes</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={reqDuration}
                    onChange={(e) => setReqDuration(Number(e.target.value) || 5)}
                    className="lockd-input w-full rounded-xl px-3 py-2.5 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-[#8C919B]">
                  Specific academic purpose
                </label>
                <input
                  type="text"
                  value={reqReason}
                  onChange={(e) => setReqReason(e.target.value)}
                  placeholder="e.g., Download 2024 past question paper PDF"
                  className="lockd-input w-full rounded-xl px-3.5 py-2.5 text-xs"
                />
              </div>

              <p className="text-[11.5px] leading-relaxed text-[#8C919B]">
                Copy the accountability prompt to ChatGPT to evaluate necessity, then record the decision below. Approved grants auto-expire after {reqDuration} minutes.
              </p>

              <button
                type="button"
                onClick={handleCopyTempPrompt}
                className="diffraction-btn flex w-full items-center justify-center gap-2 rounded-full border border-[#DFC9A6]/35 bg-white/[0.04] py-2.5 text-xs font-medium text-[#F7F7FA]"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#DFC9A6]" />
                Copy Evaluation Prompt & Open ChatGPT
              </button>

              <div className="grid grid-cols-3 gap-2 pt-2">
                <button
                  type="button"
                  disabled={!reqReason.trim()}
                  onClick={() => handleGrantOutcome('approved')}
                  className="rounded-full border border-white/[0.16] bg-white/[0.07] py-2 text-xs font-medium text-[#F7F7FA] hover:bg-white/[0.12] disabled:opacity-40"
                >
                  Approve ({reqDuration}m)
                </button>
                <button
                  type="button"
                  onClick={() => handleGrantOutcome('deferred')}
                  className="rounded-full border border-white/[0.09] py-2 text-xs text-[#8C919B] hover:text-[#F7F7FA]"
                >
                  Defer
                </button>
                <button
                  type="button"
                  onClick={() => handleGrantOutcome('rejected')}
                  className="rounded-full border border-white/[0.09] py-2 text-xs text-[#8C919B] hover:text-[#F7F7FA]"
                >
                  Reject to Break
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Early Completion Modal */}
      {earlyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="smoked-glass-elevated w-full max-w-md rounded-2xl p-6">
            <div className="flex items-start justify-between border-b border-white/[0.08] pb-3.5">
              <div>
                <p className="text-[10.5px] uppercase tracking-[0.2em] text-[#86A8AA]">
                  Mastery Verification
                </p>
                <h3 className="mt-1 text-base font-light text-[#F7F7FA]">
                  Verify chapter understanding first
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEarlyModalOpen(false)}
                className="text-[#8C919B] hover:text-[#F7F7FA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#8C919B]">
              Before marking{' '}
              <strong className="text-[#F7F7FA]">
                {session.chapterTitle || session.subjectName}
              </strong>{' '}
              complete early, let ChatGPT quiz you with 2–3 targeted academic questions.
            </p>

            <button
              type="button"
              onClick={handleStartEarlyCheck}
              className="diffraction-btn mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-[#DFC9A6]/40 bg-white/[0.05] py-2.5 text-xs font-medium text-[#F7F7FA]"
            >
              <ClipboardCheck className="h-3.5 w-3.5 text-[#DFC9A6]" />
              Copy 3-Question Check & Open ChatGPT
            </button>

            <div className="mt-5 flex items-center justify-between border-t border-white/[0.08] pt-4">
              <button
                type="button"
                onClick={() => setEarlyModalOpen(false)}
                className="text-xs text-[#8C919B] hover:text-[#F7F7FA]"
              >
                Keep Studying
              </button>
              <button
                type="button"
                onClick={async () => {
                  setEarlyModalOpen(false);
                  if (session.chapterTitle) {
                    await onMarkChapterCompleted(session.chapterTitle);
                  }
                  await onStartBreakOrComplete();
                }}
                className={`rounded-full border border-white/[0.16] px-4 py-2 text-xs font-medium text-[#F7F7FA] ${
                  earlyNotesOpen ? 'bg-white/[0.1]' : 'bg-white/[0.04]'
                }`}
              >
                Confirm Verified & Finish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Safe Recovery Modal */}
      {recoveryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="smoked-glass-elevated w-full max-w-md rounded-2xl p-6">
            <p className="text-[10.5px] uppercase tracking-[0.2em] text-[#8C919B]">
              Safe Recovery & Essential Access
            </p>
            <h3 className="mt-1 text-base font-light text-[#F7F7FA]">
              {isBreak ? 'Exit Break Mode' : 'Release Lockdown Immediately'}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#8C919B]">
              Rest, illness, emergency communication, and accessibility never depend on AI approval. Releasing lockdown restores all Windows applications and saves elapsed study minutes.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setRecoveryModalOpen(false)}
                className="px-4 py-2 text-xs text-[#8C919B] hover:text-[#F7F7FA]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setRecoveryModalOpen(false);
                  await onEndSession(isBreak);
                }}
                className="diffraction-btn rounded-full border border-white/[0.16] bg-white/[0.07] px-5 py-2 text-xs font-medium text-[#F7F7FA]"
              >
                Release & Return
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
