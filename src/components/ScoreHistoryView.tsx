import React, { useState, useEffect, useMemo } from 'react';
import { Award, ArrowUpDown, BookOpen, Filter } from 'lucide-react';
import { ScoreCard } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { getUserScoreCards } from '../firebase/db';
import { CLOUD_UPDATED_EVENT } from '../utils/cloudSync';
import { SelectDropdown } from './DropdownMenu';
import { CircularAvatar } from './CircularAvatar';
import { AaravBrandLogo } from './AaravBrandLogo';
import studentStudyDeskImg from '../assets/images/student_study_desk_1795312691683.jpg';

interface ScoreHistoryViewProps {
  onOpenScoreCard: (card: ScoreCard) => void;
  onNavigate: (view: string) => void;
}

export const ScoreHistoryView: React.FC<ScoreHistoryViewProps> = ({ 
  onOpenScoreCard, 
  onNavigate 
}) => {
  const { t, language } = useLanguage();
  const { currentUser } = useAuth();
  
  const [cards, setCards] = useState<ScoreCard[]>([]);
  const [filterExam, setFilterExam] = useState<string>('all');
  const [filterResult, setFilterResult] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'date_desc' | 'score_desc' | 'score_asc'>('date_desc');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadCards();
    const onCloudUpdated = () => {
      void loadCards();
    };
    window.addEventListener(CLOUD_UPDATED_EVENT, onCloudUpdated);
    return () => window.removeEventListener(CLOUD_UPDATED_EVENT, onCloudUpdated);
  }, [currentUser?.uid]);

  const loadCards = async () => {
    setIsLoading(true);
    try {
      const list = currentUser?.uid 
        ? await getUserScoreCards(currentUser.uid)
        : [];
      setCards(list);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredCards = useMemo(() => {
    const list = cards.filter(c => {
      const matchesExam = filterExam === 'all' || c.exam === filterExam;
      const matchesResult = filterResult === 'all' || c.result === filterResult;
      return matchesExam && matchesResult;
    });
    return [...list].sort((a, b) => {
      if (sortOrder === 'score_desc') return b.percentage - a.percentage;
      if (sortOrder === 'score_asc') return a.percentage - b.percentage;
      return new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime();
    });
  }, [cards, filterExam, filterResult, sortOrder]);

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      
      {/* Header with Candidate Circular Avatar & Study Desk Visual */}
      <div className="bg-tm-surface p-5 sm:p-7 rounded-2xl border border-tm-border shadow-xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center gap-3.5">
              {currentUser && (
                <CircularAvatar
                  src={currentUser.photoUrl}
                  alt={currentUser.fullName}
                  fallbackText={currentUser.fullName}
                  size="md"
                  ringTone="accent"
                />
              )}
              <div className="min-w-0">
                <span className="text-xs font-black text-tm-accent uppercase tracking-wider block">
                  {language === 'hi' ? 'परीक्षा परिणाम और प्रमाण पत्र' : 'EXAM RESULTS & CERTIFICATES'}
                </span>
                <h1 className="text-2xl sm:text-3xl font-black text-tm-text text-balance">
                  {t('scoreHistory')}
                </h1>
              </div>
            </div>
            <p className="text-xs sm:text-sm text-tm-text-soft">
              {language === 'hi'
                ? 'आपके द्वारा दिए गए सभी टेस्ट्स व प्रमाणित स्कोर कार्ड का संपूर्ण रिकॉर्ड'
                : 'Comprehensive archive of all your attempted mock tests and verified certificates'}
            </p>
            <div>
              <button
                onClick={() => onNavigate('exams')}
                className="bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-md active:scale-95 transition-all"
              >
                + {language === 'hi' ? 'नया टेस्ट दें' : 'Take New Test'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative aspect-[16/9] rounded-xl overflow-hidden border border-tm-border bg-slate-900 group">
              <img
                src={studentStudyDeskImg}
                alt={language === 'hi' ? 'स्कोर कार्ड एवं परीक्षा अभ्यास' : 'Mock test preparation archive'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3 flex items-center gap-2">
                <span className="p-0.5 shrink-0">
                  <AaravBrandLogo variant="icon" className="w-7 h-7" />
                </span>
                <div className="min-w-0 leading-tight text-white">
                  <p className="text-xs font-extrabold tabular-nums truncate">
                    {cards.length} {language === 'hi' ? 'सहेजे गए स्कोर कार्ड' : 'Saved Score Cards'}
                  </p>
                  <p className="text-[10px] text-amber-300 font-semibold truncate">
                    Aarav IT Solutions · {language === 'hi' ? 'PDF प्रमाण पत्र' : 'PDF Certificates'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Dropdown Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-tm-surface p-4 rounded-2xl border border-tm-border">
        <SelectDropdown
          label={language === 'hi' ? 'परीक्षा चुनें (Exam)' : 'Filter by Exam'}
          labelIcon={<BookOpen className="w-3.5 h-3.5 text-tm-accent" />}
          value={filterExam}
          onChange={setFilterExam}
          options={[
            { value: 'all', label: language === 'hi' ? 'सभी परीक्षाएं' : 'All Exams', badge: cards.length },
            { value: 'UPTET', label: 'UPTET' },
            { value: 'CTET', label: 'CTET' },
            { value: 'SUPER_TET_PRT', label: 'Super TET Primary' },
            { value: 'SUPER_TET_JUNIOR', label: 'Super TET Junior' },
            { value: 'TGT', label: 'TGT' },
            { value: 'PGT', label: 'PGT' },
          ]}
        />

        <SelectDropdown
          label={language === 'hi' ? 'परिणाम स्थिति (Result)' : 'Result Status'}
          labelIcon={<Filter className="w-3.5 h-3.5 text-tm-accent" />}
          value={filterResult}
          onChange={setFilterResult}
          options={[
            { value: 'all', label: language === 'hi' ? 'सभी परिणाम' : 'All Results' },
            { value: 'QUALIFIED', label: language === 'hi' ? 'केवल उत्तीर्ण (Qualified)' : 'Qualified Only', dotClass: 'bg-emerald-500' },
            { value: 'NOT_QUALIFIED', label: language === 'hi' ? 'अनुत्तीर्ण (Not Qualified)' : 'Not Qualified', dotClass: 'bg-red-500' },
          ]}
        />

        <SelectDropdown<'date_desc' | 'score_desc' | 'score_asc'>
          label={language === 'hi' ? 'क्रमबद्ध करें (Sort)' : 'Sort By'}
          labelIcon={<ArrowUpDown className="w-3.5 h-3.5 text-tm-accent" />}
          value={sortOrder}
          onChange={setSortOrder}
          options={[
            { value: 'date_desc', label: language === 'hi' ? 'नवीनतम पहले' : 'Most Recent First' },
            { value: 'score_desc', label: language === 'hi' ? 'उच्चतम स्कोर पहले' : 'Highest Score First' },
            { value: 'score_asc', label: language === 'hi' ? 'न्यूनतम स्कोर पहले' : 'Lowest Score First' },
          ]}
        />
      </div>

      {/* Cards List */}
      {filteredCards.length === 0 ? (
        <div className="bg-tm-surface p-12 rounded-2xl border border-tm-border text-center space-y-3">
          <Award className="w-12 h-12 text-tm-text-muted mx-auto" />
          <h2 className="text-lg font-bold text-tm-text">
            {currentUser
              ? (language === 'hi' ? 'कोई स्कोर कार्ड नहीं मिला' : 'No score cards found')
              : (language === 'hi' ? 'स्कोर कार्ड देखने के लिए लॉगिन करें' : 'Login to view your score cards')}
          </h2>
          <p className="text-xs sm:text-sm text-tm-text-muted">
            {currentUser
              ? (language === 'hi'
                  ? 'आधिकारिक प्रमाण पत्र प्राप्त करने के लिए UPTET, CTET, Super TET और TGT/PGT पिछले वर्षों के पेपर हल करें।'
                  : 'Start practicing UPTET, CTET, Super TET & TGT/PGT past papers to generate official certificates.')
              : (language === 'hi'
                  ? 'कृपया होम पेज से लॉगिन या नया पंजीकरण करें।'
                  : 'Please login or complete new registration from the Home page.')}
          </p>
          <button
            onClick={() => onNavigate(currentUser ? 'exams' : 'home')}
            className="bg-tm-accent text-tm-accent-fg font-black text-sm px-5 py-2.5 rounded-xl shadow-md"
          >
            {currentUser ? t('startPractice') : (language === 'hi' ? 'होम / लॉगिन पर जाएं' : 'Go to Home Login')}
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredCards.map((sc) => (
            <div
              key={sc.id}
              onClick={() => onOpenScoreCard(sc)}
              className="bg-tm-surface hover:bg-tm-surface-alt p-5 rounded-2xl border border-tm-border hover:border-tm-accent/60 cursor-pointer transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 group shadow-md"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-tm-accent bg-tm-bg px-2 py-0.5 rounded border border-tm-border">
                    {sc.certificateId}
                  </span>
                  <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                    sc.result === 'QUALIFIED' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                  }`}>
                    {sc.result}
                  </span>
                </div>
                <h2 className="text-lg font-black text-tm-text group-hover:text-tm-accent transition-colors">
                  {sc.exam} {sc.year} · {sc.paper}
                </h2>
                <p className="text-xs text-tm-text-soft">
                  Candidate: <span className="text-tm-text font-bold">{sc.candidateName}</span> · {new Date(sc.completedAt).toLocaleDateString()}
                </p>
              </div>

              <div className="flex items-center gap-5 self-end sm:self-auto">
                <div className="text-right">
                  <span className="text-xl font-black text-tm-text block">
                    {sc.marks}/{sc.totalQuestions}
                  </span>
                  <span className="text-xs font-bold text-tm-accent">
                    {sc.percentage}%
                  </span>
                </div>
                <button className="bg-tm-accent text-tm-accent-fg font-black px-4 py-2 rounded-xl text-xs shadow-md group-hover:bg-tm-accent-hover transition-all">
                  View Card
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  );
};
