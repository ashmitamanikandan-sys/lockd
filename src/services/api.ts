import { invoke } from '@tauri-apps/api/core';
import { writeText } from '@tauri-apps/plugin-clipboard-manager';
import {
  ActiveSession,
  Chapter,
  ChatGptStatus,
  InsightsSummary,
  RestrictedAppRule,
  RunningAppInfo,
  StudyBlock,
  Subject,
  TemporaryAccessGrant,
  UserProfile,
} from '../types/lockd';

export const isTauriEnv = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function copyToClipboard(text: string): Promise<void> {
  if (isTauriEnv()) {
    try {
      await writeText(text);
      return;
    } catch {
      // Fallback to navigator clipboard
    }
  }
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
  }
}

// Browser-dev fallback store (only used if previewed outside Tauri runtime)
const LS_KEY = 'lockd_browser_fallback_v1';
interface FallbackStore {
  profile: UserProfile;
  subjects: Subject[];
  chapters: Chapter[];
  blocks: StudyBlock[];
  session: ActiveSession;
  restrictedApps: RestrictedAppRule[];
  grants: TemporaryAccessGrant[];
}

function defaultFallbackStore(): FallbackStore {
  const now = new Date().toISOString();
  return {
    profile: {
      id: 'primary',
      nickname: '',
      academicLevel: '',
      upcomingExams: [],
      academicTargets: [],
      dreamUniversities: [],
      careerAmbitions: '',
      bedtime: '23:00',
      connectedDevices: [
        { id: 'win-local', name: 'Windows Laptop', platform: 'windows', status: 'active' },
        { id: 'android-companion', name: 'Android Phone', platform: 'android', status: 'planned' },
        { id: 'ipad-companion', name: 'iPad', platform: 'ipad', status: 'planned' },
      ],
      onboardingCompleted: false,
      enforcementMode: 'minimize',
      notificationsEnabled: true,
      reduceMotion: false,
      highContrastTimers: false,
      supabaseUrl: '',
      supabaseAnonKey: '',
      updatedAt: now,
    },
    subjects: [],
    chapters: [],
    blocks: [],
    session: {
      mode: 'idle',
      activeBlockId: null,
      isInstant: false,
      subjectName: '',
      chapterTitle: '',
      objective: '',
      startedAt: '',
      endsAt: '',
      nextBlockId: null,
      nextBreakLabel: '',
      bedtimeCutoffAt: '',
      enforcementActive: false,
    },
    restrictedApps: [],
    grants: [],
  };
}

function readFallback(): FallbackStore {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return defaultFallbackStore();
    return { ...defaultFallbackStore(), ...JSON.parse(raw) };
  } catch {
    return defaultFallbackStore();
  }
}

function writeFallback(data: FallbackStore) {
  localStorage.setItem(LS_KEY, JSON.stringify(data));
}

