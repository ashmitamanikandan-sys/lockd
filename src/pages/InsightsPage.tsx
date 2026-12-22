import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { OpticalStarNode } from '../components/OpticalStarNode';
import { InsightsSummary } from '../types/lockd';

interface InsightsPageProps {
  insights: InsightsSummary | null;
}

export const InsightsPage: React.FC<InsightsPageProps> = ({ insights }) => {
  if (!insights) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-[#8C919B]">
        Loading celestial telemetry...
      </div>
    );
  }

  const todayPct =
    insights.scheduledMinutesToday > 0
      ? Math.min(1, insights.completedMinutesToday / insights.scheduledMinutesToday)
      : 0;
  const totalChapters =
    insights.chaptersNotStarted +
    insights.chaptersInProgress +
    insights.chaptersCompleted +
    insights.chaptersRevision;
  const chapterPct = totalChapters > 0 ? insights.chaptersCompleted / totalChapters : 0;
  const consistencyPct = Math.min(1, insights.consistencyDays7d / 7);

  const maxBarMins = Math.max(
    60,
    ...insights.weeklyBars.map((b) => Math.max(b.scheduledMinutes, b.completedMinutes))
  );

  // Unified triple concentric observatory rings
  const rings = [
    { r: 102, pct: todayPct, color: '#F2E5CE', label: 'Today Study' },
    { r: 78, pct: consistencyPct, color: '#86A8AA', label: '7-Day Cadence' },
    { r: 54, pct: chapterPct, color: '#C49A62', label: 'Mastery' },
  ];

  return (
    <div className="mx-auto flex h-full w-full max-w-[1260px] flex-col gap-6 overflow-y-auto px-10 pb-28 pt-2">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div>
          <p className="text-[10.5px] uppercase tracking-[0.24em] text-[#86A8AA]">
            Private Observatory
          </p>
          <h1 className="mt-1 text-2xl font-light tracking-tight text-[#F7F7FA]">
            Focus & Academic Telemetry
          </h1>
        </div>
        <span className="text-[11px] text-[#8C919B]">
          Measured Win32 logs & active timers distinguished from self-reported syllabus progress
        </span>
      </div>

      {/* Top Spatial Row: Unified Concentric Orbital Instrument + Weekly Beam Chart */}
      <div className="grid grid-cols-12 items-center gap-8 border-b border-white/[0.08] pb-7">
        {/* Left: Concentric Triple Orbit */}
        <div className="col-span-5 flex items-center gap-7">
          <div className="relative h-[230px] w-[230px] shrink-0">
            <svg viewBox="0 0 240 240" className="h-full w-full overflow-visible">
              {rings.map((ring) => {
                const circ = 2 * Math.PI * ring.r;
                const offset = circ * (1 - ring.pct);
                return (
                  <g key={ring.label}>
                    <circle
                      cx="120"
                      cy="120"
                      r={ring.r}
                      fill="none"
                      stroke="rgba(226, 232, 240, 0.08)"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx="120"
                      cy="120"
                      r={ring.r}
                      fill="none"
                      stroke={ring.color}
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray={circ}
                      strokeDashoffset={offset}
                      transform="rotate(-90 120 120)"
                      className="transition-all duration-700"
                    />
                  </g>
                );
              })}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="tabular-clock text-2xl font-light text-[#F7F7FA]">
                {insights.sessionCompletionRate.toFixed(0)}%
              </span>
              <span className="text-[9.5px] uppercase tracking-[0.2em] text-[#8C919B]">
                Completion
              </span>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#DFC9A6]">
                Today · Measured
              </p>
              <div className="tabular-clock text-xl font-light text-[#F7F7FA]">
                {(insights.completedMinutesToday / 60).toFixed(1)}h{' '}
                <span className="text-xs text-[#8C919B]">
                  / {(insights.scheduledMinutesToday / 60).toFixed(1)}h
                </span>
              </div>
            </div>

            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#86A8AA]">
                7-Day Consistency
              </p>
              <div className="tabular-clock text-xl font-light text-[#F7F7FA]">
                {insights.consistencyDays7d}{' '}
                <span className="text-xs text-[#8C919B]">/ 7 days</span>
              </div>
            </div>

            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#C49A62]">
                Chapters · Self-Reported
              </p>
              <div className="tabular-clock text-xl font-light text-[#F7F7FA]">
                {insights.chaptersCompleted}{' '}
                <span className="text-xs text-[#8C919B]">
                  / {totalChapters} luminous
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: 7-Day Light Beams */}
        <div className="col-span-7 border-l border-white/[0.08] pl-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-medium text-[#F7F7FA]">
                7-Day Luminosity Pattern
              </h2>
              <p className="text-[11.5px] text-[#8C919B]">
                Scheduled meridian vs. measured completed hours
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-[#8C919B]">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-white/15" /> Scheduled
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#DFC9A6]" /> Completed
              </span>
            </div>
          </div>

          <div className="mt-6 flex h-40 items-end justify-between gap-4 px-2">
            {insights.weeklyBars.map((bar) => {
              const schedH = (bar.scheduledMinutes / maxBarMins) * 100;
              const compH = (bar.completedMinutes / maxBarMins) * 100;
              return (
                <div key={bar.date} className="flex flex-1 flex-col items-center gap-2">
                  <div className="flex h-32 w-full items-end justify-center gap-1.5">
                    <div
                      title={`Scheduled: ${bar.scheduledMinutes}m`}
                      style={{ height: `${Math.max(4, schedH)}%` }}
                      className="w-2.5 rounded-t-full bg-white/[0.12]"
                    />
                    <div
                      title={`Completed: ${bar.completedMinutes}m`}
                      style={{ height: `${Math.max(4, compH)}%` }}
                      className="w-2.5 rounded-t-full bg-gradient-to-t from-[#86A8AA] to-[#F2E5CE]"
                    />
                  </div>
                  <span className="text-[10.5px] uppercase tracking-wider text-[#8C919B]">
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Split: Subject Distribution + Measured Distraction Telemetry */}
      <div className="grid grid-cols-12 gap-8">
        <div className="col-span-5">
          <h2 className="text-xs uppercase tracking-[0.2em] text-[#8C919B]">
            Subject Allocation (7d)
          </h2>
          {insights.subjectDistribution.length === 0 ? (
            <p className="mt-4 text-xs text-[#666B75]">
              Complete a study block to illuminate subject distribution.
            </p>
          ) : (
            <div className="mt-4 space-y-3.5">
              {insights.subjectDistribution.slice(0, 6).map((s) => {
                const maxSub = Math.max(
                  1,
                  ...insights.subjectDistribution.map((x) =>
                    Math.max(x.completedMinutes, x.scheduledMinutes)
                  )
                );
                const pct = (s.completedMinutes / maxSub) * 100;
                return (
                  <div key={s.subjectName}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium text-[#F7F7FA]">
                        <OpticalStarNode size={11} variant="champagne" />
                        {s.subjectName}
                      </span>
                      <span className="tabular-nums text-[#8C919B]">
                        {(s.completedMinutes / 60).toFixed(1)}h /{' '}
                        {(s.scheduledMinutes / 60).toFixed(1)}h
                      </span>
                    </div>
                    <div className="mt-1.5 h-[2px] w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        style={{ width: `${Math.max(3, pct)}%` }}
                        className="h-full bg-gradient-to-r from-[#86A8AA] to-[#DFC9A6]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="col-span-7 border-l border-white/[0.08] pl-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-3.5 w-3.5 text-[#DFC9A6]" />
              <h2 className="text-xs uppercase tracking-[0.2em] text-[#8C919B]">
                Measured Distraction Interceptions
              </h2>
            </div>
            <span className="tabular-nums text-xs text-[#DFC9A6]">
              {insights.measuredDistractions7d} intercepted (7d)
            </span>
          </div>

          {insights.recentDistractions.length === 0 ? (
            <p className="mt-4 text-xs text-[#666B75]">
              Zero distraction attempts intercepted in recent lockdown sessions.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-white/[0.06]">
              {insights.recentDistractions.slice(0, 7).map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-medium text-[#F7F7FA]">{d.appLabel}</span>
                    <span className="text-[#666B75]">{d.processName}</span>
                    <span className="text-[10.5px] uppercase tracking-wider text-[#86A8AA]">
                      {d.category}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-[#8C919B]">
                    <span className="text-[#DFC9A6]">{d.actionTaken}</span>
                    <span className="tabular-nums text-[11px]">
                      {new Date(d.occurredAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
