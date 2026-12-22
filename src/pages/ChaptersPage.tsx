import React, { useState } from 'react';
import { Lock, Plus, Trash2 } from 'lucide-react';
import { OpticalStarNode } from '../components/OpticalStarNode';
import { Chapter, ChapterStatus, Subject } from '../types/lockd';

interface ChaptersPageProps {
  subjects: Subject[];
  chapters: Chapter[];
  onSaveSubject: (subject: Subject) => Promise<void>;
  onDeleteSubject: (subjectId: string) => Promise<void>;
  onSaveChapter: (chapter: Chapter) => Promise<void>;
  onDeleteChapter: (chapterId: string) => Promise<void>;
  onLockChapter: (subjectName: string, chapterTitle: string) => void;
}

const STATUS_META: { id: ChapterStatus; label: string }[] = [
  { id: 'not_started', label: 'Not started' },
  { id: 'in_progress', label: 'In progress' },
  { id: 'completed', label: 'Completed' },
  { id: 'revision_required', label: 'Revision required' },
];

export const ChaptersPage: React.FC<ChaptersPageProps> = ({
  subjects,
  chapters,
  onSaveSubject,
  onDeleteSubject,
  onSaveChapter,
  onDeleteChapter,
  onLockChapter,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    subjects[0]?.id || 'all'
  );
  const [statusFilter, setStatusFilter] = useState<ChapterStatus | 'all'>('all');
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newChapterTitle, setNewChapterTitle] = useState('');
  const [newChapterSubjectId, setNewChapterSubjectId] = useState(subjects[0]?.id || '');

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim()) return;
    await onSaveSubject({
      id: '',
      name: newSubjectName.trim(),
      accent: 'champagne',
      examName: '',
      examDate: '',
      targetHours: 25,
      createdAt: new Date().toISOString(),
    });
    setNewSubjectName('');
  };

  const handleAddChapter = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetSub =
      newChapterSubjectId ||
      (selectedSubjectId !== 'all' ? selectedSubjectId : subjects[0]?.id);
    if (!newChapterTitle.trim() || !targetSub) return;

    await onSaveChapter({
      id: '',
      subjectId: targetSub,
      title: newChapterTitle.trim(),
      status: 'not_started',
      notes: '',
      estimatedMinutes: 90,
      completedAt: null,
      updatedAt: new Date().toISOString(),
    });
    setNewChapterTitle('');
  };

  const filteredChapters = chapters.filter((ch) => {
    if (selectedSubjectId !== 'all' && ch.subjectId !== selectedSubjectId) return false;
    if (statusFilter !== 'all' && ch.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="mx-auto flex h-full w-full max-w-[1260px] flex-col gap-5 overflow-hidden px-10 pb-28 pt-2">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-4">
        <div>
          <p className="text-[10.5px] uppercase tracking-[0.24em] text-[#86A8AA]">
            Syllabus Constellation
          </p>
          <h1 className="mt-1 text-2xl font-light tracking-tight text-[#F7F7FA]">
            Subjects & Chapters
          </h1>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`rounded-full px-3.5 py-1.5 text-xs transition ${
              statusFilter === 'all'
                ? 'border border-white/[0.15] bg-white/[0.06] text-[#F7F7FA]'
                : 'text-[#8C919B] hover:text-[#F7F7FA]'
            }`}
          >
            All ({chapters.length})
          </button>
          {STATUS_META.map(({ id, label }) => {
            const count = chapters.filter((c) => c.status === id).length;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setStatusFilter(id)}
                className={`rounded-full px-3.5 py-1.5 text-xs transition ${
                  statusFilter === id
                    ? 'border border-[#DFC9A6]/40 bg-white/[0.06] text-[#F7F7FA]'
                    : 'text-[#8C919B] hover:text-[#F7F7FA]'
                }`}
              >
                {label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-12 gap-8">
        {/* Left: Slim Subject Meridian Rail */}
        <div className="col-span-4 flex flex-col">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#8C919B]">
            Disciplines
          </p>

          <div className="mt-3 flex-1 space-y-1 overflow-y-auto pr-2">
            <button
              type="button"
              onClick={() => setSelectedSubjectId('all')}
              className={`flex w-full items-center justify-between border-b border-white/[0.05] px-2 py-3 text-xs transition ${
                selectedSubjectId === 'all'
                  ? 'text-[#F7F7FA] font-medium'
                  : 'text-[#8C919B] hover:text-[#F7F7FA]'
              }`}
            >
              <span>All Subjects</span>
              <span className="tabular-nums">{chapters.length}</span>
            </button>

            {subjects.map((sub) => {
              const count = chapters.filter((c) => c.subjectId === sub.id).length;
              const done = chapters.filter(
                (c) => c.subjectId === sub.id && c.status === 'completed'
              ).length;
              const active = selectedSubjectId === sub.id;
              return (
                <div
                  key={sub.id}
                  onClick={() => {
                    setSelectedSubjectId(sub.id);
                    setNewChapterSubjectId(sub.id);
                  }}
                  className={`group flex cursor-pointer items-center justify-between border-b border-white/[0.05] px-2 py-3 text-xs transition ${
                    active ? 'text-[#F7F7FA]' : 'text-[#8C919B] hover:text-[#F7F7FA]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <OpticalStarNode
                      size={12}
                      variant={active ? 'bright' : done > 0 ? 'champagne' : 'dim'}
                    />
                    <div>
                      <div className="font-medium">{sub.name}</div>
                      <div className="text-[10.5px] text-[#666B75]">
                        {done}/{count} luminous
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSubject(sub.id);
                    }}
                    className="opacity-0 transition group-hover:opacity-100 hover:text-[#DFC9A6]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleAddSubject} className="mt-3 flex gap-2 pt-2">
            <input
              type="text"
              value={newSubjectName}
              onChange={(e) => setNewSubjectName(e.target.value)}
              placeholder="New subject..."
              className="lockd-input flex-1 rounded-full px-4 py-2 text-xs"
            />
            <button
              type="submit"
              className="diffraction-btn rounded-full border border-white/[0.14] px-3.5 text-xs text-[#F7F7FA]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>

        {/* Right: Chapter Star Registry */}
        <div className="col-span-8 flex flex-col border-l border-white/[0.08] pl-8">
          <form onSubmit={handleAddChapter} className="flex gap-2 pb-4 border-b border-white/[0.08]">
            <select
              value={
                newChapterSubjectId ||
                (selectedSubjectId !== 'all' ? selectedSubjectId : subjects[0]?.id || '')
              }
              onChange={(e) => setNewChapterSubjectId(e.target.value)}
              className="lockd-input rounded-full px-3.5 py-2 text-xs"
            >
              {subjects.length === 0 && <option value="">Add a subject first</option>}
              {subjects.map((s) => (
                <option key={s.id} value={s.id} className="bg-[#0B0C0F]">
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newChapterTitle}
              onChange={(e) => setNewChapterTitle(e.target.value)}
              placeholder="Add chapter title..."
              className="lockd-input flex-1 rounded-full px-4 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={subjects.length === 0}
              className="diffraction-btn inline-flex items-center gap-1.5 rounded-full border border-[#DFC9A6]/40 bg-white/[0.04] px-4 py-2 text-xs font-medium text-[#F7F7FA] disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5 text-[#DFC9A6]" /> Add Chapter
            </button>
          </form>

          <div className="mt-2 flex-1 divide-y divide-white/[0.06] overflow-y-auto pr-1">
            {filteredChapters.length === 0 ? (
              <div className="py-16 text-center text-xs text-[#666B75]">
                No chapters match this filter.
              </div>
            ) : (
              filteredChapters.map((ch) => {
                const sub = subjects.find((s) => s.id === ch.subjectId);
                return (
                  <div
                    key={ch.id}
                    className="flex items-center justify-between py-3.5"
                  >
                    <div className="flex items-center gap-3.5">
                      <OpticalStarNode
                        size={ch.status === 'completed' ? 18 : 14}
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
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10.5px] uppercase tracking-wider text-[#86A8AA]">
                            {sub?.name || 'Subject'}
                          </span>
                          <span className="text-sm font-light text-[#F7F7FA]">
                            {ch.title}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10.5px] text-[#666B75]">
                          Updated {new Date(ch.updatedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <select
                        value={ch.status}
                        onChange={(e) =>
                          onSaveChapter({
                            ...ch,
                            status: e.target.value as ChapterStatus,
                          })
                        }
                        className="lockd-input rounded-full px-3 py-1.5 text-[11px]"
                      >
                        {STATUS_META.map((st) => (
                          <option key={st.id} value={st.id} className="bg-[#0B0C0F]">
                            {st.label}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => onLockChapter(sub?.name || 'Study', ch.title)}
                        className="diffraction-btn inline-flex items-center gap-1 rounded-full border border-white/[0.12] px-3 py-1.5 text-[11px] text-[#F7F7FA]"
                      >
                        <Lock className="h-3 w-3 text-[#DFC9A6]" /> Lock
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteChapter(ch.id)}
                        className="p-1 text-[#666B75] hover:text-[#DFC9A6]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
