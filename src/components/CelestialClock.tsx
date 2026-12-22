import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { StudyBlock } from '../types/lockd';

interface CelestialClockProps {
  blocks: StudyBlock[];
  bedtime: string;
  reduceMotion?: boolean;
  onSelectBlock?: (block: StudyBlock) => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
}

const AnimatedDigit: React.FC<{ char: string; reduceMotion?: boolean }> = ({
  char,
  reduceMotion,
}) => {
  if (char === ':') {
    return (
      <span className="mx-0.5 inline-flex w-[0.28em] justify-center font-light text-[#DFC9A6]/75">
        :
      </span>
    );
  }
  return (
    <span className="relative inline-flex h-[1.06em] w-[0.58em] items-center justify-center overflow-hidden">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={char}
          initial={reduceMotion ? { opacity: 1 } : { y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { y: -16, opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.34, ease: [0.22, 1, 0.36, 1] }}
          className="inline-block"
        >
          {char}
        </motion.span>
      </AnimatePresence>
    </span>
  );
};

export const CelestialClock: React.FC<CelestialClockProps> = ({
  blocks,
  bedtime,
  reduceMotion = false,
  onSelectBlock,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [hoveredBlock, setHoveredBlock] = useState<StudyBlock | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 250);
    return () => window.clearInterval(interval);
  }, []);

  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const ms = now.getMilliseconds();

  const timeChars = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(
    2,
    '0'
  )}`.split('');
  const secondsStr = String(seconds).padStart(2, '0');
  const dateLabel = now.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const currentMins = hours * 60 + minutes + seconds / 60;
  const dayAngle = (currentMins / 1440) * 360;
  const smoothSecondsAngle = ((seconds + (reduceMotion ? 0 : ms / 1000)) / 60) * 360;

  const [bedH, bedM] = (bedtime || '23:00').split(':').map(Number);
  const bedtimeMins = (bedH || 23) * 60 + (bedM || 0);
  const bedtimeAngle = (bedtimeMins / 1440) * 360;

  const cx = 220;
  const cy = 220;
  const outerR = 194; // 24h orbital study track
  const midR = 168; // seconds orbital track
  const innerR = 144; // subtle instrument ring

  const secLightPos = polarToCartesian(cx, cy, midR, smoothSecondsAngle);
  const nowDayPos = polarToCartesian(cx, cy, outerR, dayAngle);
  const bedPos = polarToCartesian(cx, cy, outerR, bedtimeAngle);

  const studyBlocks = blocks.filter((b) => b.blockType === 'study');
  const activeOrNext = studyBlocks.find(
    (b) => (b.status === 'committed' || b.status === 'planned') && b.endMinutes > currentMins
  );

  return (
    <div className="relative flex h-[310px] w-[310px] lg:h-[360px] lg:w-[360px] 2xl:h-[400px] 2xl:w-[400px] shrink-0 items-center justify-center select-none">
      {/* Precision Optical SVG Instrument */}
      <svg
        viewBox="0 0 440 440"
        className="pointer-events-auto absolute inset-0 h-full w-full overflow-visible"
      >
        <defs>
          <radialGradient id="orbital-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(223, 201, 166, 0.08)" />
            <stop offset="65%" stopColor="rgba(134, 168, 170, 0.025)" />
            <stop offset="100%" stopColor="rgba(2, 2, 4, 0)" />
          </radialGradient>
          <radialGradient id="sec-flare" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="35%" stopColor="#DFC9A6" stopOpacity="0.65" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle ambient instrument aperture */}
        <circle cx={cx} cy={cy} r={212} fill="url(#orbital-glow)" />

        {/* Outer 24-hour orbital hairline */}
        <circle
          cx={cx}
          cy={cy}
          r={outerR}
          fill="none"
          stroke="rgba(226, 232, 240, 0.1)"
          strokeWidth="0.9"
        />

        {/* Subtle elapsed day arc */}
        {dayAngle > 1 && (
          <path
            d={describeArc(cx, cy, outerR, 0, Math.min(359.5, dayAngle))}
            fill="none"
            stroke="rgba(134, 168, 170, 0.25)"
            strokeWidth="1.2"
          />
        )}

        {/* Middle seconds orbital track */}
        <circle
          cx={cx}
          cy={cy}
          r={midR}
          fill="none"
          stroke="rgba(226, 232, 240, 0.065)"
          strokeWidth="0.75"
          strokeDasharray="2 6"
        />

        {/* Sweeping seconds arc */}
        {smoothSecondsAngle > 0.5 && (
          <path
            d={describeArc(cx, cy, midR, 0, Math.min(359.5, smoothSecondsAngle))}
            fill="none"
            stroke="rgba(223, 201, 166, 0.26)"
            strokeWidth="1"
          />
        )}

        {/* Inner hair-thin instrument border */}
        <circle
          cx={cx}
          cy={cy}
          r={innerR}
          fill="none"
          stroke="rgba(226, 232, 240, 0.055)"
          strokeWidth="0.75"
        />

        {/* Cardinal hour tick marks (00, 06, 12, 18) */}
        {[0, 6, 12, 18].map((hr) => {
          const ang = (hr / 24) * 360;
          const p1 = polarToCartesian(cx, cy, outerR - 5, ang);
          const p2 = polarToCartesian(cx, cy, outerR + 5, ang);
          const lbl = polarToCartesian(cx, cy, outerR + 17, ang);
          return (
            <g key={hr}>
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke="rgba(226, 232, 240, 0.22)"
                strokeWidth="0.9"
              />
              <text
                x={lbl.x}
                y={lbl.y}
                textAnchor="middle"
                dominantBaseline="central"
                className="fill-[#666B75] text-[9.5px] tabular-nums tracking-widest"
              >
                {String(hr).padStart(2, '0')}
              </text>
            </g>
          );
        })}

        {/* Scheduled Study Blocks plotted along 24h orbit */}
        {studyBlocks.map((block) => {
          const startA = (block.startMinutes / 1440) * 360;
          const endA = Math.max(startA + 2, (block.endMinutes / 1440) * 360);
          const midA = (startA + endA) / 2;
          const nodePos = polarToCartesian(cx, cy, outerR, midA);
          const isCompleted = block.status === 'completed';
          const isNext = activeOrNext?.id === block.id;
          const isHovered = hoveredBlock?.id === block.id;

          return (
            <g
              key={block.id}
              onMouseEnter={() => setHoveredBlock(block)}
              onMouseLeave={() => setHoveredBlock(null)}
              onClick={() => onSelectBlock?.(block)}
              className="cursor-pointer"
            >
              <path
                d={describeArc(cx, cy, outerR, startA, endA)}
                fill="none"
                stroke={
                  isCompleted
                    ? '#F2E5CE'
                    : isNext
                    ? '#DFC9A6'
                    : 'rgba(226, 232, 240, 0.28)'
                }
                strokeWidth={isHovered || isNext ? '3' : '2'}
                strokeLinecap="round"
              />
              {/* Node star point */}
              {(isCompleted || isNext || isHovered) && (
                <>
                  <line
                    x1={nodePos.x - 7}
                    y1={nodePos.y - 7}
                    x2={nodePos.x + 7}
                    y2={nodePos.y + 7}
                    stroke={isCompleted ? '#F2E5CE' : '#DFC9A6'}
                    strokeWidth="0.85"
                    opacity={isNext ? 0.95 : 0.7}
                  />
                  <line
                    x1={nodePos.x + 7}
                    y1={nodePos.y - 7}
                    x2={nodePos.x - 7}
                    y2={nodePos.y + 7}
                    stroke={isCompleted ? '#F2E5CE' : '#DFC9A6'}
                    strokeWidth="0.85"
                    opacity={isNext ? 0.95 : 0.7}
                  />
                </>
              )}
              <circle
                cx={nodePos.x}
                cy={nodePos.y}
                r={isHovered ? 4.5 : isNext ? 3.5 : isCompleted ? 3 : 2.3}
                fill={
                  isCompleted
                    ? '#FFFFFF'
                    : isNext
                    ? '#F2E5CE'
                    : 'rgba(226, 232, 240, 0.45)'
                }
              />
            </g>
          );
        })}

        {/* Bedtime Marker on Orbit */}
        <circle
          cx={bedPos.x}
          cy={bedPos.y}
          r="2.5"
          fill="none"
          stroke="#86A8AA"
          strokeWidth="1.2"
        />

        {/* Current Solar Time Indicator on 24h Orbit */}
        <circle cx={nowDayPos.x} cy={nowDayPos.y} r="3.2" fill="#86A8AA" />

        {/* Moving Seconds Luminous Light Point */}
        <circle cx={secLightPos.x} cy={secLightPos.y} r="9" fill="url(#sec-flare)" />
        <line
          x1={secLightPos.x - 6}
          y1={secLightPos.y - 6}
          x2={secLightPos.x + 6}
          y2={secLightPos.y + 6}
          stroke="rgba(242, 229, 206, 0.75)"
          strokeWidth="0.7"
        />
        <line
          x1={secLightPos.x + 6}
          y1={secLightPos.y - 6}
          x2={secLightPos.x - 6}
          y2={secLightPos.y + 6}
          stroke="rgba(242, 229, 206, 0.75)"
          strokeWidth="0.7"
        />
        <circle cx={secLightPos.x} cy={secLightPos.y} r="2" fill="#FFFFFF" />
      </svg>

      {/* Center Monumental Numerals */}
      <div className="pointer-events-none relative z-10 flex flex-col items-center text-center">
        <span className="text-[10.5px] uppercase tracking-[0.26em] text-[#86A8AA]/90">
          {dateLabel}
        </span>

        <div className="tabular-clock mt-1 flex items-center text-[54px] lg:text-[64px] 2xl:text-[74px] font-light leading-none text-[#F7F7FA]">
          {timeChars.map((ch, idx) => (
            <AnimatedDigit key={idx} char={ch} reduceMotion={reduceMotion} />
          ))}
        </div>

        <div className="mt-2.5 flex items-center gap-3 text-[11px] tracking-[0.18em] text-[#9CA3AF]">
          <span className="tabular-clock text-[#DFC9A6] font-normal">{secondsStr}s</span>
          <span className="text-white/20">·</span>
          <span>
            {hoveredBlock
              ? `${hoveredBlock.subjectName}`
              : activeOrNext
              ? `Next: ${activeOrNext.subjectName}`
              : `Bedtime ${bedtime}`}
          </span>
        </div>
      </div>
    </div>
  );
};
