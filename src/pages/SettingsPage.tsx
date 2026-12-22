import React, { useState } from 'react';
import {
  Cloud,
  Laptop,
  Plus,
  RefreshCw,
  Shield,
  Smartphone,
  Tablet,
  Trash2,
} from 'lucide-react';
import { OpticalStarNode } from '../components/OpticalStarNode';
import { api } from '../services/api';
import { pushSnapshotToSupabase } from '../services/supabaseSync';
import {
  AppCategory,
  Chapter,
  ChatGptStatus,
  RestrictedAppRule,
  RunningAppInfo,
  StudyBlock,
  Subject,
  UserProfile,
} from '../types/lockd';

interface SettingsPageProps {
  profile: UserProfile;
  subjects: Subject[];
  chapters: Chapter[];
  todayBlocks: StudyBlock[];
  restrictedApps: RestrictedAppRule[];
  chatGptStatus: ChatGptStatus | null;
  onSaveProfile: (profile: UserProfile) => Promise<void>;
  onSaveRule: (rule: RestrictedAppRule) => Promise<void>;
  onDeleteRule: (ruleId: string) => Promise<void>;
  onRerunOnboarding: () => void;
}

const CATEGORIES: { id: AppCategory; label: string }[] = [
  { id: 'browsers', label: 'Browsers' },
  { id: 'social', label: 'Social & Messaging' },
  { id: 'games', label: 'Games & Launchers' },
  { id: 'entertainment', label: 'Entertainment' },
  { id: 'other_ai', label: 'Other AI Platforms' },
  { id: 'calendar', label: 'Calendar & Utilities' },
  { id: 'custom', label: 'Custom Rules' },
];

