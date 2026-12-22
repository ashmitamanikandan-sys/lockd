import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { Chapter, Subject } from '../types/lockd';

interface InstantLockdownModalProps {
  open: boolean;
  subjects: Subject[];
  chapters: Chapter[];
  onClose: () => void;
  onConfirm: (payload: {
    subjectName: string;
    chapterTitle: string;
    objective: string;
    durationMinutes: number;
  }) => void;
}

const PRESET_DURATIONS = [25, 45, 60, 90, 120];

export const InstantLockdownModal: React.FC<InstantLockdownModalProps> = ({
  open,
  subjects,
  chapters,
  onClose,
  onConfirm,
}) => {
  const [subjectName, setSubjectName] = useState(subjects[0]?.name || '');
  const [chapterTitle, setChapterTitle] = useState('');
  const [objective, setObjective] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [error, setError] = useState('');

  if (!open) return null;

  const selectedSubject = subjects.find(
    (s) => s.name.toLowerCase() === subjectName.trim().toLowerCase()
  );
  const matchingChapters = selectedSubject
    ? chapters.filter((c) => c.subjectId === selectedSubject.id)
    : [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!objective.trim()) {
      setError('State a concrete academic objective before activating lockdown.');
      return;
    }
    if (durationMinutes < 5 || durationMinutes > 360) {
      setError('Choose a session duration between 5 and 360 minutes.');
      return;
    }
    onConfirm({
      subjectName: subjectName.trim() || 'Focused Study',
      chapterTitle: chapterTitle.trim() || 'Unscheduled Deep Work',
      objective: objective.trim(),
      durationMinutes,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="smoked-glass-elevated w-full max-w-lg rounded-2xl p-6">
        <div className="flex items-start justify-between border-b border-white/[0.08] pb-4">
          <div>
            <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#86A8AA]">
              Instant Lockdown
            </p>
            <h2 className="mt-1 text-lg font-light text-[#F7F7FA]">
              Commit an unscheduled session
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-[#8C919B] transition hover:bg-white/[0.06] hover:text-[#F7F7FA]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-[11px] uppercase tracking-wider text-[#8C919B]">
                Subject
              </label>
              <input
                type="text"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                list="instant-subjects"
                placeholder="e.g., Organic Chemistry"
                className="lockd-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              <datalist id="instant-subjects">
                {subjects.map((s) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] uppercase tracking-wider text-[#8C919B]">
                Chapter (optional)
              </label>
              <input
                type="text"
                value={chapterTitle}
                onChange={(e) => setChapterTitle(e.target.value)}
                list="instant-chapters"
                placeholder="e.g., Reaction Mechanisms"
                className="lockd-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              <datalist id="instant-chapters">
                {matchingChapters.map((c) => (
                  <option key={c.id} value={c.title} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] uppercase tracking-wider text-[#8C919B]">
              Academic objective <span className="text-[#DFC9A6]">*</span>
            </label>
            <input
              type="text"
              value={objective}
              onChange={(e) => {
                setObjective(e.target.value);
                setError('');
              }}
              placeholder="e.g., Complete 25 past-paper problems without hints"
              className="lockd-input w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-[11px] uppercase tracking-wider text-[#8C919B]">
                Duration (minutes)
              </label>
              <span className="tabular-nums text-xs text-[#DFC9A6]">
                {durationMinutes} min
              </span>
            </div>
            <div className="flex items-center gap-2">
              {PRESET_DURATIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDurationMinutes(mins)}
                  className={`flex-1 rounded-full border py-2 text-xs font-medium tabular-nums transition ${
                    durationMinutes === mins
                      ? 'border-[#DFC9A6]/50 bg-white/[0.08] text-[#F7F7FA]'
                      : 'border-white/[0.08] bg-transparent text-[#8C919B] hover:border-white/[0.18] hover:text-[#F7F7FA]'
                  }`}
                >
                  {mins}m
                </button>
              ))}
              <input
                type="number"
                min={5}
                max={360}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value) || 30)}
                className="lockd-input w-20 rounded-full px-2.5 py-2 text-center text-xs tabular-nums"
              />
            </div>
          </div>

          {error && <p className="text-xs text-[#DFC9A6]">{error}</p>}

          <div className="flex items-center justify-between border-t border-white/[0.08] pt-4">
            <p className="text-[11px] text-[#8C919B]">
              Enforces strict lockdown until completion or bedtime.
            </p>
            <button
              type="submit"
              className="diffraction-btn flex items-center gap-2 rounded-full border border-[#DFC9A6]/45 bg-white/[0.07] px-5 py-2.5 text-xs font-medium tracking-[0.12em] text-[#F7F7FA] uppercase"
            >
              <Lock className="h-3.5 w-3.5 text-[#DFC9A6]" />
              Activate
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
