import { ScoreCard } from '../types';

export interface StreakInfo {
  currentStreak: number;
  longestStreak: number;
  practicedToday: boolean;
  totalDaysPracticed: number;
  lastPracticedDate: string | null;
  badgeLevel: string;
  badgeColor: string;
}

export function calculateDailyStreak(scoreCards: ScoreCard[]): StreakInfo {
  if (!scoreCards || scoreCards.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      practicedToday: false,
      totalDaysPracticed: 0,
      lastPracticedDate: null,
      badgeLevel: 'Starter',
      badgeColor: 'text-slate-400',
    };
  }

  // Extract unique active dates (YYYY-MM-DD in local time)
  const dateSet = new Set<string>();
  scoreCards.forEach(card => {
    if (card.completedAt) {
      const d = new Date(card.completedAt);
      if (!isNaN(d.getTime())) {
        const dateStr = d.toISOString().split('T')[0];
        dateSet.add(dateStr);
      }
    }
  });

  const sortedDates = Array.from(dateSet).sort().reverse();
  if (sortedDates.length === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      practicedToday: false,
      totalDaysPracticed: 0,
      lastPracticedDate: null,
      badgeLevel: 'Starter',
      badgeColor: 'text-slate-400',
    };
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split('T')[0];

  const practicedToday = sortedDates.includes(todayStr);

  let currentStreak = 0;
  // If practiced today, start counting from today. If practiced yesterday, start counting from yesterday.
  let checkDate = practicedToday ? new Date() : new Date(yesterday);
  if (!practicedToday && !sortedDates.includes(yesterdayStr)) {
    currentStreak = 0;
  } else {
    while (true) {
      const dStr = checkDate.toISOString().split('T')[0];
      if (sortedDates.includes(dStr)) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
  }

  // Determine badge tier
  let badgeLevel = 'Novice Explorer';
  let badgeColor = 'text-amber-700 dark:text-amber-400';
  if (currentStreak >= 30) {
    badgeLevel = 'TET Legend 🔥🔥🔥';
    badgeColor = 'text-purple-700 dark:text-purple-400';
  } else if (currentStreak >= 14) {
    badgeLevel = 'Grand Master 🔥🔥';
    badgeColor = 'text-emerald-700 dark:text-emerald-400';
  } else if (currentStreak >= 7) {
    badgeLevel = 'Weekly Champion 🔥';
    badgeColor = 'text-tm-accent';
  } else if (currentStreak >= 3) {
    badgeLevel = 'Consistent Scholar';
    badgeColor = 'text-tm-accent';
  } else if (currentStreak >= 1) {
    badgeLevel = 'Active Aspirant';
    badgeColor = 'text-amber-700 dark:text-amber-400';
  }

  return {
    currentStreak,
    longestStreak: Math.max(currentStreak, sortedDates.length),
    practicedToday,
    totalDaysPracticed: sortedDates.length,
    lastPracticedDate: sortedDates[0],
    badgeLevel,
    badgeColor,
  };
}
