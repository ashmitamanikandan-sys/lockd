import { ActiveSession, UserProfile } from '../types/lockd';

export function buildAskChatGptBriefing(
  session: ActiveSession,
  profile: UserProfile,
  remainingMinutes: number
): string {
  const upcomingExam =
    profile.upcomingExams.length > 0
      ? `${profile.upcomingExams[0].name} (${profile.upcomingExams[0].date})`
      : 'Not specified';

  return [
    `[lockd. Active Study Session Context]`,
    `Student: ${profile.nickname || 'Student'} (${profile.academicLevel || 'Academic focus'})`,
    `Subject: ${session.subjectName || 'Focused Study'}`,
    `Chapter: ${session.chapterTitle || 'Current Chapter'}`,
    `Academic Objective: ${session.objective || 'Deep comprehension and problem solving'}`,
    `Remaining Session Time: ${Math.max(1, remainingMinutes)} minutes`,
    `Upcoming Examination: ${upcomingExam}`,
    ``,
    `Accountability boundary for this session:`,
    `- Help me strictly with academic questions related to the subject/chapter above.`,
    `- If I ask off-topic, entertainment, or non-academic questions, gently remind me to defer them until my next scheduled break.`,
  ].join('\n');
}

export function buildTemporaryAccessPrompt(
  session: ActiveSession,
  appDisplayName: string,
  reason: string,
  requestedMinutes: number
): string {
  return [
    `[lockd. Temporary App Access Evaluation Request]`,
    `Current Study Subject: ${session.subjectName}`,
    `Current Chapter: ${session.chapterTitle || 'General'}`,
    `Current Objective: ${session.objective || 'Stay in deep study'}`,
    `Requested Application: ${appDisplayName}`,
    `Requested Duration: ${requestedMinutes} minutes`,
    `Stated Academic Reason: "${reason}"`,
    ``,
    `Please evaluate whether this request is strictly necessary right now and respond with one of:`,
    `1) Approved for limited duration (${requestedMinutes} min)`,
    `2) Deferred until current academic objective is completed`,
    `3) Rejected until the next scheduled break`,
    `Keep your reasoning brief and direct.`,
  ].join('\n');
}

export function buildEarlyCompletionCheckPrompt(session: ActiveSession): string {
  return [
    `[lockd. Early Chapter Completion Verification]`,
    `Subject: ${session.subjectName}`,
    `Chapter: ${session.chapterTitle || 'Current Chapter'}`,
    `Objective: ${session.objective || 'Chapter mastery'}`,
    ``,
    `Before I mark this chapter complete early in lockd., please ask me 3 concise conceptual/application questions on "${session.chapterTitle || session.subjectName}".`,
    `Evaluate my answers honestly and tell me whether to mark it Completed or Revision Required.`,
  ].join('\n');
}
