import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  CheckCircle,
  Eye,
  EyeOff,
  Filter,
  Layers,
  Search,
  Trash2,
  XCircle,
  Zap,
  RefreshCw,
} from 'lucide-react';
import { BookmarkedQuestion } from '../types';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getUserBookmarks, removeQuestionBookmark } from '../firebase/db';
import { CLOUD_UPDATED_EVENT, pullAndMergeCloudData } from '../utils/cloudSync';
import {
  fetchSyncedMistakeEntries,
  getMistakeEntries,
  MISTAKE_BANK_UPDATED_EVENT,
  MistakeEntry,
  removeMistakeEntry,
} from '../utils/mistakeBank';
import { DropdownOption, SelectDropdown } from './DropdownMenu';
import heroRevisionImg from '../assets/images/hero_mistake_revision_1795628441050.jpg';

interface BookmarksPanelProps {
  onNavigate: (view: string) => void;
  embedded?: boolean;
  onBookmarksCountChange?: (count: number) => void;
}

export const BookmarksPanel: React.FC<BookmarksPanelProps> = ({
  onNavigate,
  embedded = false,
  onBookmarksCountChange,
}) => {
  const { currentUser } = useAuth();
  const { t, language } = useLanguage();

  const [activeTab, setActiveTab] = useState<'bookmarks' | 'mistakes'>('bookmarks');
  const [bookmarkedQuestions, setBookmarkedQuestions] = useState<BookmarkedQuestion[]>([]);
  const [mistakeEntries, setMistakeEntries] = useState<MistakeEntry[]>([]);
  const [bookmarkSubjectFilter, setBookmarkSubjectFilter] = useState<string>('all');
  const [bookmarkExamFilter, setBookmarkExamFilter] = useState<string>('all');
  const [bookmarkSearchQuery, setBookmarkSearchQuery] = useState<string>('');
  const [revealedBookmarkIds, setRevealedBookmarkIds] = useState<Set<string>>(new Set());
  const [bookmarkAttemptAnswers, setBookmarkAttemptAnswers] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [bannerImgFailed, setBannerImgFailed] = useState(false);

  const activeUid = currentUser?.uid || 'guest-user';

  useEffect(() => {
    const loadBookmarks = () => {
      getUserBookmarks(activeUid)
        .then((items) => {
          setBookmarkedQuestions(items);
          onBookmarksCountChange?.(items.length);
        })
        .finally(() => setIsLoading(false));
    };

    const loadMistakes = () => {
      setMistakeEntries(getMistakeEntries(activeUid));
      void fetchSyncedMistakeEntries(activeUid).then((synced) => {
        setMistakeEntries(synced);
      });
    };

    const handleCloudUpdate = () => {
      loadBookmarks();
      loadMistakes();
    };

    loadBookmarks();
    loadMistakes();
    window.addEventListener(CLOUD_UPDATED_EVENT, handleCloudUpdate);
    window.addEventListener(MISTAKE_BANK_UPDATED_EVENT, loadMistakes);
    return () => {
      window.removeEventListener(CLOUD_UPDATED_EVENT, handleCloudUpdate);
      window.removeEventListener(MISTAKE_BANK_UPDATED_EVENT, loadMistakes);
    };
  }, [activeUid, onBookmarksCountChange]);

  const handleSyncBookmarks = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      await pullAndMergeCloudData(currentUser, true);
      const [refreshedBookmarks, refreshedMistakes] = await Promise.all([
        getUserBookmarks(activeUid),
        fetchSyncedMistakeEntries(activeUid),
      ]);
      setBookmarkedQuestions(refreshedBookmarks);
      setMistakeEntries(refreshedMistakes);
      onBookmarksCountChange?.(refreshedBookmarks.length);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleRemoveItem = async (questionId: string) => {
    if (activeTab === 'mistakes') {
      setMistakeEntries(removeMistakeEntry(activeUid, questionId));
      return;
    }
    setBookmarkedQuestions((prev) => {
      const next = prev.filter((bm) => bm.questionId !== questionId);
      onBookmarksCountChange?.(next.length);
      return next;
    });
    await removeQuestionBookmark(activeUid, questionId);
  };

  const toggleRevealBookmark = (id: string) => {
    setRevealedBookmarkIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeSourceList: BookmarkedQuestion[] =
    activeTab === 'mistakes' ? mistakeEntries : bookmarkedQuestions;

  const availableBookmarkSubjects = useMemo(() => {
    const counts: Record<string, number> = {};
    activeSourceList.forEach((bm) => {
      counts[bm.subject] = (counts[bm.subject] || 0) + 1;
    });
    return Object.entries(counts);
  }, [activeSourceList]);

  const availableBookmarkExams = useMemo(() => {
    const counts: Record<string, number> = {};
    activeSourceList.forEach((bm) => {
      counts[bm.exam] = (counts[bm.exam] || 0) + 1;
    });
    return Object.entries(counts);
  }, [activeSourceList]);

  const subjectDropdownOptions: DropdownOption<string>[] = useMemo(
    () => [
      {
        value: 'all',
        label: language === 'hi' ? 'सभी विषय' : 'All Subjects',
        badge: activeSourceList.length,
      },
      ...availableBookmarkSubjects.map(([subj, count]) => ({
        value: subj,
        label: subj.replace(/_/g, ' ').toUpperCase(),
        badge: count,
      })),
    ],
    [availableBookmarkSubjects, activeSourceList.length, language]
  );

  const examDropdownOptions: DropdownOption<string>[] = useMemo(
    () => [
      {
        value: 'all',
        label: language === 'hi' ? 'सभी परीक्षाएं' : 'All Exams',
        badge: activeSourceList.length,
      },
      ...availableBookmarkExams.map(([exam, count]) => ({
        value: exam,
        label: exam.replace(/_/g, ' '),
        badge: count,
      })),
    ],
    [availableBookmarkExams, activeSourceList.length, language]
  );

  const filteredBookmarks = useMemo(() => {
    const q = bookmarkSearchQuery.trim().toLowerCase();
    return activeSourceList.filter((bm) => {
      if (bookmarkSubjectFilter !== 'all' && bm.subject !== bookmarkSubjectFilter) {
        return false;
      }
      if (bookmarkExamFilter !== 'all' && bm.exam !== bookmarkExamFilter) {
        return false;
      }
      if (!q) return true;
      return (
        bm.questionHi.toLowerCase().includes(q) ||
        bm.questionEn.toLowerCase().includes(q) ||
        bm.subject.toLowerCase().includes(q) ||
        bm.exam.toLowerCase().includes(q) ||
        String(bm.year).includes(q)
      );
    });
  }, [activeSourceList, bookmarkSubjectFilter, bookmarkExamFilter, bookmarkSearchQuery]);

  return (
    <div className={embedded ? 'space-y-5' : 'max-w-4xl mx-auto space-y-5 pb-20'}>
      {!embedded && (
        <div className="relative aspect-[16/9] max-h-52 w-full rounded-3xl overflow-hidden border border-tm-border bg-slate-900 shadow-lg group">
          {!bannerImgFailed ? (
            <img
              src={heroRevisionImg}
              alt={
                language === 'hi'
                  ? 'सहेजे गए बुकमार्क व गलतियों की नोटबुक'
                  : 'Saved Bookmarks & Mistake Revision Desk'
              }
              referrerPolicy="no-referrer"
              onError={() => setBannerImgFailed(true)}
              className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-blue-950 via-slate-900 to-slate-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/45 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                {language === 'hi' ? 'स्मार्ट रिवीजन नोटबुक' : 'Targeted Revision Workspace'}
              </p>
              <p className="text-sm sm:text-base font-extrabold">
                {language === 'hi'
                  ? 'बुकमार्क प्रश्न और पिछली गलतियों का त्वरित पुनरावलोकन'
                  : 'Review Bookmarked MCQs & Auto-Tracked Exam Mistakes'}
              </p>
            </div>
            <span className="text-xs font-mono text-blue-100 tabular-nums">
              {bookmarkedQuestions.length} Saved · {mistakeEntries.length} Mistakes
            </span>
          </div>
        </div>
      )}

      {/* Bookmarked Header + Filter Controls */}
      <div className="bg-tm-surface p-5 sm:p-6 rounded-2xl border border-tm-border space-y-4 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-tm-border pb-4">
          <div>
            {embedded ? (
              <h2 className="text-lg sm:text-xl font-black text-tm-text flex items-center gap-2">
                <Bookmark className="w-5 h-5 text-tm-accent fill-tm-accent" />
                <span>{t('bookmarkedTab')}</span>
                <span className="text-sm font-bold text-tm-accent tabular-nums">
                  ({bookmarkedQuestions.length})
                </span>
              </h2>
            ) : (
              <h1 className="text-xl sm:text-2xl font-black text-tm-text flex items-center gap-2">
                <Bookmark className="w-5 h-5 text-tm-accent fill-tm-accent" />
                <span>{t('bookmarkedTab')}</span>
                <span className="text-sm font-bold text-tm-accent tabular-nums">
                  ({bookmarkedQuestions.length})
                </span>
              </h1>
            )}
            <p className="text-xs text-tm-text-soft mt-0.5">
              {language === 'hi'
                ? 'क्विज़ के दौरान सहेजे गए प्रश्नों का अभ्यास करें और हिंदी-अंग्रेजी व्याख्या देखें।'
                : 'Review your saved quiz questions, test yourself interactively, or inspect bilingual explanations.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleSyncBookmarks}
              disabled={isSyncing}
              className="px-3.5 py-2 bg-tm-bg hover:bg-tm-surface-alt text-tm-text-soft border border-tm-border font-bold text-xs rounded-xl flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-tm-accent ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{language === 'hi' ? 'सिंक करें' : 'Sync'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('exams')}
              className="px-4 py-2 bg-tm-surface-alt hover:bg-tm-border text-tm-accent border border-tm-accent/40 font-black text-xs rounded-xl flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'और प्रश्न जोड़ें' : 'Browse Exams'}</span>
            </button>
          </div>
        </div>

        {/* Segmented Mode Switcher: Bookmarks vs Mistake Notebook */}
        <div
          role="tablist"
          aria-label={language === 'hi' ? 'प्रश्न रिवीजन श्रेणी' : 'Revision Mode'}
          className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-tm-bg border border-tm-border"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'bookmarks'}
            onClick={() => {
              setActiveTab('bookmarks');
              setBookmarkSubjectFilter('all');
              setBookmarkExamFilter('all');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors tabular-nums ${
              activeTab === 'bookmarks'
                ? 'bg-tm-accent text-tm-accent-fg shadow-sm'
                : 'text-tm-text-soft hover:text-tm-text'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{t('bookmarkedTab')}</span>
            <span>({bookmarkedQuestions.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'mistakes'}
            onClick={() => {
              setActiveTab('mistakes');
              setBookmarkSubjectFilter('all');
              setBookmarkExamFilter('all');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors tabular-nums ${
              activeTab === 'mistakes'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-tm-text-soft hover:text-tm-text'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{language === 'hi' ? 'गलतियों की नोटबुक' : 'Mistake Notebook'}</span>
            <span>({mistakeEntries.length})</span>
          </button>
        </div>

        {activeSourceList.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            {/* Search bar */}
            <div className="md:col-span-6 relative">
              <Search className="w-4 h-4 text-tm-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={bookmarkSearchQuery}
                onChange={(e) => setBookmarkSearchQuery(e.target.value)}
                placeholder={
                  activeTab === 'mistakes'
                    ? language === 'hi'
                      ? 'गलत हुए प्रश्नों में खोजें...'
                      : 'Search mistake notebook...'
                    : language === 'hi'
                      ? 'सहेजे गए प्रश्नों में खोजें...'
                      : 'Search saved questions...'
                }
                className="w-full min-h-[42px] bg-tm-bg border border-tm-border focus:border-tm-accent focus:outline-none text-tm-text text-xs sm:text-sm pl-10 pr-4 py-2 rounded-xl"
              />
            </div>

            <div className="md:col-span-3">
              <SelectDropdown
                label={language === 'hi' ? 'विषय (Subject)' : 'Subject'}
                labelIcon={<Layers className="w-3 h-3 text-tm-accent" />}
                value={bookmarkSubjectFilter}
                options={subjectDropdownOptions}
                onChange={setBookmarkSubjectFilter}
              />
            </div>

            <div className="md:col-span-3">
              <SelectDropdown
                label={language === 'hi' ? 'परीक्षा (Exam)' : 'Exam'}
                labelIcon={<Filter className="w-3 h-3 text-tm-accent" />}
                value={bookmarkExamFilter}
                options={examDropdownOptions}
                onChange={setBookmarkExamFilter}
              />
            </div>
          </div>
        )}
      </div>

      {/* Empty State or Saved Question Cards */}
      {isLoading ? (
        <div className="bg-tm-surface border border-tm-border rounded-2xl p-10 text-center text-sm text-tm-text-muted">
          {language === 'hi' ? 'बुकमार्क लोड हो रहे हैं...' : 'Loading saved bookmarks...'}
        </div>
      ) : activeSourceList.length === 0 ? (
        <div className="bg-tm-surface border border-tm-border rounded-2xl p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-tm-accent/15 text-tm-accent flex items-center justify-center mx-auto">
            {activeTab === 'mistakes' ? (
              <AlertTriangle className="w-7 h-7 text-amber-500" />
            ) : (
              <Bookmark className="w-7 h-7" />
            )}
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            {embedded ? (
              <h3 className="text-lg font-black text-tm-text">
                {activeTab === 'mistakes'
                  ? language === 'hi'
                    ? 'गलतियों की नोटबुक खाली है'
                    : 'Your Mistake Notebook is Clear'
                  : t('noBookmarksTitle')}
              </h3>
            ) : (
              <h2 className="text-lg font-black text-tm-text">
                {activeTab === 'mistakes'
                  ? language === 'hi'
                    ? 'गलतियों की नोटबुक खाली है'
                    : 'Your Mistake Notebook is Clear'
                  : t('noBookmarksTitle')}
              </h2>
            )}
            <p className="text-xs sm:text-sm text-tm-text-muted leading-relaxed">
              {activeTab === 'mistakes'
                ? language === 'hi'
                  ? 'मॉक टेस्ट सबमिट करने के बाद जो प्रश्न गलत होंगे, वे स्वतः यहाँ रिवीजन के लिए सहेजे जाएंगे।'
                  : 'Any question you answer incorrectly in a quiz or mock test is automatically logged here so you can drill weak concepts before exam day.'
                : t('noBookmarksDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('exams')}
            className="px-6 py-3 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-sm rounded-xl inline-flex items-center gap-2 shadow-lg shadow-tm-accent/20 active:scale-95 transition-all"
          >
            <Zap className="w-4 h-4" />
            <span>{t('startPractice')}</span>
          </button>
        </div>
      ) : filteredBookmarks.length === 0 ? (
        <div className="bg-tm-surface border border-tm-border rounded-2xl p-8 text-center text-sm text-tm-text-muted">
          {language === 'hi'
            ? 'इस फ़िल्टर से मेल खाने वाला कोई बुकमार्क प्रश्न नहीं मिला।'
            : 'No bookmarked questions match this filter.'}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBookmarks.map((bm, idx) => {
            const chosenOption = bookmarkAttemptAnswers[bm.id];
            const isAnswerRevealed = revealedBookmarkIds.has(bm.id) || chosenOption !== undefined;
            const letters = ['A', 'B', 'C', 'D'];
            const diffText =
              bm.difficulty === 'easy'
                ? language === 'hi' ? 'आसान' : 'Easy'
                : bm.difficulty === 'hard'
                  ? language === 'hi' ? 'कठिन' : 'Hard'
                  : language === 'hi' ? 'मध्यम' : 'Medium';

            return (
              <div
                key={bm.id}
                className="bg-tm-surface border border-tm-border rounded-2xl p-5 sm:p-6 space-y-4 shadow-lg"
              >
                {/* Top Metadata Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-tm-border pb-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-tm-text-muted">
                    <span className="text-tm-accent tabular-nums">#{idx + 1}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-tm-text">{bm.exam} {bm.year}</span>
                    <span aria-hidden="true">·</span>
                    <span>{bm.paper}</span>
                    <span aria-hidden="true">·</span>
                    <span className="uppercase text-sky-700 dark:text-sky-300">{bm.subject.replace('_', ' ')}</span>
                    {bm.difficulty && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{diffText}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {new Date(bm.bookmarkedAt).toLocaleDateString()}
                    </span>
                    {activeTab === 'mistakes' &&
                      typeof (bm as MistakeEntry).wrongCount === 'number' &&
                      (bm as MistakeEntry).wrongCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-600 dark:text-amber-400 tabular-nums">
                            {language === 'hi'
                              ? `गलत ${(bm as MistakeEntry).wrongCount} बार`
                              : `Missed ${(bm as MistakeEntry).wrongCount}×`}
                          </span>
                        </>
                      )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleRevealBookmark(bm.id)}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-tm-surface-alt hover:bg-tm-border border border-tm-border text-xs font-bold text-tm-accent flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      {isAnswerRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{isAnswerRevealed ? t('hideAnswerExplanation') : t('showAnswerExplanation')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleRemoveItem(bm.questionId)}
                      title={
                        activeTab === 'mistakes'
                          ? language === 'hi'
                            ? 'नोटबुक से हटाएं'
                            : 'Mark Mastered'
                          : t('removeBookmark')
                      }
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-red-500/12 hover:bg-red-500/20 border border-red-500/35 text-xs font-bold text-red-700 dark:text-red-300 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {activeTab === 'mistakes'
                          ? language === 'hi'
                            ? 'तैयार (हटाएं)'
                            : 'Mark Mastered'
                          : t('removeBookmark')}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Question Statements */}
                <div className="space-y-1.5">
                  {embedded ? (
                    <h3 className="text-base sm:text-lg font-black text-tm-text leading-snug">
                      {bm.questionHi}
                    </h3>
                  ) : (
                    <h2 className="text-base sm:text-lg font-black text-tm-text leading-snug">
                      {bm.questionHi}
                    </h2>
                  )}
                  <p className="text-sm text-tm-text-soft italic leading-snug">
                    {bm.questionEn}
                  </p>
                </div>

                {/* Interactive Self-Test Options */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {bm.optionsHi.map((optHi, optIdx) => {
                    const optEn = bm.optionsEn[optIdx];
                    const isSelected = chosenOption === optIdx;
                    const isCorrect = optIdx === bm.correctOptionIndex;

                    let optClass = 'bg-tm-bg border-tm-border text-tm-text-soft hover:border-tm-accent/50';
                    let badgeClass = 'bg-tm-surface-alt text-tm-text-soft';

                    if (isAnswerRevealed) {
                      if (isCorrect) {
                        optClass = 'bg-emerald-500/15 border-emerald-600 text-emerald-950 dark:text-emerald-50';
                        badgeClass = 'bg-emerald-600 text-white font-black';
                      } else if (isSelected && !isCorrect) {
                        optClass = 'bg-red-500/15 border-red-600 text-red-950 dark:text-red-50';
                        badgeClass = 'bg-red-600 text-white font-black';
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() =>
                          setBookmarkAttemptAnswers((prev) => ({
                            ...prev,
                            [bm.id]: optIdx,
                          }))
                        }
                        className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all ${optClass}`}
                      >
                        <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${badgeClass}`}>
                          {letters[optIdx]}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs sm:text-sm font-bold leading-snug">{optHi}</p>
                          <p className="text-xs text-tm-text-muted leading-snug mt-0.5">{optEn}</p>
                        </div>
                        {isAnswerRevealed && isCorrect && (
                          <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        )}
                        {isAnswerRevealed && isSelected && !isCorrect && (
                          <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Revealed Bilingual Explanation */}
                {isAnswerRevealed && (
                  <div className="bg-tm-bg border border-tm-accent/50 p-4 rounded-xl space-y-2 text-xs sm:text-sm">
                    <p className="font-black text-tm-accent flex items-center gap-1.5">
                      <CheckCircle className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                      <span>
                        {language === 'hi'
                          ? `सही उत्तर: विकल्प ${letters[bm.correctOptionIndex]}`
                          : `Correct Answer: Option ${letters[bm.correctOptionIndex]}`}
                      </span>
                    </p>
                    {bm.explanationHi && (
                      <p className="text-tm-text-soft leading-relaxed">{bm.explanationHi}</p>
                    )}
                    {bm.explanationEn && (
                      <p className="text-tm-text-muted leading-relaxed border-t border-tm-border pt-1.5">
                        {bm.explanationEn}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
