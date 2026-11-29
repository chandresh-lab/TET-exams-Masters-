import type {
  ExamType,
  LeaderboardEntry,
  LeaderboardExamFilter,
  LeaderboardPeriod,
  Qualification,
  ScoreCard,
  UserProfile,
} from '../types';

const VALID_EXAMS = new Set<string>([
  'ALL',
  'UPTET',
  'CTET',
  'SUPER_TET_PRT',
  'SUPER_TET_JUNIOR',
  'TGT',
  'PGT',
]);

const VALID_QUALIFICATIONS = new Set<Qualification>(['B.Ed', 'D.El.Ed', 'B.T.C', 'Other']);

const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_NAMES_SHORT_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTH_NAMES_HI = [
  'जनवरी',
  'फ़रवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर',
  'अक्टूबर',
  'नवंबर',
  'दिसंबर',
];

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export interface IstPeriodMeta {
  year: number;
  month: number; // 1-12
  day: number;
  monthKey: string; // YYYY-MM
  isoWeekKey: string; // YYYY-Www
  weekRangeLabelEn: string;
  weekRangeLabelHi: string;
  monthLabelEn: string;
  monthLabelHi: string;
}

/**
 * Computes deterministic IST (UTC+05:30) calendar month & ISO-8601 week metadata.
 */
