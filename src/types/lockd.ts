export type ChapterStatus =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'revision_required';

export type BlockType = 'study' | 'break';

export type BlockStatus =
  | 'planned'
  | 'committed'
  | 'active'
  | 'completed'
  | 'missed'
  | 'skipped';

export type SessionMode = 'idle' | 'lockdown' | 'break';

export type AppCategory =
  | 'browsers'
  | 'social'
  | 'games'
  | 'entertainment'
  | 'other_ai'
  | 'calendar'
  | 'custom';

export interface ExamInfo {
  id: string;
  name: string;
  date: string;
  targetScore: string;
}

export interface DeviceEntry {
  id: string;
  name: string;
  platform: 'windows' | 'android' | 'ipad' | string;
  status: 'active' | 'planned' | string;
}

export interface UserProfile {
  id: string;
  nickname: string;
  academicLevel: string;
  upcomingExams: ExamInfo[];
  academicTargets: string[];
  dreamUniversities: string[];
  careerAmbitions: string;
  bedtime: string;
  connectedDevices: DeviceEntry[];
  onboardingCompleted: boolean;
  enforcementMode: 'minimize' | 'terminate' | string;
  notificationsEnabled: boolean;
  reduceMotion: boolean;
  highContrastTimers: boolean;
  supabaseUrl: string;
  supabaseAnonKey: string;
  updatedAt: string;
}

export interface Subject {
  id: string;
  name: string;
  accent: 'purple' | 'copper' | 'plum' | 'slate' | string;
  examName: string;
  examDate: string;
  targetHours: number;
  createdAt: string;
}

export interface Chapter {
  id: string;
  subjectId: string;
  title: string;
  status: ChapterStatus;
  notes: string;
  estimatedMinutes: number;
  completedAt: string | null;
  updatedAt: string;
}

export interface StudyBlock {
  id: string;
  scheduleDate: string;
  blockType: BlockType;
  subjectId: string | null;
  chapterId: string | null;
  subjectName: string;
  chapterTitle: string;
  objective: string;
  startMinutes: number;
  endMinutes: number;
  status: BlockStatus;
  actualMinutes: number;
  createdAt: string;
}

export interface ActiveSession {
  mode: SessionMode;
  activeBlockId: string | null;
  isInstant: boolean;
  subjectName: string;
  chapterTitle: string;
  objective: string;
  startedAt: string;
  endsAt: string;
  nextBlockId: string | null;
  nextBreakLabel: string;
  bedtimeCutoffAt: string;
  enforcementActive: boolean;
}

export interface RestrictedAppRule {
  id: string;
  processName: string;
  displayName: string;
  category: AppCategory;
  enabled: boolean;
  strictTerminate: boolean;
}

export interface TemporaryAccessGrant {
  id: string;
  processName: string;
  displayName: string;
  reason: string;
  outcome: 'approved' | 'deferred' | 'rejected' | string;
  grantedAt: string;
  expiresAt: string;
  revokedEarly: boolean;
}

export interface DistractionAttempt {
  id: string;
  sessionBlockId: string | null;
  processName: string;
  appLabel: string;
  category: string;
  actionTaken: string;
  occurredAt: string;
}

export interface RunningAppInfo {
  processName: string;
  windowTitle: string;
  pid: number;
  isEssential: boolean;
}

export interface ChatGptStatus {
  desktopInstalled: boolean;
  packageFamilyName: string;
  protocolUri: string;
  integrationHonestNote: string;
}

export interface DailyBarPoint {
  date: string;
  label: string;
  scheduledMinutes: number;
  completedMinutes: number;
}

export interface SubjectStat {
  subjectName: string;
  completedMinutes: number;
  scheduledMinutes: number;
}

export interface InsightsSummary {
  scheduledMinutesToday: number;
  completedMinutesToday: number;
  remainingMinutesToday: number;
  totalCompletedMinutes7d: number;
  totalScheduledMinutes7d: number;
  sessionCompletionRate: number;
  consistencyDays7d: number;
  chaptersNotStarted: number;
  chaptersInProgress: number;
  chaptersCompleted: number;
  chaptersRevision: number;
  measuredDistractions7d: number;
  weeklyBars: DailyBarPoint[];
  subjectDistribution: SubjectStat[];
  recentDistractions: DistractionAttempt[];
}

export type NavTab = 'home' | 'planner' | 'insights' | 'chapters' | 'settings';
