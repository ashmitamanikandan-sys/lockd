import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { listen } from '@tauri-apps/api/event';
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification';
import { CelestialMode, CelestialSkyCanvas } from './components/CelestialSkyCanvas';
import { WindowTitlebar } from './components/WindowTitlebar';
import { StartupSplash } from './components/StartupSplash';
import { OnboardingFlow } from './components/OnboardingFlow';
import { FloatingDock } from './components/FloatingDock';
import { InstantLockdownModal } from './components/InstantLockdownModal';
import { HomePage } from './pages/HomePage';
import { PlannerPage } from './pages/PlannerPage';
import { InsightsPage } from './pages/InsightsPage';
import { ChaptersPage } from './pages/ChaptersPage';
import { SettingsPage } from './pages/SettingsPage';
import { LockdownScreen } from './pages/LockdownScreen';
import { api, getLocalDateString, isTauriEnv } from './services/api';
import {
  ActiveSession,
  Chapter,
  ChatGptStatus,
  DistractionAttempt,
  InsightsSummary,
  NavTab,
  RestrictedAppRule,
  StudyBlock,
  Subject,
  TemporaryAccessGrant,
  UserProfile,
} from './types/lockd';

export const App: React.FC = () => {
  const [splashDone, setSplashDone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [scheduleDate, setScheduleDate] = useState(() => getLocalDateString());

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [todayBlocks, setTodayBlocks] = useState<StudyBlock[]>([]);
  const [plannerBlocks, setPlannerBlocks] = useState<StudyBlock[]>([]);
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [restrictedApps, setRestrictedApps] = useState<RestrictedAppRule[]>([]);
  const [activeGrants, setActiveGrants] = useState<TemporaryAccessGrant[]>([]);
  const [chatGptStatus, setChatGptStatus] = useState<ChatGptStatus | null>(null);
  const [insights, setInsights] = useState<InsightsSummary | null>(null);

  const [instantModalOpen, setInstantModalOpen] = useState(false);
  const [latestBlocked, setLatestBlocked] = useState<DistractionAttempt | null>(null);
  const [oneMinuteWarning, setOneMinuteWarning] = useState(false);

  const refreshAll = useCallback(async () => {
    const today = getLocalDateString();
    const [
      prof,
      subs,
      chaps,
      tBlocks,
      pBlocks,
      sess,
      rules,
      grants,
      cgpt,
      ins,
    ] = await Promise.all([
      api.getProfile(),
      api.listSubjects(),
      api.listChapters(),
      api.listStudyBlocks(today),
      api.listStudyBlocks(scheduleDate),
      api.getActiveSession(),
      api.listRestrictedApps(),
      api.listActiveGrants(),
      api.getChatGptStatus(),
      api.getInsights(today),
    ]);

    setProfile(prof);
    setSubjects(subs);
    setChapters(chaps);
    setTodayBlocks(tBlocks);
    setPlannerBlocks(pBlocks);
    setSession(sess);
    setRestrictedApps(rules);
    setActiveGrants(grants);
    setChatGptStatus(cgpt);
    setInsights(ins);
    setLoading(false);
  }, [scheduleDate]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    api.listStudyBlocks(scheduleDate).then(setPlannerBlocks);
  }, [scheduleDate]);

  const notifySystem = useCallback(
    async (title: string, body: string) => {
      if (!profile?.notificationsEnabled || !isTauriEnv()) return;
      try {
        let granted = await isPermissionGranted();
        if (!granted) {
          const perm = await requestPermission();
          granted = perm === 'granted';
        }
        if (granted) {
          sendNotification({ title, body });
        }
      } catch {
        // Silent fallback if OS notification unavailable
      }
    },
    [profile?.notificationsEnabled]
  );

  useEffect(() => {
    if (!isTauriEnv()) return;
    const unlisteners: Promise<() => void>[] = [
      listen<ActiveSession>('lockd://session-changed', (event) => {
        setSession(event.payload);
        setOneMinuteWarning(false);
        refreshAll();
      }),
      listen<DistractionAttempt>('lockd://distraction-blocked', (event) => {
        setLatestBlocked(event.payload);
      }),
      listen<number>('lockd://break-one-minute-warning', () => {
        setOneMinuteWarning(true);
        notifySystem(
          'lockd. — One minute remaining',
          'Your break ends in 60 seconds. Prepare to resume.'
        );
      }),
      listen('lockd://bedtime-ended', () => {
        notifySystem(
          'lockd. — Bedtime Reached',
          'Restrictions released for rest. Sleep well.'
        );
        refreshAll();
      }),
    ];

    return () => {
      unlisteners.forEach((p) => p.then((unlisten) => unlisten()));
    };
  }, [notifySystem, refreshAll]);

  const handleOnboardingComplete = async (
    updatedProfile: UserProfile,
    newSubjects: Subject[],
    newChapters: Chapter[]
  ) => {
    const savedProfile = await api.saveProfile(updatedProfile);
    const idMap = new Map<string, string>();
    for (const sub of newSubjects) {
      const savedSub = await api.upsertSubject(sub);
      idMap.set(sub.id, savedSub.id);
    }
    for (const ch of newChapters) {
      await api.upsertChapter({
        ...ch,
        subjectId: idMap.get(ch.subjectId) || ch.subjectId,
      });
    }
    setProfile(savedProfile);
    await refreshAll();
  };

  const handleStartBlock = async (block: StudyBlock) => {
    const sorted = [...todayBlocks].sort((a, b) => a.startMinutes - b.startMinutes);
    const idx = sorted.findIndex((b) => b.id === block.id);
    const nextBlock = idx >= 0 && idx + 1 < sorted.length ? sorted[idx + 1] : null;
    const nextBreakLabel =
      nextBlock && nextBlock.blockType === 'break'
        ? `${nextBlock.endMinutes - nextBlock.startMinutes}m break after`
        : 'End of block';

    const dur = Math.max(5, block.endMinutes - block.startMinutes);
    const started = await api.startLockdown({
      blockId: block.id,
      isInstant: false,
      subjectName: block.subjectName,
      chapterTitle: block.chapterTitle,
      objective: block.objective,
      durationMinutes: dur,
      nextBlockId: nextBlock?.id || null,
      nextBreakLabel,
    });
    setLatestBlocked(null);
    setSession(started);
    await refreshAll();
  };

  const handleStartInstant = async (payload: {
    subjectName: string;
    chapterTitle: string;
    objective: string;
    durationMinutes: number;
  }) => {
    setInstantModalOpen(false);
    const started = await api.startLockdown({
      blockId: null,
      isInstant: true,
      subjectName: payload.subjectName,
      chapterTitle: payload.chapterTitle,
      objective: payload.objective,
      durationMinutes: payload.durationMinutes,
      nextBlockId: null,
      nextBreakLabel: 'End of instant block',
    });
    setLatestBlocked(null);
    setSession(started);
    await refreshAll();
  };

  const handleStartBreakOrComplete = async () => {
    if (!session) return;
    const sorted = [...todayBlocks].sort((a, b) => a.startMinutes - b.startMinutes);
    const currentIdx = session.activeBlockId
      ? sorted.findIndex((b) => b.id === session.activeBlockId)
      : -1;
    const nextBlock =
      currentIdx >= 0 && currentIdx + 1 < sorted.length ? sorted[currentIdx + 1] : null;

    if (nextBlock && nextBlock.blockType === 'break') {
      const afterBreak =
        currentIdx + 2 < sorted.length ? sorted[currentIdx + 2] : null;
      const breakMins = Math.max(5, nextBlock.endMinutes - nextBlock.startMinutes);
      const nextSess = await api.startBreakMode(
        breakMins,
        afterBreak?.id || null,
        session.subjectName
      );
      setOneMinuteWarning(false);
      setSession(nextSess);
      await refreshAll();
      return;
    }

    if (nextBlock && nextBlock.blockType === 'study') {
      const nextSess = await api.startBreakMode(
        5,
        nextBlock.id,
        session.subjectName
      );
      setOneMinuteWarning(false);
      setSession(nextSess);
      await refreshAll();
      return;
    }

    const cleared = await api.endSessionOrRecover(true);
    setSession(cleared);
    await refreshAll();
  };

  const handleResumeNextScheduled = async () => {
    if (!session?.nextBlockId) {
      const cleared = await api.endSessionOrRecover(true);
      setSession(cleared);
      await refreshAll();
      return;
    }
    const target = todayBlocks.find((b) => b.id === session.nextBlockId);
    if (!target) {
      const cleared = await api.endSessionOrRecover(true);
      setSession(cleared);
      await refreshAll();
      return;
    }
    await handleStartBlock(target);
  };

  const handleCommitAndLock = async () => {
    const committed = await api.commitSchedule(scheduleDate);
    setPlannerBlocks(committed);
    const today = getLocalDateString();
    if (scheduleDate === today) {
      setTodayBlocks(committed);
      const firstStudy = committed.find(
        (b) => b.blockType === 'study' && b.status !== 'completed'
      );
      if (firstStudy) {
        await handleStartBlock(firstStudy);
        return;
      }
    }
    setActiveTab('home');
  };

  const celestialMode: CelestialMode = !splashDone
    ? 'startup'
    : session?.mode === 'lockdown'
    ? 'lockdown'
    : session?.mode === 'break'
    ? 'break'
    : 'ambient';

  const isInFocusOrBreak = session?.mode === 'lockdown' || session?.mode === 'break';

  const remainingDailyMinutes = todayBlocks
    .filter((b) => b.blockType === 'study' && b.status !== 'completed')
    .reduce(
      (sum, b) => sum + Math.max(0, b.endMinutes - b.startMinutes - b.actualMinutes),
      0
    );

  const reduceMotion = profile?.reduceMotion ?? false;

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#020204] text-[#F7F7FA]">
      <CelestialSkyCanvas mode={celestialMode} reduceMotion={reduceMotion} />

      <AnimatePresence>
        {!splashDone && (
          <StartupSplash
            reduceMotion={reduceMotion}
            onComplete={() => setSplashDone(true)}
          />
        )}
      </AnimatePresence>

      {splashDone && !loading && profile && (
        <>
          <WindowTitlebar
            mode={session?.mode || 'idle'}
            activeSubject={session?.subjectName}
          />

          <main className="relative z-10 min-h-0 flex-1 overflow-hidden">
            {!profile.onboardingCompleted ? (
              <OnboardingFlow
                initialProfile={profile}
                onComplete={handleOnboardingComplete}
              />
            ) : isInFocusOrBreak && session ? (
              <LockdownScreen
                session={session}
                profile={profile}
                remainingDailyMinutes={remainingDailyMinutes}
                restrictedApps={restrictedApps}
                activeGrants={activeGrants}
                latestBlockedAttempt={latestBlocked}
                oneMinuteWarning={oneMinuteWarning}
                onEndSession={async (markCompleted) => {
                  const cleared = await api.endSessionOrRecover(markCompleted);
                  setSession(cleared);
                  await refreshAll();
                }}
                onStartBreakOrComplete={handleStartBreakOrComplete}
                onResumeNextScheduled={handleResumeNextScheduled}
                onRefreshGrants={async () => {
                  setActiveGrants(await api.listActiveGrants());
                }}
                onMarkChapterCompleted={async (title) => {
                  const match = chapters.find(
                    (c) => c.title.toLowerCase() === title.toLowerCase()
                  );
                  if (match) {
                    await api.upsertChapter({ ...match, status: 'completed' });
                    await refreshAll();
                  }
                }}
              />
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: reduceMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full w-full"
                >
                  {activeTab === 'home' && (
                    <HomePage
                      profile={profile}
                      todayBlocks={todayBlocks}
                      chapters={chapters}
                      insights={insights}
                      onNavigate={setActiveTab}
                      onStartScheduledLockdown={handleStartBlock}
                      onOpenInstantLockdown={() => setInstantModalOpen(true)}
                    />
                  )}
                  {activeTab === 'planner' && (
                    <PlannerPage
                      scheduleDate={scheduleDate}
                      onChangeDate={setScheduleDate}
                      blocks={plannerBlocks}
                      subjects={subjects}
                      chapters={chapters}
                      onSaveBlock={async (block) => {
                        await api.upsertStudyBlock(block);
                        await refreshAll();
                      }}
                      onDeleteBlock={async (id) => {
                        await api.deleteStudyBlock(id);
                        await refreshAll();
                      }}
                      onCommitAndLock={handleCommitAndLock}
                      onStartBlock={handleStartBlock}
                    />
                  )}
                  {activeTab === 'insights' && <InsightsPage insights={insights} />}
                  {activeTab === 'chapters' && (
                    <ChaptersPage
                      subjects={subjects}
                      chapters={chapters}
                      onSaveSubject={async (sub) => {
                        await api.upsertSubject(sub);
                        await refreshAll();
                      }}
                      onDeleteSubject={async (id) => {
                        await api.deleteSubject(id);
                        await refreshAll();
                      }}
                      onSaveChapter={async (ch) => {
                        await api.upsertChapter(ch);
                        await refreshAll();
                      }}
                      onDeleteChapter={async (id) => {
                        await api.deleteChapter(id);
                        await refreshAll();
                      }}
                      onLockChapter={async (subjectName, chapterTitle) => {
                        await handleStartInstant({
                          subjectName,
                          chapterTitle,
                          objective: `Complete focused study on ${chapterTitle}`,
                          durationMinutes: 60,
                        });
                      }}
                    />
                  )}
                  {activeTab === 'settings' && (
                    <SettingsPage
                      profile={profile}
                      subjects={subjects}
                      chapters={chapters}
                      todayBlocks={todayBlocks}
                      restrictedApps={restrictedApps}
                      chatGptStatus={chatGptStatus}
                      onSaveProfile={async (next) => {
                        const saved = await api.saveProfile(next);
                        setProfile(saved);
                      }}
                      onSaveRule={async (rule) => {
                        await api.upsertRestrictedApp(rule);
                        setRestrictedApps(await api.listRestrictedApps());
                      }}
                      onDeleteRule={async (id) => {
                        await api.deleteRestrictedApp(id);
                        setRestrictedApps(await api.listRestrictedApps());
                      }}
                      onRerunOnboarding={async () => {
                        const saved = await api.saveProfile({
                          ...profile,
                          onboardingCompleted: false,
                        });
                        setProfile(saved);
                      }}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            )}
          </main>

          {profile.onboardingCompleted && !isInFocusOrBreak && (
            <FloatingDock activeTab={activeTab} onSelect={setActiveTab} />
          )}

          <InstantLockdownModal
            open={instantModalOpen}
            subjects={subjects}
            chapters={chapters}
            onClose={() => setInstantModalOpen(false)}
            onConfirm={handleStartInstant}
          />
        </>
      )}
    </div>
  );
};
