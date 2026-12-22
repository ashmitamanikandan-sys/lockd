import { createClient } from '@supabase/supabase-js';
import { Chapter, StudyBlock, Subject, UserProfile } from '../types/lockd';

export interface SyncResult {
  status: 'synced' | 'unconfigured' | 'error';
  message: string;
  syncedAt?: string;
}

export async function pushSnapshotToSupabase(
  profile: UserProfile,
  subjects: Subject[],
  chapters: Chapter[],
  todayBlocks: StudyBlock[]
): Promise<SyncResult> {
  if (!profile.supabaseUrl.trim() || !profile.supabaseAnonKey.trim()) {
    return {
      status: 'unconfigured',
      message: 'Local SQLite mode active. Add Supabase credentials in Settings when ready for cross-device sync.',
    };
  }

  try {
    const client = createClient(profile.supabaseUrl.trim(), profile.supabaseAnonKey.trim());
    const { error: profileErr } = await client.from('lockd_profiles').upsert({
      id: profile.id,
      nickname: profile.nickname,
      academic_level: profile.academicLevel,
      upcoming_exams: profile.upcomingExams,
      academic_targets: profile.academicTargets,
      dream_universities: profile.dreamUniversities,
      career_ambitions: profile.careerAmbitions,
      bedtime: profile.bedtime,
      connected_devices: profile.connectedDevices,
      updated_at: new Date().toISOString(),
    });
    if (profileErr) throw profileErr;

    if (subjects.length > 0) {
      const { error } = await client.from('lockd_subjects').upsert(
        subjects.map((s) => ({
          id: s.id,
          name: s.name,
          accent: s.accent,
          exam_name: s.examName,
          exam_date: s.examDate,
          target_hours: s.targetHours,
          created_at: s.createdAt,
        }))
      );
      if (error) throw error;
    }

    if (chapters.length > 0) {
      const { error } = await client.from('lockd_chapters').upsert(
        chapters.map((c) => ({
          id: c.id,
          subject_id: c.subjectId,
          title: c.title,
          status: c.status,
          notes: c.notes,
          estimated_minutes: c.estimatedMinutes,
          completed_at: c.completedAt,
          updated_at: c.updatedAt,
        }))
      );
      if (error) throw error;
    }

    if (todayBlocks.length > 0) {
      const { error } = await client.from('lockd_study_blocks').upsert(
        todayBlocks.map((b) => ({
          id: b.id,
          schedule_date: b.scheduleDate,
          block_type: b.blockType,
          subject_id: b.subjectId,
          chapter_id: b.chapterId,
          subject_name: b.subjectName,
          chapter_title: b.chapterTitle,
          objective: b.objective,
          start_minutes: b.startMinutes,
          end_minutes: b.endMinutes,
          status: b.status,
          actual_minutes: b.actualMinutes,
          created_at: b.createdAt,
        }))
      );
      if (error) throw error;
    }

    return {
      status: 'synced',
      message: 'Schedule and study progress synced to Supabase.',
      syncedAt: new Date().toISOString(),
    };
  } catch (err) {
    return {
      status: 'error',
      message: err instanceof Error ? err.message : 'Supabase sync failed cleanly (local SQLite intact).',
    };
  }
}