export const api = {
  async getProfile(): Promise<UserProfile> {
    if (isTauriEnv()) return invoke('get_profile');
    return readFallback().profile;
  },

  async saveProfile(profile: UserProfile): Promise<UserProfile> {
    if (isTauriEnv()) return invoke('save_profile', { profile });
    const store = readFallback();
    store.profile = { ...profile, updatedAt: new Date().toISOString() };
    writeFallback(store);
    return store.profile;
  },

  async listSubjects(): Promise<Subject[]> {
    if (isTauriEnv()) return invoke('list_subjects');
    return readFallback().subjects;
  },

  async upsertSubject(subject: Subject): Promise<Subject> {
    if (isTauriEnv()) return invoke('upsert_subject', { subject });
    const store = readFallback();
    const id = subject.id || crypto.randomUUID();
    const saved = { ...subject, id, createdAt: subject.createdAt || new Date().toISOString() };
    const idx = store.subjects.findIndex((s) => s.id === id);
    if (idx >= 0) store.subjects[idx] = saved;
    else store.subjects.push(saved);
    writeFallback(store);
    return saved;
  },

  async deleteSubject(subjectId: string): Promise<void> {
    if (isTauriEnv()) return invoke('delete_subject', { subjectId });
    const store = readFallback();
    store.subjects = store.subjects.filter((s) => s.id !== subjectId);
    store.chapters = store.chapters.filter((c) => c.subjectId !== subjectId);
    writeFallback(store);
  },

  async listChapters(): Promise<Chapter[]> {
    if (isTauriEnv()) return invoke('list_chapters');
    return readFallback().chapters;
  },

  async upsertChapter(chapter: Chapter): Promise<Chapter> {
    if (isTauriEnv()) return invoke('upsert_chapter', { chapter });
    const store = readFallback();
    const id = chapter.id || crypto.randomUUID();
    const now = new Date().toISOString();
    const saved: Chapter = {
      ...chapter,
      id,
      completedAt: chapter.status === 'completed' ? chapter.completedAt || now : null,
      updatedAt: now,
    };
    const idx = store.chapters.findIndex((c) => c.id === id);
    if (idx >= 0) store.chapters[idx] = saved;
    else store.chapters.push(saved);
    writeFallback(store);
    return saved;
  },

  async deleteChapter(chapterId: string): Promise<void> {
    if (isTauriEnv()) return invoke('delete_chapter', { chapterId });
    const store = readFallback();
    store.chapters = store.chapters.filter((c) => c.id !== chapterId);
    writeFallback(store);
  },

  async listStudyBlocks(scheduleDate: string): Promise<StudyBlock[]> {
    if (isTauriEnv()) return invoke('list_study_blocks', { scheduleDate });
    return readFallback()
      .blocks.filter((b) => b.scheduleDate === scheduleDate)
      .sort((a, b) => a.startMinutes - b.startMinutes);
  },

  async upsertStudyBlock(block: StudyBlock): Promise<StudyBlock> {
    if (isTauriEnv()) return invoke('upsert_study_block', { block });
    const store = readFallback();
    const id = block.id || crypto.randomUUID();
    const saved = { ...block, id, createdAt: block.createdAt || new Date().toISOString() };
    const idx = store.blocks.findIndex((b) => b.id === id);
    if (idx >= 0) store.blocks[idx] = saved;
    else store.blocks.push(saved);
    writeFallback(store);
    return saved;
  },

  async deleteStudyBlock(blockId: string): Promise<void> {
    if (isTauriEnv()) return invoke('delete_study_block', { blockId });
    const store = readFallback();
    store.blocks = store.blocks.filter((b) => b.id !== blockId);
    writeFallback(store);
  },

  async commitSchedule(scheduleDate: string): Promise<StudyBlock[]> {
    if (isTauriEnv()) return invoke('commit_schedule', { scheduleDate });
    const store = readFallback();
    store.blocks = store.blocks.map((b) =>
      b.scheduleDate === scheduleDate && b.status === 'planned'
        ? { ...b, status: 'committed' }
        : b
    );
    writeFallback(store);
    return store.blocks.filter((b) => b.scheduleDate === scheduleDate);
  },

  async getActiveSession(): Promise<ActiveSession> {
    if (isTauriEnv()) return invoke('get_active_session');
    return readFallback().session;
  },

  async startLockdown(payload: {
    blockId: string | null;
    isInstant: boolean;
    subjectName: string;
    chapterTitle: string;
    objective: string;
    durationMinutes: number;
    nextBlockId: string | null;
    nextBreakLabel: string;
  }): Promise<ActiveSession> {
    if (isTauriEnv()) return invoke('start_lockdown', { payload });
    const store = readFallback();
    const now = new Date();
    const ends = new Date(now.getTime() + payload.durationMinutes * 60000);
    store.session = {
      mode: 'lockdown',
      activeBlockId: payload.blockId,
      isInstant: payload.isInstant,
      subjectName: payload.subjectName,
      chapterTitle: payload.chapterTitle,
      objective: payload.objective,
      startedAt: now.toISOString(),
      endsAt: ends.toISOString(),
      nextBlockId: payload.nextBlockId,
      nextBreakLabel: payload.nextBreakLabel,
      bedtimeCutoffAt: new Date(now.getTime() + 6 * 3600000).toISOString(),
      enforcementActive: false,
    };
    writeFallback(store);
    return store.session;
  },

  async startBreakMode(
    breakMinutes: number,
    nextBlockId: string | null,
    completedSubject: string
  ): Promise<ActiveSession> {
    if (isTauriEnv())
      return invoke('start_break_mode', { breakMinutes, nextBlockId, completedSubject });
    const store = readFallback();
    const now = new Date();
    const ends = new Date(now.getTime() + breakMinutes * 60000);
    store.session = {
      mode: 'break',
      activeBlockId: null,
      isInstant: false,
      subjectName: completedSubject,
      chapterTitle: 'Scheduled Recovery Break',
      objective: 'Step back, hydrate, and return sharp.',
      startedAt: now.toISOString(),
      endsAt: ends.toISOString(),
      nextBlockId,
      nextBreakLabel: 'Break active',
      bedtimeCutoffAt: new Date(now.getTime() + 6 * 3600000).toISOString(),
      enforcementActive: false,
    };
    writeFallback(store);
    return store.session;
  },

  async endSessionOrRecover(markCompleted: boolean): Promise<ActiveSession> {
    if (isTauriEnv()) return invoke('end_session_or_recover', { markCompleted });
    const store = readFallback();
    store.session = defaultFallbackStore().session;
    writeFallback(store);
    return store.session;
  },

  async restoreLockdownFocus(): Promise<void> {
    if (isTauriEnv()) return invoke('restore_lockdown_focus');
  },

  async listRestrictedApps(): Promise<RestrictedAppRule[]> {
    if (isTauriEnv()) return invoke('list_restricted_apps');
    return readFallback().restrictedApps;
  },

  async upsertRestrictedApp(rule: RestrictedAppRule): Promise<RestrictedAppRule> {
    if (isTauriEnv()) return invoke('upsert_restricted_app', { rule });
    const store = readFallback();
    const id = rule.id || crypto.randomUUID();
    const saved = { ...rule, id };
    const idx = store.restrictedApps.findIndex((r) => r.id === id);
    if (idx >= 0) store.restrictedApps[idx] = saved;
    else store.restrictedApps.push(saved);
    writeFallback(store);
    return saved;
  },

  async deleteRestrictedApp(ruleId: string): Promise<void> {
    if (isTauriEnv()) return invoke('delete_restricted_app', { ruleId });
    const store = readFallback();
    store.restrictedApps = store.restrictedApps.filter((r) => r.id !== ruleId);
    writeFallback(store);
  },

  async listRunningApps(): Promise<RunningAppInfo[]> {
    if (isTauriEnv()) return invoke('list_running_apps');
    return [];
  },

  async requestTemporaryAccess(payload: {
    processName: string;
    displayName: string;
    reason: string;
    durationMinutes: number;
    outcome: 'approved' | 'deferred' | 'rejected';
  }): Promise<TemporaryAccessGrant> {
    if (isTauriEnv()) return invoke('request_temporary_access', { payload });
    const now = new Date();
    return {
      id: crypto.randomUUID(),
      processName: payload.processName,
      displayName: payload.displayName,
      reason: payload.reason,
      outcome: payload.outcome,
      grantedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + payload.durationMinutes * 60000).toISOString(),
      revokedEarly: false,
    };
  },

  async listActiveGrants(): Promise<TemporaryAccessGrant[]> {
    if (isTauriEnv()) return invoke('list_active_grants');
    return [];
  },

  async revokeTemporaryGrant(grantId: string): Promise<void> {
    if (isTauriEnv()) return invoke('revoke_temporary_grant', { grantId });
  },

  async getChatGptStatus(): Promise<ChatGptStatus> {
    if (isTauriEnv()) return invoke('get_chatgpt_status');
    return {
      desktopInstalled: false,
      packageFamilyName: 'Browser Preview',
      protocolUri: 'chatgpt://',
      integrationHonestNote:
        'Running in browser preview. Run via Tauri Windows desktop for native ChatGPT Desktop detection and Win32 app restrictions.',
    };
  },

  async openChatGptSession(): Promise<string> {
    if (isTauriEnv()) return invoke('open_chatgpt_session');
    window.open('https://chatgpt.com', '_blank', 'noopener');
    return 'web';
  },

  async getInsights(todayDate: string): Promise<InsightsSummary> {
    if (isTauriEnv()) return invoke('get_insights', { todayDate });
    const store = readFallback();
    const todayBlocks = store.blocks.filter(
      (b) => b.scheduleDate === todayDate && b.blockType === 'study'
    );
    const scheduled = todayBlocks.reduce((acc, b) => acc + (b.endMinutes - b.startMinutes), 0);
    const completed = todayBlocks.reduce((acc, b) => acc + b.actualMinutes, 0);
    return {
      scheduledMinutesToday: scheduled,
      completedMinutesToday: completed,
      remainingMinutesToday: Math.max(0, scheduled - completed),
      totalCompletedMinutes7d: completed,
      totalScheduledMinutes7d: scheduled,
      sessionCompletionRate: 0,
      consistencyDays7d: completed > 0 ? 1 : 0,
      chaptersNotStarted: store.chapters.filter((c) => c.status === 'not_started').length,
      chaptersInProgress: store.chapters.filter((c) => c.status === 'in_progress').length,
      chaptersCompleted: store.chapters.filter((c) => c.status === 'completed').length,
      chaptersRevision: store.chapters.filter((c) => c.status === 'revision_required').length,
      measuredDistractions7d: 0,
      weeklyBars: [],
      subjectDistribution: [],
      recentDistractions: [],
    };
  },

  async windowControl(action: 'minimize' | 'toggle_maximize' | 'close'): Promise<void> {
    if (isTauriEnv()) return invoke('window_control', { action });
  },
};
