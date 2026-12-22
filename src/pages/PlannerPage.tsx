import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Coffee,
  GripVertical,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import { OpticalStarNode } from '../components/OpticalStarNode';
import { getLocalDateString } from '../services/api';
import { Chapter, StudyBlock, Subject } from '../types/lockd';

interface PlannerPageProps {
  scheduleDate: string;
  onChangeDate: (date: string) => void;
  blocks: StudyBlock[];
  subjects: Subject[];
  chapters: Chapter[];
  onSaveBlock: (block: StudyBlock) => Promise<void>;
  onDeleteBlock: (blockId: string) => Promise<void>;
  onCommitAndLock: () => Promise<void>;
  onStartBlock: (block: StudyBlock) => Promise<void>;
}

const DAY_START_MIN = 5 * 60;
const DAY_END_MIN = 23 * 60 + 30;
const PX_PER_HOUR = 60;
const SNAP_MIN = 15;

function minsToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function snapMinutes(m: number): number {
  return Math.round(m / SNAP_MIN) * SNAP_MIN;
}

function blocksOverlap(a: StudyBlock, b: StudyBlock): boolean {
  return a.id !== b.id && a.startMinutes < b.endMinutes && b.startMinutes < a.endMinutes;
}

export const PlannerPage: React.FC<PlannerPageProps> = ({
  scheduleDate,
  onChangeDate,
  blocks,
  subjects,
  chapters,
  onSaveBlock,
  onDeleteBlock,
  onCommitAndLock,
  onStartBlock,
}) => {
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [blockType, setBlockType] = useState<'study' | 'break'>('study');
  const [subjectName, setSubjectName] = useState(subjects[0]?.name || '');
  const [chapterTitle, setChapterTitle] = useState('');
  const [objective, setObjective] = useState('');
  const [startStr, setStartStr] = useState('09:00');
  const [durationMins, setDurationMins] = useState(60);
  const [formError, setFormError] = useState('');

  const [pendingCommitJustification, setPendingCommitJustification] = useState<{
    action: 'update' | 'delete';
    block: StudyBlock;
    reason: string;
  } | null>(null);

  const [dragState, setDragState] = useState<{
    blockId: string;
    mode: 'move' | 'resize';
    initialY: number;
    origStart: number;
    origEnd: number;
  } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const isToday = scheduleDate === getLocalDateString();
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const currentTimeTop = ((currentMins - DAY_START_MIN) / 60) * PX_PER_HOUR;

  const overlappingIds = useMemo(() => {
    const ids = new Set<string>();
    for (let i = 0; i < blocks.length; i++) {
      for (let j = i + 1; j < blocks.length; j++) {
        if (blocksOverlap(blocks[i], blocks[j])) {
          ids.add(blocks[i].id);
          ids.add(blocks[j].id);
        }
      }
    }
    return ids;
  }, [blocks]);

  const totalStudyMinutes = useMemo(
    () =>
      blocks
        .filter((b) => b.blockType === 'study')
        .reduce((acc, b) => acc + Math.max(0, b.endMinutes - b.startMinutes), 0),
    [blocks]
  );

  const totalBreakMinutes = useMemo(
    () =>
      blocks
        .filter((b) => b.blockType === 'break')
        .reduce((acc, b) => acc + Math.max(0, b.endMinutes - b.startMinutes), 0),
    [blocks]
  );

  const previewBlock =
    blocks.find((b) => b.id === (hoveredId || selectedId)) || null;
  const matchedSubject = subjects.find(
    (s) => s.name.toLowerCase() === subjectName.trim().toLowerCase()
  );
  const availableChapters = matchedSubject
    ? chapters.filter((c) => c.subjectId === matchedSubject.id)
    : chapters;

  const parseStartStr = (val: string): number => {
    const [hh, mm] = val.split(':').map(Number);
    return (hh || 0) * 60 + (mm || 0);
  };

  const handleCreateBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const startM = Math.max(DAY_START_MIN, Math.min(DAY_END_MIN - 15, parseStartStr(startStr)));
    const endM = Math.min(DAY_END_MIN, startM + Math.max(15, durationMins));

    if (blockType === 'study' && !subjectName.trim()) {
      setFormError('Choose or enter a subject for this study block.');
      return;
    }

    const candidate: StudyBlock = {
      id: '',
      scheduleDate,
      blockType,
      subjectId: matchedSubject?.id || null,
      chapterId:
        availableChapters.find((c) => c.title === chapterTitle.trim())?.id || null,
      subjectName: blockType === 'break' ? 'Recovery Break' : subjectName.trim(),
      chapterTitle: blockType === 'break' ? 'Rest & Reset' : chapterTitle.trim(),
      objective:
        objective.trim() ||
        (blockType === 'break' ? 'Step back from screens' : 'Deep focused execution'),
      startMinutes: startM,
      endMinutes: endM,
      status: 'planned',
      actualMinutes: 0,
      createdAt: new Date().toISOString(),
    };

    const conflict = blocks.find((b) => blocksOverlap(candidate, b));
    if (conflict) {
      setFormError(
        `Overlaps with ${conflict.subjectName} (${minsToTime(conflict.startMinutes)}–${minsToTime(
          conflict.endMinutes
        )}).`
      );
      return;
    }

    setFormError('');
    await onSaveBlock(candidate);
    setStartStr(minsToTime(Math.min(DAY_END_MIN - 60, endM)));
    setObjective('');
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragState) return;
    const deltaPx = e.clientY - dragState.initialY;
    const deltaMins = snapMinutes((deltaPx / PX_PER_HOUR) * 60);
    const block = blocks.find((b) => b.id === dragState.blockId);
    if (!block) return;

    let nextStart = dragState.origStart;
    let nextEnd = dragState.origEnd;
    const len = dragState.origEnd - dragState.origStart;

    if (dragState.mode === 'move') {
      nextStart = Math.max(DAY_START_MIN, Math.min(DAY_END_MIN - len, dragState.origStart + deltaMins));
      nextEnd = nextStart + len;
    } else {
      nextEnd = Math.max(dragState.origStart + 15, Math.min(DAY_END_MIN, dragState.origEnd + deltaMins));
    }

    if (nextStart === block.startMinutes && nextEnd === block.endMinutes) return;
    onSaveBlock({ ...block, startMinutes: nextStart, endMinutes: nextEnd });
  };

  const requestDelete = async (block: StudyBlock) => {
    if (block.status === 'committed') {
      setPendingCommitJustification({ action: 'delete', block, reason: '' });
      return;
    }
    await onDeleteBlock(block.id);
    if (selectedId === block.id) setSelectedId(null);
  };

  const requestDurationEdit = async (block: StudyBlock, newEnd: number) => {
    const updated = { ...block, endMinutes: Math.max(block.startMinutes + 15, newEnd) };
    if (block.status === 'committed') {
      setPendingCommitJustification({ action: 'update', block: updated, reason: '' });
      return;
    }
    await onSaveBlock(updated);
  };

  const hours = Array.from({ length: 19 }, (_, idx) => 5 + idx);
  const timelineHeight = ((DAY_END_MIN - DAY_START_MIN) / 60) * PX_PER_HOUR;

  return (
    <div className="mx-auto flex h-full w-full max-w-[1260px] flex-col gap-4 overflow-hidden px-10 pb-28 pt-2">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div>
          <p className="text-[10.5px] uppercase tracking-[0.24em] text-[#86A8AA]">
            Constellation Timeline
          </p>
          <h1 className="mt-1 text-2xl font-light tracking-tight text-[#F7F7FA]">
            Daily Orbit Architect
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-4 border-r border-white/[0.09] pr-4 text-xs">
            <span className="text-[#8C919B]">
              Study{' '}
              <strong className="tabular-nums font-medium text-[#F7F7FA]">
                {(totalStudyMinutes / 60).toFixed(1)}h
              </strong>
            </span>
            <span className="text-[#8C919B]">
              Breaks{' '}
              <strong className="tabular-nums font-medium text-[#86A8AA]">
                {totalBreakMinutes}m
              </strong>
            </span>
          </div>

          <input
            type="date"
            value={scheduleDate}
            onChange={(e) => onChangeDate(e.target.value)}
            className="lockd-input rounded-full px-3.5 py-1.5 text-xs"
          />

          <button
            type="button"
            disabled={blocks.length === 0 || overlappingIds.size > 0}
            onClick={onCommitAndLock}
            className="diffraction-btn inline-flex items-center gap-2 rounded-full border border-[#DFC9A6]/40 bg-white/[0.06] px-5 py-2 text-xs font-medium tracking-[0.12em] text-[#F7F7FA] uppercase disabled:opacity-40"
          >
            <Lock className="h-3.5 w-3.5 text-[#DFC9A6]" />
            Lock In
          </button>
        </div>
      </div>

      {overlappingIds.size > 0 && (
        <div className="flex items-center gap-2 border-b border-[#DFC9A6]/35 pb-2.5 text-xs text-[#F2E5CE]">
          <AlertTriangle className="h-3.5 w-3.5 text-[#DFC9A6]" />
          Orbital overlap detected. Drag or resize conflicting blocks before committing.
        </div>
      )}

      {/* Split Layout: Constellation Timeline + Composer / Preview */}
      <div className="grid min-h-0 flex-1 grid-cols-12 gap-6">
        <div
          ref={timelineRef}
          onPointerMove={handlePointerMove}
          onPointerUp={() => setDragState(null)}
          onPointerLeave={() => setDragState(null)}
          className="col-span-8 overflow-y-auto pr-2 select-none"
        >
          <div className="relative" style={{ height: `${timelineHeight}px` }}>
            {/* Constellation vertical meridian spine */}
            <div className="absolute bottom-0 left-[68px] top-0 w-[1px] bg-gradient-to-b from-white/15 via-white/[0.08] to-transparent" />

            {hours.map((hr) => {
              const top = ((hr * 60 - DAY_START_MIN) / 60) * PX_PER_HOUR;
              return (
                <div
                  key={hr}
                  style={{ top: `${top}px` }}
                  className="absolute left-0 right-0 flex items-start border-t border-white/[0.045]"
                >
                  <span className="-mt-2.5 w-14 pr-3 text-right tabular-nums text-[10.5px] text-[#666B75]">
                    {String(hr).padStart(2, '0')}:00
                  </span>
                </div>
              );
            })}

            {/* Live Current-Time Celestial Line */}
            {isToday && currentMins >= DAY_START_MIN && currentMins <= DAY_END_MIN && (
              <div
                style={{ top: `${currentTimeTop}px` }}
                className="pointer-events-none absolute left-14 right-0 z-20 flex items-center"
              >
                <span className=" -ml-[1px] flex items-center justify-center">
                  <OpticalStarNode size={16} variant="bright" />
                </span>
                <div className="h-[1px] flex-1 bg-gradient-to-r from-[#DFC9A6]/75 via-[#86A8AA]/30 to-transparent" />
                <span className="ml-2 tabular-nums text-[10px] tracking-widest text-[#DFC9A6]">
                  {minsToTime(currentMins)}
                </span>
              </div>
            )}

            {/* Constellation Study & Break Blocks */}
            {blocks.map((b) => {
              const top = ((b.startMinutes - DAY_START_MIN) / 60) * PX_PER_HOUR;
              const height = Math.max(
                30,
                ((b.endMinutes - b.startMinutes) / 60) * PX_PER_HOUR
              );
              const isBreak = b.blockType === 'break';
              const isOverlap = overlappingIds.has(b.id);
              const isSelected = selectedId === b.id;
              const isCompleted = b.status === 'completed';

              return (
                <div
                  key={b.id}
                  onMouseEnter={() => setHoveredId(b.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => setSelectedId(b.id)}
                  style={{ top: `${top}px`, height: `${height}px` }}
                  className={`group smoked-glass absolute left-[84px] right-2 flex flex-col justify-between rounded-xl px-4 py-2 transition ${
                    isOverlap
                      ? 'border-[#DFC9A6]'
                      : isBreak
                      ? 'border-[#86A8AA]/25'
                      : isCompleted
                      ? 'border-[#F2E5CE]/35'
                      : 'border-white/[0.11]'
                  } ${isSelected ? 'ring-1 ring-[#DFC9A6]/45' : ''}`}
                >
                  {/* Meridian Constellation Star Anchor */}
                  <span className="pointer-events-none absolute -left-[25px] top-3">
                    <OpticalStarNode
                      size={isCompleted ? 18 : 14}
                      variant={
                        isCompleted
                          ? 'bright'
                          : isBreak
                          ? 'teal'
                          : b.status === 'committed'
                          ? 'champagne'
                          : 'dim'
                      }
                    />
                  </span>

                  <div className="flex items-start justify-between gap-2">
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDragState({
                          blockId: b.id,
                          mode: 'move',
                          initialY: e.clientY,
                          origStart: b.startMinutes,
                          origEnd: b.endMinutes,
                        });
                      }}
                      className="flex flex-1 cursor-grab items-center gap-2 active:cursor-grabbing"
                    >
                      <GripVertical className="h-3.5 w-3.5 shrink-0 text-white/25" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 truncate text-xs font-medium text-[#F7F7FA]">
                          {isBreak && <Coffee className="h-3 w-3 text-[#86A8AA]" />}
                          <span className="truncate">{b.subjectName}</span>
                          {b.chapterTitle && !isBreak && (
                            <span className="truncate font-light text-[#8C919B]">
                              · {b.chapterTitle}
                            </span>
                          )}
                        </div>
                        {height >= 48 && b.objective && (
                          <p className="truncate text-[11px] text-[#8C919B]">{b.objective}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="tabular-nums text-[11px] text-[#8C919B]">
                        {minsToTime(b.startMinutes)}–{minsToTime(b.endMinutes)}
                      </span>
                      {b.status === 'committed' && (
                        <Lock className="h-3 w-3 text-[#DFC9A6]" />
                      )}
                      {!isBreak && !isCompleted && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartBlock(b);
                          }}
                          className="rounded-full border border-[#DFC9A6]/35 px-2.5 py-0.5 text-[10.5px] text-[#F7F7FA] opacity-0 transition group-hover:opacity-100 hover:bg-white/[0.08]"
                        >
                          Lock In
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          requestDelete(b);
                        }}
                        className="text-[#666B75] opacity-0 transition group-hover:opacity-100 hover:text-[#DFC9A6]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setDragState({
                        blockId: b.id,
                        mode: 'resize',
                        initialY: e.clientY,
                        origStart: b.startMinutes,
                        origEnd: b.endMinutes,
                      });
                    }}
                    title="Drag bottom edge to resize duration"
                    className="h-2 w-full cursor-ns-resize"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Composer & Live Session Preview */}
        <div className="col-span-4 flex flex-col gap-5 overflow-y-auto border-l border-white/[0.08] pl-6">
          <form onSubmit={handleCreateBlock} className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs uppercase tracking-[0.18em] text-[#8C919B]">
                Plot Session
              </h2>
              <div className="flex rounded-full border border-white/[0.1] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setBlockType('study')}
                  className={`rounded-full px-3 py-1 transition ${
                    blockType === 'study'
                      ? 'bg-white/[0.1] text-[#F7F7FA]'
                      : 'text-[#8C919B]'
                  }`}
                >
                  Study
                </button>
                <button
                  type="button"
                  onClick={() => setBlockType('break')}
                  className={`rounded-full px-3 py-1 transition ${
                    blockType === 'break'
                      ? 'bg-[#86A8AA]/20 text-[#86A8AA]'
                      : 'text-[#8C919B]'
                  }`}
                >
                  Break
                </button>
              </div>
            </div>

            {blockType === 'study' && (
              <>
                <input
                  type="text"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  list="planner-subjects"
                  placeholder="Subject"
                  className="lockd-input w-full rounded-xl px-3.5 py-2.5 text-xs"
                />
                <datalist id="planner-subjects">
                  {subjects.map((s) => (
                    <option key={s.id} value={s.name} />
                  ))}
                </datalist>

                <input
                  type="text"
                  value={chapterTitle}
                  onChange={(e) => setChapterTitle(e.target.value)}
                  list="planner-chapters"
                  placeholder="Linked chapter"
                  className="lockd-input w-full rounded-xl px-3.5 py-2.5 text-xs"
                />
                <datalist id="planner-chapters">
                  {availableChapters.map((c) => (
                    <option key={c.id} value={c.title} />
                  ))}
                </datalist>
              </>
            )}

            <input
              type="text"
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder={
                blockType === 'break'
                  ? 'Break note (walk, hydrate)'
                  : 'Academic objective'
              }
              className="lockd-input w-full rounded-xl px-3.5 py-2.5 text-xs"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[10.5px] uppercase tracking-wider text-[#666B75]">
                  Start
                </label>
                <input
                  type="time"
                  value={startStr}
                  onChange={(e) => setStartStr(e.target.value)}
                  className="lockd-input w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] uppercase tracking-wider text-[#666B75]">
                  Duration (min)
                </label>
                <input
                  type="number"
                  min={15}
                  max={240}
                  step={15}
                  value={durationMins}
                  onChange={(e) => setDurationMins(Number(e.target.value) || 30)}
                  className="lockd-input w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            {formError && <p className="text-[11.5px] text-[#DFC9A6]">{formError}</p>}

            <button
              type="submit"
              className="diffraction-btn flex w-full items-center justify-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.04] py-2.5 text-xs font-medium text-[#F7F7FA]"
            >
              <Plus className="h-3.5 w-3.5 text-[#DFC9A6]" /> Add Node
            </button>
          </form>

          {/* Hover / Selected Session Preview */}
          {previewBlock && (
            <div className="border-t border-white/[0.08] pt-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-[10.5px] uppercase tracking-[0.18em] text-[#86A8AA]">
                  Session Preview
                </p>
                <span className="text-[11px] uppercase tracking-wider text-[#DFC9A6]">
                  {previewBlock.status}
                </span>
              </div>
              <div className="text-sm font-medium text-[#F7F7FA]">
                {previewBlock.subjectName}
              </div>
              {previewBlock.chapterTitle && (
                <div className="text-xs text-[#9CA3AF]">{previewBlock.chapterTitle}</div>
              )}
              {previewBlock.objective && (
                <p className="text-xs font-light text-[#8C919B]">{previewBlock.objective}</p>
              )}
              <div className="tabular-nums text-xs text-[#DFC9A6]">
                {minsToTime(previewBlock.startMinutes)} – {minsToTime(previewBlock.endMinutes)} (
                {previewBlock.endMinutes - previewBlock.startMinutes} min)
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                {[30, 45, 60, 90].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() =>
                      requestDurationEdit(previewBlock, previewBlock.startMinutes + m)
                    }
                    className="flex-1 rounded-full border border-white/[0.09] py-1 text-[11px] tabular-nums text-[#8C919B] hover:border-[#DFC9A6]/40 hover:text-[#F7F7FA]"
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Committed Schedule Modification Accountability Modal */}
      {pendingCommitJustification && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="smoked-glass-elevated w-full max-w-md rounded-2xl p-6">
            <p className="text-[10.5px] uppercase tracking-[0.2em] text-[#DFC9A6]">
              Committed Schedule Change
            </p>
            <h3 className="mt-1.5 text-base font-light text-[#F7F7FA]">
              Confirm academic reason for modifying &ldquo;{pendingCommitJustification.block.subjectName}&rdquo;
            </h3>
            <p className="mt-1.5 text-xs text-[#8C919B]">
              State why this adjustment preserves your academic intent today.
            </p>
            <input
              type="text"
              value={pendingCommitJustification.reason}
              onChange={(e) =>
                setPendingCommitJustification({
                  ...pendingCommitJustification,
                  reason: e.target.value,
                })
              }
              placeholder="e.g., Lab rescheduled / shifting calculus block"
              className="lockd-input mt-4 w-full rounded-xl px-3.5 py-2.5 text-xs"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingCommitJustification(null)}
                className="px-4 py-2 text-xs text-[#8C919B] hover:text-[#F7F7FA]"
              >
                Keep Original
              </button>
              <button
                type="button"
                disabled={!pendingCommitJustification.reason.trim()}
                onClick={async () => {
                  const pending = pendingCommitJustification;
                  setPendingCommitJustification(null);
                  if (pending.action === 'delete') {
                    await onDeleteBlock(pending.block.id);
                  } else {
                    await onSaveBlock(pending.block);
                  }
                }}
                className="diffraction-btn rounded-full border border-[#DFC9A6]/45 bg-white/[0.06] px-5 py-2 text-xs font-medium text-[#F7F7FA] disabled:opacity-40"
              >
                Apply Change
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