export function getIstPeriodMeta(input?: Date | string | number): IstPeriodMeta {
  const baseDate = input ? new Date(input) : new Date();
  const validMs = Number.isNaN(baseDate.getTime()) ? Date.now() : baseDate.getTime();
  const ist = new Date(validMs + IST_OFFSET_MS);

  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth() + 1;
  const day = ist.getUTCDate();
  const monthKey = `${year}-${String(month).padStart(2, '0')}`;

  // Compute ISO-8601 week year and week number using UTC fields on IST-shifted date
  const temp = new Date(Date.UTC(year, month - 1, day));
  const dayNum = temp.getUTCDay() || 7; // Monday = 1 .. Sunday = 7
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const isoYear = temp.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const isoWeek = Math.ceil((((temp.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  const isoWeekKey = `${isoYear}-W${String(isoWeek).padStart(2, '0')}`;

  // Monday and Sunday of this IST week
  const monday = new Date(Date.UTC(year, month - 1, day - (dayNum - 1)));
  const sunday = new Date(Date.UTC(year, month - 1, day + (7 - dayNum)));

  const fmtShortEn = (d: Date) =>
    `${String(d.getUTCDate()).padStart(2, '0')} ${MONTH_NAMES_SHORT_EN[d.getUTCMonth()]}`;
  const fmtShortHi = (d: Date) =>
    `${String(d.getUTCDate()).padStart(2, '0')} ${MONTH_NAMES_HI[d.getUTCMonth()]}`;

  const weekRangeLabelEn = `${fmtShortEn(monday)} – ${fmtShortEn(sunday)} ${sunday.getUTCFullYear()}`;
  const weekRangeLabelHi = `${fmtShortHi(monday)} – ${fmtShortHi(sunday)} ${sunday.getUTCFullYear()}`;

  const monthLabelEn = `${MONTH_NAMES_EN[month - 1]} ${year}`;
  const monthLabelHi = `${MONTH_NAMES_HI[month - 1]} ${year}`;

  return {
    year,
    month,
    day,
    monthKey,
    isoWeekKey,
    weekRangeLabelEn,
    weekRangeLabelHi,
    monthLabelEn,
    monthLabelHi,
  };
}

export function sanitizeLeaderboardExam(exam?: string): LeaderboardExamFilter {
  const upper = (exam || 'ALL').trim().toUpperCase();
  return (VALID_EXAMS.has(upper) ? upper : 'ALL') as LeaderboardExamFilter;
}

export function sanitizeLeaderboardPeriod(period?: string): LeaderboardPeriod {
  return period === 'monthly' ? 'monthly' : 'weekly';
}

export function sanitizePublicPhotoUrl(raw?: string): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1024) return undefined;
  if (/^data:/i.test(trimmed)) return undefined;
  if (trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

export function buildLeaderboardEntryId(
  periodType: LeaderboardPeriod,
  periodKey: string,
  exam: LeaderboardExamFilter,
  userId: string
): string {
  const safePeriod = periodType === 'monthly' ? 'm' : 'w';
  const safeKey = periodKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16);
  const safeExam = exam.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20);
  const safeUid = userId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 72);
  return `lb_${safePeriod}_${safeKey}_${safeExam}_${safeUid}`.slice(0, 128);
}

export function computeLeaderboardPoints(params: {
  totalMarks: number;
  qualifiedCount: number;
  bestPercentage: number;
}): number {
  const marksPart = Math.max(0, Math.round(params.totalMarks)) * 10;
  const qualPart = Math.max(0, Math.round(params.qualifiedCount)) * 25;
  const bestPart = Math.max(0, Math.min(100, Math.round(params.bestPercentage)));
  return Math.min(2000000, marksPart + qualPart + bestPart);
}

export interface AggregateLeaderboardOptions {
  scoreCards: ScoreCard[];
  usersByUid?: Record<string, Partial<UserProfile>>;
  periodType: LeaderboardPeriod;
  periodKey?: string;
  exam?: LeaderboardExamFilter;
  limit?: number;
}

export function aggregateScoreCardsToLeaderboard(options: AggregateLeaderboardOptions): {
  periodKey: string;
  allRanked: LeaderboardEntry[];
  topEntries: LeaderboardEntry[];
} {
  const nowMeta = getIstPeriodMeta();
  const periodType = options.periodType;
  const periodKey =
    options.periodKey || (periodType === 'monthly' ? nowMeta.monthKey : nowMeta.isoWeekKey);
  const exam = sanitizeLeaderboardExam(options.exam);
  const limit = Math.max(1, Math.min(100, options.limit || 50));

  interface Acc {
    userId: string;
    displayName: string;
    photoUrl?: string;
    district?: string;
    qualification?: Qualification;
    totalMarks: number;
    totalQuestions: number;
    testsCompleted: number;
    qualifiedCount: number;
    bestPercentage: number;
    percentageSum: number;
    updatedAtMs: number;
    updatedAt: string;
  }

  const grouped = new Map<string, Acc>();

  for (const card of options.scoreCards) {
    if (!card || !card.userId || card.userId === 'guest-user') continue;
    if (exam !== 'ALL' && card.exam !== (exam as ExamType)) continue;

    const cardMeta = getIstPeriodMeta(card.completedAt);
    const cardKey = periodType === 'monthly' ? cardMeta.monthKey : cardMeta.isoWeekKey;
    if (cardKey !== periodKey) continue;

    const marks = Math.max(0, Math.round(Number(card.marks || 0)));
    const totalQ = Math.max(1, Math.round(Number(card.totalQuestions || 0)));
    const pct = Math.max(0, Math.min(100, Math.round(Number(card.percentage || 0))));
    const qualified = card.result === 'QUALIFIED' ? 1 : 0;
    const completedMs = new Date(card.completedAt || 0).getTime() || Date.now();
    const completedIso = card.completedAt || new Date(completedMs).toISOString();

    const profile = options.usersByUid?.[card.userId];
    const cleanName = String(
      profile?.fullName || card.candidateName || 'TET Aspirant'
    )
      .trim()
      .slice(0, 80) || 'TET Aspirant';

    const safePhoto = sanitizePublicPhotoUrl(profile?.photoUrl) || sanitizePublicPhotoUrl(card.photoUrl);
    const safeDistrict = profile?.district ? String(profile.district).trim().slice(0, 60) : undefined;
    const safeQual =
      profile?.qualification && VALID_QUALIFICATIONS.has(profile.qualification)
        ? profile.qualification
        : undefined;

    const existing = grouped.get(card.userId);
    if (!existing) {
      grouped.set(card.userId, {
        userId: card.userId,
        displayName: cleanName,
        photoUrl: safePhoto,
        district: safeDistrict,
        qualification: safeQual,
        totalMarks: marks,
        totalQuestions: totalQ,
        testsCompleted: 1,
        qualifiedCount: qualified,
        bestPercentage: pct,
        percentageSum: pct,
        updatedAtMs: completedMs,
        updatedAt: completedIso,
      });
    } else {
      existing.totalMarks += marks;
      existing.totalQuestions += totalQ;
      existing.testsCompleted += 1;
      existing.qualifiedCount += qualified;
      existing.bestPercentage = Math.max(existing.bestPercentage, pct);
      existing.percentageSum += pct;
      if (completedMs >= existing.updatedAtMs) {
        existing.updatedAtMs = completedMs;
        existing.updatedAt = completedIso;
      }
      if (!existing.photoUrl && safePhoto) existing.photoUrl = safePhoto;
      if (!existing.district && safeDistrict) existing.district = safeDistrict;
      if (!existing.qualification && safeQual) existing.qualification = safeQual;
    }
  }

  const rawEntries: LeaderboardEntry[] = Array.from(grouped.values()).map((acc) => {
    const avgPercentage = Math.round(acc.percentageSum / Math.max(1, acc.testsCompleted));
    const scorePoints = computeLeaderboardPoints({
      totalMarks: acc.totalMarks,
      qualifiedCount: acc.qualifiedCount,
      bestPercentage: acc.bestPercentage,
    });

    const entry: LeaderboardEntry = {
      id: buildLeaderboardEntryId(periodType, periodKey, exam, acc.userId),
      userId: acc.userId,
      displayName: acc.displayName,
      periodType,
      periodKey,
      exam,
      totalMarks: Math.min(1000000, acc.totalMarks),
      totalQuestions: Math.min(1000000, acc.totalQuestions),
      testsCompleted: Math.min(10000, acc.testsCompleted),
      qualifiedCount: Math.min(10000, acc.qualifiedCount),
      bestPercentage: acc.bestPercentage,
      avgPercentage,
      scorePoints,
      updatedAt: acc.updatedAt,
    };
    if (acc.photoUrl) entry.photoUrl = acc.photoUrl;
    if (acc.district) entry.district = acc.district;
    if (acc.qualification) entry.qualification = acc.qualification;
    return entry;
  });

  rawEntries.sort((a, b) => {
    if (b.scorePoints !== a.scorePoints) return b.scorePoints - a.scorePoints;
    if (b.avgPercentage !== a.avgPercentage) return b.avgPercentage - a.avgPercentage;
    if (b.bestPercentage !== a.bestPercentage) return b.bestPercentage - a.bestPercentage;
    if (b.testsCompleted !== a.testsCompleted) return b.testsCompleted - a.testsCompleted;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });

  const allRanked = rawEntries.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));

  return {
    periodKey,
    allRanked,
    topEntries: allRanked.slice(0, limit),
  };
}
