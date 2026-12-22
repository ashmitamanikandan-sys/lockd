import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowUpRight, Lock, Zap } from 'lucide-react';
import { CelestialClock } from '../components/CelestialClock';
import { OpticalStarNode } from '../components/OpticalStarNode';
import { buildPersonalizedQuotes, getRotatingGreeting } from '../services/motivation';
import {
  Chapter,
  InsightsSummary,
  NavTab,
  StudyBlock,
  UserProfile,
} from '../types/lockd';

interface HomePageProps {
  profile: UserProfile;
  todayBlocks: StudyBlock[];
  chapters: Chapter[];
  insights: InsightsSummary | null;
  onNavigate: (tab: NavTab) => void;
  onStartScheduledLockdown: (block: StudyBlock) => void;
  onOpenInstantLockdown: () => void;
}

function fmtTime(m: number): string {
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export const HomePage: React.FC<HomePageProps> = ({
  profile,
  todayBlocks,
  chapters,
  insights,
  onNavigate,
  onStartScheduledLockdown,
  onOpenInstantLockdown,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [hoveredChapter, setHoveredChapter] = useState<Chapter | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 20000);
    return () => window.clearInterval(id);
  }, []);

  const currentMins = now.getHours() * 60 + now.getMinutes();
  const greeting = useMemo(() => getRotatingGreeting(profile, now), [profile, now]);
  const quotes = useMemo(() => buildPersonalizedQuotes(profile), [profile]);
  const dailyQuote = quotes[now.getHours() % quotes.length];

  const studyBlocks = todayBlocks.filter((b) => b.blockType === 'study');
  const scheduledMins = studyBlocks.reduce(
    (s, b) => s + Math.max(0, b.endMinutes - b.startMinutes),
    0
  );
  const completedMins = studyBlocks.reduce((s, b) => s + b.actualMinutes, 0);
  const studyProgress = scheduledMins > 0 ? Math.min(1, completedMins / scheduledMins) : 0;

  const completedChapters = chapters.filter((c) => c.status === 'completed');
  const missedBlocks = studyBlocks.filter(
    (b) =>
      (b.status === 'planned' || b.status === 'committed') && b.endMinutes < currentMins
  );
  const nextStudyBlock =
    studyBlocks.find(
      (b) =>
        (b.status === 'committed' || b.status === 'planned') && b.endMinutes > currentMins
    ) || studyBlocks.find((b) => b.status === 'committed' || b.status === 'planned');

  const arcR = 66;
  const arcCirc = Math.PI * arcR;
  const arcOffset = arcCirc * (1 - studyProgress);

  return (
    <div className="relative mx-auto flex h-full w-full max-w-[1260px] flex-col justify-between overflow-y-auto px-8 pb-28 pt-1">
      <div className="grid flex-1 grid-cols-12 items-center gap-6">
        {/* LEFT / CENTER STAGE: Greeting + Monumental Celestial Orbital Clock */}
        <div className="col-span-7 flex flex-col items-start justify-center">
          <div className="max-w-xl">
            <p className="text-[10.5px] uppercase tracking-[0.28em] text-[#86A8AA]">
              {profile.academicLevel || 'Personal Study Observatory'}
            </p>
            <h1 className="mt-1.5 text-[28px] xl:text-[34px] font-light leading-[1.14] tracking-[-0.025em] text-[#F7F7FA]">
              {greeting}
            </h1>
            <p className="mt-1.5 max-w-md text-[12.5px] font-light leading-relaxed text-[#9CA3AF]">
              “{dailyQuote}”
            </p>
          </div>

          <div className="mt-2 flex w-full items-center justify-center lg:justify-start lg:pl-4">
            <CelestialClock
              blocks={todayBlocks}
              bedtime={profile.bedtime}
              reduceMotion={profile.reduceMotion}
              onSelectBlock={(b) => {
                if (b.status !== 'completed') onStartScheduledLockdown(b);
              }}
            />
          </div>
        </div>

        {/* RIGHT TELEMETRY CONSTELLATION */}
        <div className="col-span-5 flex flex-col justify-center gap-5 border-l border-white/[0.08] pl-9">
          {missedBlocks.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="diffraction-btn flex items-center justify-between border-b border-[#DFC9A6]/25 pb-3 text-left"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="h-3.5 w-3.5 text-[#DFC9A6]" />
                <span className="text-xs text-[#F2E5CE]">
                  {missedBlocks.length} earlier{' '}
                  {missedBlocks.length === 1 ? 'session' : 'sessions'} passed · Reorganize timeline
                </span>
              </div>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#DFC9A6]" />
            </button>
          )}

          {/* 1. Orbital Study Progress Arc */}
          <div className="flex items-end justify-between gap-6 border-b border-white/[0.08] pb-6">
            <div className="flex items-center gap-5">
              <div className="relative h-[78px] w-[144px] shrink-0">
                <svg viewBox="0 0 160 88" className="h-full w-full overflow-visible">
                  <defs>
                    <linearGradient id="study-arc-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#86A8AA" />
                      <stop offset="100%" stopColor="#F2E5CE" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 14 78 A 66 66 0 0 1 146 78"
                    fill="none"
                    stroke="rgba(226, 232, 240, 0.1)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 14 78 A 66 66 0 0 1 146 78"
                    fill="none"
                    stroke="url(#study-arc-grad)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray={arcCirc}
                    strokeDashoffset={arcOffset}
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-x-0 bottom-0 text-center">
                  <span className="tabular-clock text-2xl font-light text-[#F7F7FA]">
                    {(completedMins / 60).toFixed(1)}
                  </span>
                  <span className="ml-1 text-xs text-[#8C919B]">
                    / {(scheduledMins / 60).toFixed(1)}h
                  </span>
                </div>
              </div>

              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#8C919B]">
                  Today&apos;s Arc
                </p>
                <p className="mt-1 text-xs text-[#F7F7FA]">
                  {scheduledMins > 0
                    ? `${Math.round(studyProgress * 100)}% illuminated`
                    : 'Awaiting morning plan'}
                </p>
                <p className="mt-0.5 text-[11px] text-[#666B75]">
                  {insights
                    ? `${insights.measuredDistractions7d} distractions intercepted (7d)`
                    : 'Win32 protection armed'}
                </p>
              </div>
            </div>
          </div>

          {/* 2. Completed Chapters Constellation */}
          <div className="border-b border-white/[0.08] pb-6">
            <div className="flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#8C919B]">
                Chapter Constellation · {completedChapters.length}/{chapters.length} Luminous
              </p>
              <button
                type="button"
                onClick={() => onNavigate('chapters')}
                className="text-[11px] text-[#DFC9A6] hover:underline"
              >
                Inspect
              </button>
            </div>

            {chapters.length === 0 ? (
              <p className="mt-3 text-xs text-[#666B75]">
                No chapters mapped yet. Add syllabus chapters to chart your constellation.
              </p>
            ) : (
              <>
                <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                  {chapters.slice(0, 18).map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onMouseEnter={() => setHoveredChapter(ch)}
                      onMouseLeave={() => setHoveredChapter(null)}
                      onClick={() => onNavigate('chapters')}
                      title={ch.title}
                      className="transition-transform hover:scale-125"
                    >
                      <OpticalStarNode
                        size={ch.status === 'completed' ? 20 : 14}
                        variant={
                          ch.status === 'completed'
                            ? 'bright'
                            : ch.status === 'in_progress'
                            ? 'teal'
                            : ch.status === 'revision_required'
                            ? 'champagne'
                            : 'dim'
                        }
                      />
                    </button>
                  ))}
                </div>
                <p className="mt-2.5 h-4 text-[11px] text-[#9CA3AF]">
                  {hoveredChapter
                    ? `${hoveredChapter.title} · ${hoveredChapter.status.replace('_', ' ')}`
                    : 'Bright stars indicate completed chapters · Dim points await study'}
                </p>
              </>
            )}
          </div>

          {/* 3. Connected Constellation Schedule Preview */}
          <div>
            <div className="flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#8C919B]">
                Today&apos;s Constellation
              </p>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="text-[11px] text-[#DFC9A6] hover:underline"
              >
                Planner
              </button>
            </div>

            {todayBlocks.length === 0 ? (
              <p className="mt-3 text-xs text-[#666B75]">
                Your sky for today is open. Schedule blocks in Planner or trigger Instant Lockdown.
              </p>
            ) : (
              <div className="relative mt-3.5 space-y-2.5 pl-4">
                <div className="absolute bottom-2 left-[6px] top-2 w-[1px] bg-gradient-to-b from-[#DFC9A6]/50 via-white/15 to-transparent" />

                {todayBlocks.slice(0, 4).map((b) => {
                  const isDone = b.status === 'completed';
                  const isNext = nextStudyBlock?.id === b.id;
                  const isBreak = b.blockType === 'break';

                  return (
                    <div
                      key={b.id}
                      onClick={() => !isBreak && !isDone && onStartScheduledLockdown(b)}
                      className={`group relative flex items-center justify-between py-1 ${
                        !isBreak && !isDone ? 'cursor-pointer' : ''
                      }`}
                    >
                      <span className="absolute -left-[19px] flex items-center justify-center">
                        <OpticalStarNode
                          size={isNext ? 18 : 13}
                          variant={
                            isDone
                              ? 'bright'
                              : isNext
                              ? 'champagne'
                              : isBreak
                              ? 'teal'
                              : 'dim'
                          }
                        />
                      </span>

                      <div className="min-w-0 pl-2">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="tabular-nums text-[#8C919B]">
                            {fmtTime(b.startMinutes)}
                          </span>
                          <span
                            className={`truncate font-medium ${
                              isDone
                                ? 'text-[#8C919B]'
                                : isNext
                                ? 'text-[#F7F7FA]'
                                : 'text-[#D1D5DB]'
                            }`}
                          >
                            {isBreak ? 'Recovery Break' : b.subjectName}
                          </span>
                        </div>
                        {b.chapterTitle && !isBreak && (
                          <p className="truncate pl-12 text-[11px] text-[#666B75]">
                            {b.chapterTitle}
                          </p>
                        )}
                      </div>

                      {!isBreak && !isDone && (
                        <span className="text-[10.5px] uppercase tracking-wider text-[#DFC9A6] opacity-0 transition group-hover:opacity-100">
                          Lock In
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 4. Primary Instrument Actions */}
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() =>
                nextStudyBlock ? onStartScheduledLockdown(nextStudyBlock) : onNavigate('planner')
              }
              className="diffraction-btn inline-flex flex-1 items-center justify-center gap-2.5 rounded-full border border-[#DFC9A6]/35 bg-white/[0.05] px-6 py-3 text-xs font-medium tracking-[0.14em] text-[#F7F7FA] uppercase"
            >
              <Lock className="h-3.5 w-3.5 text-[#DFC9A6]" />
              <span>{nextStudyBlock ? 'Lock In' : 'Chart Today'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenInstantLockdown}
              className="diffraction-btn inline-flex items-center justify-center gap-2 rounded-full border border-white/[0.12] bg-transparent px-5 py-3 text-xs font-medium tracking-[0.12em] text-[#9CA3AF] uppercase hover:text-[#F7F7FA]"
            >
              <Zap className="h-3.5 w-3.5 text-[#86A8AA]" />
              <span>Instant</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
