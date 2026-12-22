import { UserProfile } from '../types/lockd';

export function getRotatingGreeting(profile: UserProfile, now: Date): string {
  const hour = now.getHours();
  const nick = profile.nickname.trim() || 'scholar';
  const timeSalutation =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const pool = [
    `${timeSalutation}, ${nick}. Ready to lock in?`,
    'Another day closer to your dream.',
    'Your future is waiting.',
    'Become who you promised.',
  ];

  // Rotate cleanly every 20 minutes or by hour block
  const index = Math.floor((now.getHours() * 3 + now.getMinutes() / 20)) % pool.length;
  return pool[index];
}

export function buildPersonalizedQuotes(
  profile: UserProfile,
  activeChapter?: string,
  activeSubject?: string
): string[] {
  const quotes: string[] = [
    'Your ambition deserves your attention.',
    'Become who you promised.',
  ];

  if (profile.dreamUniversities.length > 0) {
    const uni = profile.dreamUniversities[0];
    quotes.push(
      `Somewhere in your future, you're walking across ${uni}'s campus—built one quiet hour at a time.`
    );
  } else {
    quotes.push(
      "Somewhere in your future, you're walking across the campus you once dreamed about."
    );
  }

  if (activeChapter && activeChapter.trim()) {
    quotes.push(`You can build extraordinary things. First, finish ${activeChapter}.`);
  } else if (activeSubject && activeSubject.trim()) {
    quotes.push(`Stay with ${activeSubject} until clarity replaces hesitation.`);
  } else {
    quotes.push('You can build extraordinary things. First, finish this chapter.');
  }

  if (profile.careerAmbitions.trim()) {
    quotes.push(
      `Protect the quiet hours that make "${profile.careerAmbitions.trim()}" real.`
    );
  }

  if (profile.upcomingExams.length > 0) {
    const exam = profile.upcomingExams[0];
    quotes.push(`Every uninterrupted block today compounds before ${exam.name}.`);
  }

  if (profile.academicTargets.length > 0) {
    quotes.push(`Keep faith with the standard you set: ${profile.academicTargets[0]}.`);
  }

  quotes.push('Discipline is simply remembering what you asked yourself to build.');
  return quotes;
}

export function getBreakCongratulation(
  profile: UserProfile,
  completedSubject: string
): string {
  const nick = profile.nickname.trim();
  const prefix = nick ? `${nick}, ` : '';
  if (completedSubject) {
    return `${prefix}that ${completedSubject} block is complete. Step away from the screen and let it settle.`;
  }
  return `${prefix}session complete. Breathe, hydrate, and return clear.`;
}