export const SettingsPage: React.FC<SettingsPageProps> = ({
  profile,
  subjects,
  chapters,
  todayBlocks,
  restrictedApps,
  chatGptStatus,
  onSaveProfile,
  onSaveRule,
  onDeleteRule,
  onRerunOnboarding,
}) => {
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [savedNotice, setSavedNotice] = useState('');
  const [syncMessage, setSyncMessage] = useState('');
  const [syncing, setSyncing] = useState(false);

  const [newExe, setNewExe] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newCategory, setNewCategory] = useState<AppCategory>('custom');
  const [runningApps, setRunningApps] = useState<RunningAppInfo[]>([]);

  const [examName, setExamName] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examScore, setExamScore] = useState('');

  const persist = async (next: UserProfile) => {
    setDraft(next);
    await onSaveProfile(next);
    setSavedNotice('Committed to local SQLite');
    window.setTimeout(() => setSavedNotice(''), 2200);
  };

  const handleLoadRunningApps = async () => {
    const apps = await api.listRunningApps();
    setRunningApps(apps.filter((a) => !a.isEssential));
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExe.trim()) return;
    const exe = newExe.trim().toLowerCase().endsWith('.exe')
      ? newExe.trim().toLowerCase()
      : `${newExe.trim().toLowerCase()}.exe`;
    await onSaveRule({
      id: '',
      processName: exe,
      displayName: newLabel.trim() || exe,
      category: newCategory,
      enabled: true,
      strictTerminate: draft.enforcementMode === 'terminate',
    });
    setNewExe('');
    setNewLabel('');
  };

  const handleSync = async () => {
    setSyncing(true);
    const res = await pushSnapshotToSupabase(draft, subjects, chapters, todayBlocks);
    setSyncMessage(res.message);
    setSyncing(false);
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-[1100px] flex-col gap-8 overflow-y-auto px-10 pb-32 pt-2">
      <div className="flex items-end justify-between border-b border-white/[0.08] pb-4">
        <div>
          <p className="text-[10.5px] uppercase tracking-[0.24em] text-[#86A8AA]">
            System Calibration
          </p>
          <h1 className="mt-1 text-2xl font-light tracking-tight text-[#F7F7FA]">
            Settings & Device Policy
          </h1>
        </div>
        {savedNotice && <span className="text-xs text-[#DFC9A6]">{savedNotice}</span>}
      </div>

      {/* 1. Identity & Academic Direction */}
      <section className="grid grid-cols-12 gap-6 border-b border-white/[0.08] pb-8">
        <div className="col-span-4">
          <h2 className="text-sm font-medium text-[#F7F7FA]">Identity & Horizon</h2>
          <p className="mt-1 text-xs font-light text-[#8C919B]">
            Your nickname, bedtime cutoff, exams, and ambitions anchor motivational reflections.
          </p>
        </div>

        <div className="col-span-8 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-[10.5px] uppercase tracking-wider text-[#8C919B]">
                Nickname
              </label>
              <input
                type="text"
                value={draft.nickname}
                onChange={(e) => setDraft({ ...draft, nickname: e.target.value })}
                onBlur={() => persist(draft)}
                className="lockd-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10.5px] uppercase tracking-wider text-[#8C919B]">
                Stage
              </label>
              <input
                type="text"
                value={draft.academicLevel}
                onChange={(e) => setDraft({ ...draft, academicLevel: e.target.value })}
                onBlur={() => persist(draft)}
                className="lockd-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10.5px] uppercase tracking-wider text-[#8C919B]">
                Bedtime Cutoff
              </label>
              <input
                type="time"
                value={draft.bedtime}
                onChange={(e) => persist({ ...draft, bedtime: e.target.value })}
                className="lockd-input w-full rounded-xl px-3.5 py-2 text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[10.5px] uppercase tracking-wider text-[#8C919B]">
                Dream Universities
              </label>
              <input
                type="text"
                value={draft.dreamUniversities.join(', ')}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    dreamUniversities: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                onBlur={() => persist(draft)}
                className="lockd-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10.5px] uppercase tracking-wider text-[#8C919B]">
                Academic Targets
              </label>
              <input
                type="text"
                value={draft.academicTargets.join(', ')}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    academicTargets: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                onBlur={() => persist(draft)}
                className="lockd-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[10.5px] uppercase tracking-wider text-[#8C919B]">
              Career Ambitions
            </label>
            <textarea
              rows={2}
              value={draft.careerAmbitions}
              onChange={(e) => setDraft({ ...draft, careerAmbitions: e.target.value })}
              onBlur={() => persist(draft)}
              className="lockd-input w-full resize-none rounded-xl px-3.5 py-2 text-xs"
            />
          </div>

          <div className="pt-2">
            <label className="mb-2 block text-[10.5px] uppercase tracking-wider text-[#8C919B]">
              Upcoming Examinations
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                placeholder="Exam name"
                className="lockd-input flex-1 rounded-xl px-3 py-2 text-xs"
              />
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="lockd-input rounded-xl px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={examScore}
                onChange={(e) => setExamScore(e.target.value)}
                placeholder="Target"
                className="lockd-input w-28 rounded-xl px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!examName.trim()) return;
                  const next = {
                    ...draft,
                    upcomingExams: [
                      ...draft.upcomingExams,
                      {
                        id: crypto.randomUUID(),
                        name: examName.trim(),
                        date: examDate || 'Upcoming',
                        targetScore: examScore.trim() || 'Target',
                      },
                    ],
                  };
                  setExamName('');
                  setExamDate('');
                  setExamScore('');
                  persist(next);
                }}
                className="rounded-xl border border-white/[0.12] px-3.5 text-xs text-[#F7F7FA]"
              >
                Add
              </button>
            </div>
            {draft.upcomingExams.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {draft.upcomingExams.map((ex) => (
                  <span
                    key={ex.id}
                    className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] px-3 py-1 text-xs"
                  >
                    {ex.name} · {ex.date}
                    <button
                      type="button"
                      onClick={() =>
                        persist({
                          ...draft,
                          upcomingExams: draft.upcomingExams.filter((i) => i.id !== ex.id),
                        })
                      }
                      className="text-[#8C919B] hover:text-[#DFC9A6]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Windows Application Restrictions */}
      <section className="grid grid-cols-12 gap-6 border-b border-white/[0.08] pb-8">
        <div className="col-span-4 space-y-2">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#DFC9A6]" />
            <h2 className="text-sm font-medium text-[#F7F7FA]">Windows Restrictions</h2>
          </div>
          <p className="text-xs font-light leading-relaxed text-[#8C919B]">
            Win32 foreground & process monitor intercepts blocked apps during lockdown. ChatGPT, accessibility tools, and Windows system services stay permitted.
          </p>
          <select
            value={draft.enforcementMode}
            onChange={(e) => persist({ ...draft, enforcementMode: e.target.value })}
            className="lockd-input mt-2 w-full rounded-xl px-3 py-2 text-xs"
          >
            <option value="minimize" className="bg-[#0B0C0F]">
              Mode: Redirect & Minimize
            </option>
            <option value="terminate" className="bg-[#0B0C0F]">
              Mode: Strict Terminate Blocked Apps
            </option>
          </select>
        </div>

        <div className="col-span-8 space-y-3.5">
          <form onSubmit={handleAddRule} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newExe}
              onChange={(e) => setNewExe(e.target.value)}
              placeholder="Process (e.g. notion.exe)"
              className="lockd-input flex-1 rounded-full px-3.5 py-2 text-xs"
            />
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Label"
              className="lockd-input w-36 rounded-full px-3.5 py-2 text-xs"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as AppCategory)}
              className="lockd-input rounded-full px-3 py-2 text-xs"
            >
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#0B0C0F]">
                  {c.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="diffraction-btn inline-flex items-center gap-1 rounded-full border border-white/[0.14] px-3.5 py-2 text-xs text-[#F7F7FA]"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
            <button
              type="button"
              onClick={handleLoadRunningApps}
              className="inline-flex items-center gap-1 rounded-full border border-white/[0.09] px-3 py-2 text-xs text-[#8C919B] hover:text-[#F7F7FA]"
            >
              <RefreshCw className="h-3 w-3" /> Scan Open
            </button>
          </form>

          {runningApps.length > 0 && (
            <div className="flex flex-wrap gap-1.5 py-1">
              {runningApps.map((ra) => (
                <button
                  key={ra.processName}
                  type="button"
                  onClick={() => {
                    setNewExe(ra.processName);
                    setNewLabel(ra.windowTitle.slice(0, 26));
                  }}
                  className="rounded-full border border-white/[0.1] px-3 py-1 text-[11px] text-[#F7F7FA] hover:border-[#DFC9A6]/50"
                >
                  + {ra.processName}
                </button>
              ))}
            </div>
          )}

          <div className="grid max-h-56 grid-cols-2 gap-x-6 divide-y divide-white/[0.05] overflow-y-auto pr-1">
            {restrictedApps.map((rule) => (
              <div
                key={rule.id}
                className="flex items-center justify-between py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-[#F7F7FA]">{rule.displayName}</div>
                  <div className="text-[10.5px] text-[#666B75]">
                    {rule.processName} · {rule.category}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSaveRule({ ...rule, enabled: !rule.enabled })}
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] transition ${
                      rule.enabled
                        ? 'border border-[#DFC9A6]/45 text-[#F2E5CE]'
                        : 'border border-white/[0.08] text-[#666B75]'
                    }`}
                  >
                    {rule.enabled ? 'Blocked' : 'Allowed'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRule(rule.id)}
                    className="text-[#666B75] hover:text-[#DFC9A6]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Official ChatGPT & Cross-Device Sync */}
      <section className="grid grid-cols-12 gap-6 border-b border-white/[0.08] pb-8">
        <div className="col-span-4 space-y-2">
          <div className="flex items-center gap-2">
            <OpticalStarNode size={14} variant="bright" />
            <h2 className="text-sm font-medium text-[#F7F7FA]">ChatGPT & Ecosystem</h2>
          </div>
          <p className="text-xs font-light leading-relaxed text-[#8C919B]">
            {chatGptStatus?.integrationHonestNote}
          </p>
        </div>

        <div className="col-span-8 space-y-4">
          <div className="grid grid-cols-3 gap-4 border-b border-white/[0.06] pb-4 text-xs">
            <div>
              <div className="flex items-center gap-1.5 font-medium text-[#F7F7FA]">
                <Laptop className="h-3.5 w-3.5 text-[#DFC9A6]" /> Windows
              </div>
              <p className="mt-1 text-[11px] text-[#8C919B]">
                Active · Local SQLite + Win32 engine
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 font-medium text-[#F7F7FA]">
                <Smartphone className="h-3.5 w-3.5 text-[#86A8AA]" /> Android
              </div>
              <p className="mt-1 text-[11px] text-[#8C919B]">
                Planned · UsageStats / Policy; calls & OTPs open
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 font-medium text-[#F7F7FA]">
                <Tablet className="h-3.5 w-3.5 text-[#86A8AA]" /> iPad
              </div>
              <p className="mt-1 text-[11px] text-[#8C919B]">
                Planned · FamilyControls & DeviceActivity
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <input
              type="url"
              value={draft.supabaseUrl}
              onChange={(e) => setDraft({ ...draft, supabaseUrl: e.target.value })}
              onBlur={() => persist(draft)}
              placeholder="Supabase Project URL (optional)"
              className="lockd-input rounded-xl px-3.5 py-2 text-xs"
            />
            <input
              type="password"
              value={draft.supabaseAnonKey}
              onChange={(e) => setDraft({ ...draft, supabaseAnonKey: e.target.value })}
              onBlur={() => persist(draft)}
              placeholder="Supabase Anon Key (optional)"
              className="lockd-input rounded-xl px-3.5 py-2 text-xs"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#8C919B]">
              {syncMessage || 'Offline-first SQLite active; Supabase sync runs on demand.'}
            </span>
            <button
              type="button"
              disabled={syncing}
              onClick={handleSync}
              className="diffraction-btn inline-flex items-center gap-1.5 rounded-full border border-white/[0.14] px-4 py-1.5 text-xs text-[#F7F7FA]"
            >
              <Cloud className="h-3.5 w-3.5 text-[#86A8AA]" />
              {syncing ? 'Syncing...' : 'Sync Snapshot'}
            </button>
          </div>
        </div>
      </section>

      {/* 4. Accessibility, Notifications & Safe Recovery */}
      <section className="grid grid-cols-12 gap-6 pb-4">
        <div className="col-span-4">
          <h2 className="text-sm font-medium text-[#F7F7FA]">Comfort & Safe Recovery</h2>
          <p className="mt-1 text-xs font-light text-[#8C919B]">
            Reduced motion disables parallax and digit animations cleanly.
          </p>
        </div>

        <div className="col-span-8 space-y-4">
          <div className="grid grid-cols-3 gap-3 text-xs">
            <label className="flex cursor-pointer items-center justify-between rounded-full border border-white/[0.1] px-4 py-2.5">
              <span>Break 1m Alerts</span>
              <input
                type="checkbox"
                checked={draft.notificationsEnabled}
                onChange={(e) => persist({ ...draft, notificationsEnabled: e.target.checked })}
                className="accent-[#DFC9A6]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-full border border-white/[0.1] px-4 py-2.5">
              <span>Reduce Motion</span>
              <input
                type="checkbox"
                checked={draft.reduceMotion}
                onChange={(e) => persist({ ...draft, reduceMotion: e.target.checked })}
                className="accent-[#DFC9A6]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-full border border-white/[0.1] px-4 py-2.5">
              <span>High-Contrast Clock</span>
              <input
                type="checkbox"
                checked={draft.highContrastTimers}
                onChange={(e) => persist({ ...draft, highContrastTimers: e.target.checked })}
                className="accent-[#DFC9A6]"
              />
            </label>
          </div>

          <div className="flex items-center justify-between pt-2 text-xs text-[#8C919B]">
            <span>Safe Recovery never disables OS security services or Task Manager.</span>
            <button
              type="button"
              onClick={onRerunOnboarding}
              className="rounded-full border border-white/[0.12] px-4 py-1.5 text-xs text-[#F7F7FA] hover:border-[#DFC9A6]/40"
            >
              Re-calibrate Onboarding
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
