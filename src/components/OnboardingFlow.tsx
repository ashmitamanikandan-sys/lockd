import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, Check, ChevronLeft, Laptop, Plus, Smartphone, Tablet, X } from 'lucide-react';
import { OpticalStarNode } from './OpticalStarNode';
import { Chapter, DeviceEntry, ExamInfo, Subject, UserProfile } from '../types/lockd';

interface OnboardingFlowProps {
  initialProfile: UserProfile;
  onComplete: (
    profile: UserProfile,
    subjects: Subject[],
    chapters: Chapter[]
  ) => Promise<void>;
}

const LEVELS = [
  'High School / A-Levels / IB',
  'Undergraduate',
  'Postgraduate / Masters',
  'Competitive Entrance (JEE / NEET / SAT / MCAT)',
  'Doctoral / Research',
];

const SUGGESTED_SUBJECTS = [
  'Physics',
  'Mathematics',
  'Organic Chemistry',
  'Computer Science',
  'Biology',
  'Economics',
  'Literature',
];

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  initialProfile,
  onComplete,
}) => {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [nickname, setNickname] = useState(initialProfile.nickname || '');
  const [academicLevel, setAcademicLevel] = useState(initialProfile.academicLevel || '');
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectDraft, setSubjectDraft] = useState('');

  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [chapterDraft, setChapterDraft] = useState('');

  const [exams, setExams] = useState<ExamInfo[]>(initialProfile.upcomingExams);
  const [examName, setExamName] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examScore, setExamScore] = useState('');

  const [targets, setTargets] = useState<string[]>(initialProfile.academicTargets);
  const [targetDraft, setTargetDraft] = useState('');

  const [universities, setUniversities] = useState<string[]>(initialProfile.dreamUniversities);
  const [uniDraft, setUniDraft] = useState('');

  const [careerAmbitions, setCareerAmbitions] = useState(initialProfile.careerAmbitions || '');
  const [bedtime, setBedtime] = useState(initialProfile.bedtime || '23:00');
  const [devices, setDevices] = useState<DeviceEntry[]>(
    initialProfile.connectedDevices.length > 0
      ? initialProfile.connectedDevices
      : [
          { id: 'win-local', name: 'Windows Laptop', platform: 'windows', status: 'active' },
          { id: 'android-companion', name: 'Android Phone', platform: 'android', status: 'planned' },
          { id: 'ipad-companion', name: 'iPad', platform: 'ipad', status: 'planned' },
        ]
  );

  const totalSteps = 10;

  const addSubject = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    if (subjects.some((s) => s.name.toLowerCase() === clean.toLowerCase())) return;
    const accents: Subject['accent'][] = ['champagne', 'teal', 'platinum', 'silver'];
    const created: Subject = {
      id: crypto.randomUUID(),
      name: clean,
      accent: accents[subjects.length % accents.length],
      examName: '',
      examDate: '',
      targetHours: 25,
      createdAt: new Date().toISOString(),
    };
    const next = [...subjects, created];
    setSubjects(next);
    if (!selectedSubjectId) setSelectedSubjectId(created.id);
    setSubjectDraft('');
  };

  const addChapter = () => {
    const clean = chapterDraft.trim();
    const targetSub = selectedSubjectId || subjects[0]?.id;
    if (!clean || !targetSub) return;
    setChapters([
      ...chapters,
      {
        id: crypto.randomUUID(),
        subjectId: targetSub,
        title: clean,
        status: 'not_started',
        notes: '',
        estimatedMinutes: 90,
        completedAt: null,
        updatedAt: new Date().toISOString(),
      },
    ]);
    setChapterDraft('');
  };

  const addExam = () => {
    if (!examName.trim()) return;
    setExams([
      ...exams,
      {
        id: crypto.randomUUID(),
        name: examName.trim(),
        date: examDate || 'Upcoming',
        targetScore: examScore.trim() || 'Excellence',
      },
    ]);
    setExamName('');
    setExamDate('');
    setExamScore('');
  };

  const addTarget = () => {
    const clean = targetDraft.trim();
    if (!clean) return;
    setTargets([...targets, clean]);
    setTargetDraft('');
  };

  const addUniversity = () => {
    const clean = uniDraft.trim();
    if (!clean) return;
    setUniversities([...universities, clean]);
    setUniDraft('');
  };

  const toggleDevice = (platform: string) => {
    setDevices((prev) =>
      prev.map((d) =>
        d.platform === platform && platform !== 'windows'
          ? { ...d, status: d.status === 'planned' ? 'disabled' : 'planned' }
          : d
      )
    );
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      const updatedProfile: UserProfile = {
        ...initialProfile,
        nickname: nickname.trim() || 'Scholar',
        academicLevel: academicLevel.trim() || 'Academic Focus',
        upcomingExams: exams,
        academicTargets: targets,
        dreamUniversities: universities,
        careerAmbitions: careerAmbitions.trim(),
        bedtime: bedtime || '23:00',
        connectedDevices: devices.filter((d) => d.status !== 'disabled'),
        onboardingCompleted: true,
        updatedAt: new Date().toISOString(),
      };
      await onComplete(updatedProfile, subjects, chapters);
    } finally {
      setSaving(false);
    }
  };

  const nextStep = () => {
    if (step < totalSteps - 1) setStep((s) => s + 1);
    else handleFinish();
  };

  const isOptional = step >= 3 && step <= 7;

  return (
    <div className="relative z-20 flex h-full w-full flex-col items-center justify-center px-6">
      <div className="w-full max-w-2xl">
        {/* Constellation calibration progress */}
        <div className="mb-8 flex items-center justify-between">
          <span className="text-[10.5px] uppercase tracking-[0.26em] text-[#86A8AA]">
            Instrument Calibration · {String(step + 1).padStart(2, '0')} / {totalSteps}
          </span>
          <div className="flex items-center gap-2">
            {Array.from({ length: totalSteps }).map((_, idx) => (
              <span key={idx} className="flex items-center justify-center">
                {idx === step ? (
                  <OpticalStarNode size={14} variant="bright" />
                ) : (
                  <span
                    className={`h-1 w-1 rounded-full transition-colors ${
                      idx < step ? 'bg-[#DFC9A6]' : 'bg-white/15'
                    }`}
                  />
                )}
              </span>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="smoked-glass-elevated rounded-2xl p-8"
          >
            {step === 0 && (
              <div>
                <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#86A8AA]">
                  Identity
                </p>
                <h2 className="mt-2 text-3xl font-light tracking-tight text-[#F7F7FA]">
                  What should lockd. call you?
                </h2>
                <p className="mt-2 text-sm font-light text-[#8C919B]">
                  Your name anchors every commitment and focus session.
                </p>
                <input
                  autoFocus
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && nextStep()}
                  placeholder="Preferred nickname"
                  className="lockd-input mt-6 w-full rounded-xl px-4 py-3.5 text-base"
                />
              </div>
            )}

            {step === 1 && (
              <div>
                <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#86A8AA]">
                  Academic Stage
                </p>
                <h2 className="mt-2 text-3xl font-light tracking-tight text-[#F7F7FA]">
                  Where are you focusing right now{nickname ? `, ${nickname}` : ''}?
                </h2>
                <div className="mt-6 grid gap-2.5">
                  {LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setAcademicLevel(lvl)}
                      className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition ${
                        academicLevel === lvl
                          ? 'border-[#DFC9A6]/50 bg-white/[0.06] text-[#F7F7FA]'
                          : 'border-white/[0.08] bg-transparent text-[#8C919B] hover:border-white/[0.18] hover:text-[#F7F7FA]'
                      }`}
                    >
                      <span>{lvl}</span>
                      {academicLevel === lvl && <Check className="h-4 w-4 text-[#DFC9A6]" />}
                    </button>
                  ))}
                  <input
                    type="text"
                    value={academicLevel}
                    onChange={(e) => setAcademicLevel(e.target.value)}
                    placeholder="Or specify your exact program..."
                    className="lockd-input mt-1 w-full rounded-xl px-4 py-3 text-sm"
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#86A8AA]">
                  Curriculum
                </p>
                <h2 className="mt-2 text-3xl font-light tracking-tight text-[#F7F7FA]">
                  Which subjects are you protecting time for?
                </h2>
                <div className="mt-5 flex gap-2">
                  <input
                    type="text"
                    value={subjectDraft}
                    onChange={(e) => setSubjectDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addSubject(subjectDraft);
                      }
                    }}
                    placeholder="Add a subject (e.g., Linear Algebra)"
                    className="lockd-input flex-1 rounded-xl px-4 py-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => addSubject(subjectDraft)}
                    className="rounded-xl border border-white/[0.14] bg-white/[0.05] px-4 text-sm text-[#F7F7FA] hover:bg-white/[0.09]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {SUGGESTED_SUBJECTS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => addSubject(s)}
                      className="rounded-full border border-white/[0.09] bg-transparent px-3 py-1.5 text-xs text-[#8C919B] transition hover:border-[#DFC9A6]/40 hover:text-[#F7F7FA]"
                    >
                      + {s}
                    </button>
                  ))}
                </div>

                {subjects.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2 border-t border-white/[0.08] pt-4">
                    {subjects.map((sub) => (
                      <span
                        key={sub.id}
                        className="inline-flex items-center gap-2 rounded-full border border-[#DFC9A6]/40 bg-white/[0.05] px-3.5 py-1.5 text-xs text-[#F7F7FA]"
                      >
                        {sub.name}
                        <button
                          type="button"
                          onClick={() =>
                            setSubjects((prev) => prev.filter((item) => item.id !== sub.id))
                          }
                          className="text-[#8C919B] hover:text-[#F7F7FA]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 3 && (
              <div>
                <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#86A8AA]">
                  Chapters
                </p>
                <h2 className="mt-2 text-3xl font-light tracking-tight text-[#F7F7FA]">
                  Add key chapters currently on your desk.
                </h2>
                <p className="mt-1.5 text-sm font-light text-[#8C919B]">
                  Each completed chapter becomes a luminous point in your constellation.
                </p>

                {subjects.length === 0 ? (
                  <p className="mt-6 rounded-xl border border-white/[0.08] p-4 text-sm text-[#8C919B]">
                    No subjects added yet — skip this step or go back to add a subject first.
                  </p>
                ) : (
                  <>
                    <div className="mt-5 flex gap-2">
                      <select
                        value={selectedSubjectId || subjects[0]?.id}
                        onChange={(e) => setSelectedSubjectId(e.target.value)}
                        className="lockd-input rounded-xl px-3 py-3 text-sm"
                      >
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id} className="bg-[#0B0C0F]">
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={chapterDraft}
                        onChange={(e) => setChapterDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addChapter();
                          }
                        }}
                        placeholder="Chapter title"
                        className="lockd-input flex-1 rounded-xl px-4 py-3 text-sm"
                      />
                      <button
                        type="button"
                        onClick={addChapter}
                        className="rounded-xl border border-white/[0.14] bg-white/[0.05] px-4 text-sm text-[#F7F7FA]"
                      >
                        Add
                      </button>
                    </div>
                    {chapters.length > 0 && (
                      <div className="mt-4 max-h-40 space-y-1.5 overflow-y-auto pr-1">
                        {chapters.map((ch) => {
                          const sub = subjects.find((s) => s.id === ch.subjectId);
                          return (
                            <div
                              key={ch.id}
                              className="flex items-center justify-between border-b border-white/[0.06] py-2 text-xs"
                            >
                              <span>
                                <span className="text-[#DFC9A6]">{sub?.name}</span> · {ch.title}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setChapters((prev) => prev.filter((c) => c.id !== ch.id))
                                }
                                className="text-[#8C919B] hover:text-[#F7F7FA]"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {step === 4 && (
              <div>
                <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#86A8AA]">
                  Upcoming Examinations
                </p>
                <h2 className="mt-2 text-3xl font-light tracking-tight text-[#F7F7FA]">
                  Which milestones are on your horizon?
                </h2>
                <div className="mt-5 grid grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={examName}
                    onChange={(e) => setExamName(e.target.value)}
                    placeholder="Exam (e.g., Finals, JEE Adv)"
                    className="lockd-input col-span-5 rounded-xl px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="lockd-input col-span-4 rounded-xl px-3 py-2.5 text-sm"
                  />
                  <input
                    type="text"
                    value={examScore}
                    onChange={(e) => setExamScore(e.target.value)}
                    placeholder="Target"
                    className="lockd-input col-span-3 rounded-xl px-3 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={addExam}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] px-4 py-1.5 text-xs text-[#F7F7FA] hover:border-[#DFC9A6]/40"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Examination
                </button>
                {exams.length > 0 && (
                  <div className="mt-4 space-y-2">
                    {exams.map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between border-b border-white/[0.06] py-2 text-xs"
                      >
                        <div>
                          <span className="font-medium text-[#F7F7FA]">{ex.name}</span>
                          <span className="ml-2 text-[#8C919B]">
                            {ex.date} · Target: {ex.targetScore}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setExams((p) => p.filter((i) => i.id !== ex.id))}
                          className="text-[#8C919B] hover:text-[#F7F7FA]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 5 && (
              <div>
                <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#86A8AA]">
                  Academic Standards
                </p>
                <h2 className="mt-2 text-3xl font-light tracking-tight text-[#F7F7FA]">
                  What specific targets are you holding yourself to?
                </h2>
                <div className="mt-5 flex gap-2">
                  <input
                    type="text"
                    value={targetDraft}
                    onChange={(e) => setTargetDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addTarget();
                      }
                    }}
                    placeholder="e.g., Top 1% percentile, 95%+ in Calculus"
                    className="lockd-input flex-1 rounded-xl px-4 py-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={addTarget}
                    className="rounded-xl border border-white/[0.14] bg-white/[0.05] px-4 text-sm text-[#F7F7FA]"
                  >
                    Add
                  </button>
                </div>
                {targets.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {targets.map((t, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] px-3.5 py-1.5 text-xs text-[#F7F7FA]"
                      >
                        {t}
                        <button
                          type="button"
                          onClick={() => setTargets((p) => p.filter((_, idx) => idx !== i))}
                          className="text-[#8C919B] hover:text-[#F7F7FA]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 6 && (
              <div>
                <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#86A8AA]">
                  Horizon
                </p>
                <h2 className="mt-2 text-3xl font-light tracking-tight text-[#F7F7FA]">
                  Are there dream universities you&apos;re working toward?
                </h2>
                <div className="mt-5 flex gap-2">
                  <input
                    type="text"
                    value={uniDraft}
                    onChange={(e) => setUniDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addUniversity();
                      }
                    }}
                    placeholder="e.g., Stanford, Oxford, IIT Delhi, ETH Zurich"
                    className="lockd-input flex-1 rounded-xl px-4 py-3 text-sm"
                  />
                  <button
                    type="button"
                    onClick={addUniversity}
                    className="rounded-xl border border-white/[0.14] bg-white/[0.05] px-4 text-sm text-[#F7F7FA]"
                  >
                    Add
                  </button>
                </div>
                {universities.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {universities.map((u, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-2 rounded-full border border-[#DFC9A6]/40 bg-white/[0.04] px-3.5 py-1.5 text-xs text-[#F2E5CE]"
                      >
                        {u}
                        <button
                          type="button"
                          onClick={() => setUniversities((p) => p.filter((_, idx) => idx !== i))}
                          className="text-[#8C919B] hover:text-[#F7F7FA]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step === 7 && (
              <div>
                <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#86A8AA]">
                  Purpose
                </p>
                <h2 className="mt-2 text-3xl font-light tracking-tight text-[#F7F7FA]">
                  What kind of work or career do you want to build?
                </h2>
                <textarea
                  rows={4}
                  value={careerAmbitions}
                  onChange={(e) => setCareerAmbitions(e.target.value)}
                  placeholder="e.g., Designing autonomous aerospace systems, or leading translational medicine research..."
                  className="lockd-input mt-5 w-full resize-none rounded-xl px-4 py-3 text-sm leading-relaxed"
                />
              </div>
            )}

            {step === 8 && (
              <div>
                <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#86A8AA]">
                  Rest Boundary
                </p>
                <h2 className="mt-2 text-3xl font-light tracking-tight text-[#F7F7FA]">
                  When should lockd. automatically release for sleep?
                </h2>
                <p className="mt-2 text-sm font-light text-[#8C919B]">
                  All active lockdown sessions automatically conclude at your configured bedtime.
                </p>
                <input
                  type="time"
                  value={bedtime}
                  onChange={(e) => setBedtime(e.target.value)}
                  className="lockd-input mt-6 rounded-xl px-5 py-3.5 text-2xl font-light tabular-clock"
                />
              </div>
            )}

            {step === 9 && (
              <div>
                <p className="text-[10.5px] uppercase tracking-[0.22em] text-[#86A8AA]">
                  Device Ecosystem
                </p>
                <h2 className="mt-2 text-3xl font-light tracking-tight text-[#F7F7FA]">
                  Confirm your personal devices.
                </h2>
                <div className="mt-6 space-y-2.5">
                  {devices.map((d) => {
                    const Icon =
                      d.platform === 'windows'
                        ? Laptop
                        : d.platform === 'android'
                        ? Smartphone
                        : Tablet;
                    const active = d.status !== 'disabled';
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => toggleDevice(d.platform)}
                        className={`flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left transition ${
                          active
                            ? 'border-white/[0.16] bg-white/[0.04]'
                            : 'border-white/[0.05] opacity-50'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Icon className="h-4 w-4 text-[#DFC9A6]" />
                          <div>
                            <div className="text-sm font-medium text-[#F7F7FA]">{d.name}</div>
                            <div className="text-[11px] text-[#8C919B]">
                              {d.platform === 'windows'
                                ? 'Primary host · Native Win32 enforcement active'
                                : d.platform === 'android'
                                ? 'Planned native companion · UsageStats / Policy API'
                                : 'Planned native companion · Apple FamilyControls / ManagedSettings'}
                            </div>
                          </div>
                        </div>
                        <span className="rounded-full border border-white/[0.1] px-3 py-1 text-[10.5px] text-[#8C919B]">
                          {d.platform === 'windows'
                            ? 'Primary'
                            : active
                            ? 'Included'
                            : 'Excluded'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-8 flex items-center justify-between border-t border-white/[0.08] pt-5">
              <button
                type="button"
                disabled={step === 0 || saving}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="inline-flex items-center gap-1.5 text-xs text-[#8C919B] transition hover:text-[#F7F7FA] disabled:opacity-0"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Back
              </button>

              <div className="flex items-center gap-3">
                {isOptional && (
                  <button
                    type="button"
                    onClick={nextStep}
                    className="px-3 py-2 text-xs text-[#8C919B] transition hover:text-[#F7F7FA]"
                  >
                    Skip
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={nextStep}
                  className="diffraction-btn inline-flex items-center gap-2 rounded-full border border-[#DFC9A6]/45 bg-white/[0.07] px-6 py-2.5 text-xs font-medium tracking-[0.12em] text-[#F7F7FA] uppercase disabled:opacity-50"
                >
                  {step === totalSteps - 1
                    ? saving
                      ? 'Saving...'
                      : 'Enter Observatory'
                    : 'Continue'}
                  <ArrowRight className="h-3.5 w-3.5 text-[#DFC9A6]" />
                </button>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};
