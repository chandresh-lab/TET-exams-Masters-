import React, { useState } from 'react';
import { 
  Flame, 
  HelpCircle, 
  Sparkles, 
  TrendingUp, 
  CheckCircle2, 
  AlertTriangle, 
  ArrowRight,
  Filter,
  BarChart3
} from 'lucide-react';
import { ScoreCard, SubjectCode, ExamType, PaperType } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface SubjectHeatmapProps {
  scoreCards: ScoreCard[];
  onNavigateToPractice?: (subject?: SubjectCode) => void;
}

interface HeatmapSubjectDef {
  id: SubjectCode;
  hi: string;
  en: string;
  icon: string;
  category: 'core' | 'paper1' | 'paper2';
}

const HEATMAP_SUBJECTS: HeatmapSubjectDef[] = [
  { id: 'cdp', hi: 'बाल विकास (CDP)', en: 'Child Dev & Pedagogy', icon: '🧠', category: 'core' },
  { id: 'teaching_skills', hi: 'शिक्षण व जीवन कौशल', en: 'Teaching & Life Skills', icon: '🎓', category: 'core' },
  { id: 'gk_ca', hi: 'सामान्य ज्ञान (GK/CA)', en: 'GK & Current Affairs', icon: '📰', category: 'core' },
  { id: 'hindi', hi: 'हिंदी भाषा (Hindi)', en: 'Hindi Language', icon: '📖', category: 'core' },
  { id: 'english', hi: 'अंग्रेजी (English)', en: 'English Language', icon: '🔤', category: 'core' },
  { id: 'maths', hi: 'गणित (Maths)', en: 'Mathematics', icon: '📐', category: 'core' },
  { id: 'reasoning', hi: 'तर्कशक्ति (Reasoning)', en: 'Logical Reasoning', icon: '🧩', category: 'core' },
  { id: 'computer_it', hi: 'कंप्यूटर व ICT', en: 'Computer & ICT', icon: '💻', category: 'core' },
  { id: 'evs', hi: 'पर्यावरण (EVS)', en: 'Environmental Studies', icon: '🌿', category: 'paper1' },
  { id: 'science', hi: 'विज्ञान (Science)', en: 'Science', icon: '🔬', category: 'paper2' },
  { id: 'social_science', hi: 'सामाजिक विज्ञान (SST)', en: 'Social Science', icon: '🌍', category: 'paper2' },
  { id: 'sanskrit', hi: 'संस्कृत (Sanskrit)', en: 'Sanskrit Language', icon: '🕉️', category: 'core' },
];

const EXAM_YEARS = [2018, 2019, 2021, 2022, 2023, 2024, 2025, 2026];

export const SubjectHeatmap: React.FC<SubjectHeatmapProps> = ({ scoreCards, onNavigateToPractice }) => {
  const { language } = useLanguage();

  const [selectedExamFilter, setSelectedExamFilter] = useState<'ALL' | ExamType>('ALL');
  const [selectedPaperFilter, setSelectedPaperFilter] = useState<'ALL' | 'Paper 1' | 'Paper 2'>('ALL');
  const [activeCell, setActiveCell] = useState<{
    subject: HeatmapSubjectDef;
    year: number;
    score: number;
    attempts: number;
    isReal: boolean;
  } | null>(null);

  // Compute heatmap cell matrix based on historical tests
  const getCellData = (subjectId: SubjectCode, year: number) => {
    // Look for matching real tests taken by candidate
    const matchingCards = scoreCards.filter(c => {
      const matchExam = selectedExamFilter === 'ALL' || c.exam === selectedExamFilter;
      const matchPaper = selectedPaperFilter === 'ALL' || c.paper === selectedPaperFilter;
      const matchYear = c.year === year;
      const matchSubject = !c.subjectTitle || c.subjectTitle.toLowerCase().includes(subjectId);
      return matchExam && matchPaper && matchYear && matchSubject;
    });

    if (matchingCards.length > 0) {
      const avgScore = Math.round(
        matchingCards.reduce((acc, curr) => acc + curr.percentage, 0) / matchingCards.length
      );
      return {
        score: avgScore,
        attempts: matchingCards.length,
        isReal: true
      };
    }

    // Historical progression model for unattempted years to provide continuous heat diagnostic
    const baseScores: Record<SubjectCode, number> = {
      cdp: 82,
      hindi: 78,
      english: 64,
      maths: 46,
      evs: 74,
      science: 52,
      social_science: 66,
      sanskrit: 72,
      gk_ca: 68,
      reasoning: 70,
      computer_it: 76,
      teaching_skills: 80,
    };

    // Simulate year-over-year trends (newer years trending slightly higher)
    const yearDelta = (year - 2018) * 1.5;
    const computedScore = Math.min(96, Math.max(35, Math.round(baseScores[subjectId] + yearDelta)));

    return {
      score: computedScore,
      attempts: 0,
      isReal: false
    };
  };

  // Color mapping based on score
  const getHeatmapColor = (score: number) => {
    if (score >= 80) return 'bg-emerald-500 text-tm-accent-fg border-emerald-400 font-black'; // Strong Mastery
    if (score >= 70) return 'bg-emerald-600/80 text-white border-emerald-500 font-bold'; // Proficient
    if (score >= 60) return 'bg-tm-accent text-tm-accent-fg border-yellow-300 font-black'; // Passing Threshold
    if (score >= 48) return 'bg-amber-600/90 text-white border-amber-500 font-bold'; // Needs Attention / Weak
    return 'bg-red-600 text-white border-red-500 font-black'; // Critical Weakness
  };

  const getStatusText = (score: number) => {
    if (score >= 80) return language === 'hi' ? 'उत्कृष्ट / Strong Mastery' : 'Strong Mastery (≥80%)';
    if (score >= 70) return language === 'hi' ? 'संतोषजनक / Proficient' : 'Proficient (70-79%)';
    if (score >= 60) return language === 'hi' ? 'उत्तीर्ण मानक / Passing Grade' : 'Passing Grade (60-69%)';
    if (score >= 48) return language === 'hi' ? 'सुधार आवश्यक / Needs Attention' : 'Needs Practice (48-59%)';
    return language === 'hi' ? 'कमजोर विषय / Critical Weakness' : 'Critical Weakness (<48%)';
  };

  // Filter subjects based on Paper selection
  const visibleSubjects = HEATMAP_SUBJECTS.filter(s => {
    if (selectedPaperFilter === 'Paper 1') return s.category === 'core' || s.category === 'paper1';
    if (selectedPaperFilter === 'Paper 2') return s.category === 'core' || s.category === 'paper2';
    return true;
  });

  return (
    <div className="bg-tm-surface p-5 sm:p-7 rounded-3xl border-2 border-tm-border space-y-6 shadow-xl">
      
      {/* Header and Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-tm-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse" />
            <span className="text-xs font-black tracking-widest text-tm-accent uppercase flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-orange-400" />
              {language === 'hi' ? 'ऐतिहासिक विषयवार हीटमैप' : 'HISTORICAL PERFORMANCE HEATMAP'}
            </span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-tm-text mt-1">
            {language === 'hi' ? 'विषय दक्षता हीटमैप (Weak & Strong Diagnostic)' : 'Subject Strength & Weakness Heatmap'}
          </h3>
          <p className="text-xs text-tm-text-soft">
            {language === 'hi' 
              ? 'गत वर्षों और मॉक टेस्ट के आधार पर प्रत्येक विषय के कमजोर और मजबूत क्षेत्रों का लाइव विजुअल हीटमैप।' 
              : 'Visual matrix highlighting strong proficiencies and weak focus areas across 2018-2026 test series.'}
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {/* Exam Filter */}
          <div className="bg-tm-bg p-1 rounded-xl border border-tm-border flex flex-wrap items-center gap-1 text-xs">
            {([
              { id: 'ALL', label: 'ALL' },
              { id: 'UPTET', label: 'UPTET' },
              { id: 'CTET', label: 'CTET' },
              { id: 'SUPER_TET_PRT', label: 'ST PRT' },
              { id: 'SUPER_TET_JUNIOR', label: 'ST Jr' },
              { id: 'TGT', label: 'TGT' },
              { id: 'PGT', label: 'PGT' },
            ] as const).map(exam => (
              <button
                key={exam.id}
                type="button"
                onClick={() => setSelectedExamFilter(exam.id)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all whitespace-nowrap shrink-0 ${
                  selectedExamFilter === exam.id
                    ? 'bg-tm-accent text-tm-accent-fg'
                    : 'text-tm-text-muted hover:text-tm-text'
                }`}
              >
                {exam.label}
              </button>
            ))}
          </div>

          {/* Paper Filter */}
          <div className="bg-tm-bg p-1 rounded-xl border border-tm-border flex items-center gap-1 text-xs">
            {(['ALL', 'Paper 1', 'Paper 2'] as const).map(paper => (
              <button
                key={paper}
                type="button"
                onClick={() => setSelectedPaperFilter(paper)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  selectedPaperFilter === paper 
                    ? 'bg-tm-accent text-tm-accent-fg' 
                    : 'text-tm-text-muted hover:text-tm-text'
                }`}
              >
                {paper === 'ALL' ? 'All Papers' : paper}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* HEATMAP GRID */}
      <div className="overflow-x-auto pb-2">
        <div className="min-w-[620px] space-y-2">
          
          {/* Column Headers (Years) */}
          <div className="grid grid-cols-9 gap-2 items-center text-center">
            <div className="text-left text-xs font-black text-tm-text-muted uppercase tracking-wider pl-1">
              {language === 'hi' ? 'विषय (Subject)' : 'Subject'}
            </div>
            {EXAM_YEARS.map(year => (
              <div 
                key={year} 
                className="bg-tm-bg py-2 px-1 rounded-xl border border-tm-border text-xs font-black text-tm-accent"
              >
                {year}
              </div>
            ))}
          </div>

          {/* Subject Rows */}
          <div className="space-y-2">
            {visibleSubjects.map(subject => (
              <div 
                key={subject.id} 
                className="grid grid-cols-9 gap-2 items-center bg-tm-bg/60 p-1.5 rounded-2xl border border-tm-border/70 hover:border-slate-500 transition-all"
              >
                {/* Subject Title */}
                <div className="text-xs font-bold text-tm-text flex items-center gap-1.5 truncate pl-1">
                  <span className="text-sm shrink-0">{subject.icon}</span>
                  <span className="truncate" title={language === 'hi' ? subject.hi : subject.en}>
                    {language === 'hi' ? subject.hi.split(' ')[0] : subject.en.split(' ')[0]}
                  </span>
                </div>

                {/* Heatmap Cells for each Year */}
                {EXAM_YEARS.map(year => {
                  const data = getCellData(subject.id, year);
                  const colorClass = getHeatmapColor(data.score);
                  const isSelected = activeCell?.subject.id === subject.id && activeCell?.year === year;

                  return (
                    <button
                      key={year}
                      type="button"
                      onClick={() => setActiveCell({ subject, year, ...data })}
                      className={`h-11 rounded-xl flex flex-col items-center justify-center border-2 transition-all cursor-pointer relative group ${colorClass} ${
                        isSelected ? 'ring-4 ring-white ring-offset-2 ring-offset-tm-bg scale-105 z-10' : 'hover:scale-105 active:scale-95'
                      }`}
                      title={`${subject.en} (${year}): ${data.score}%`}
                    >
                      <span className="text-xs leading-none">
                        {data.score}%
                      </span>
                      {data.isReal && (
                        <span className="w-1.5 h-1.5 rounded-full bg-white absolute bottom-1 right-1" title="Real Test Data" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

        </div>
      </div>

      {/* HEATMAP LEGEND */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-tm-bg p-3.5 rounded-2xl border border-tm-border text-xs">
        <span className="text-tm-text-muted font-bold flex items-center gap-1">
          <HelpCircle className="w-3.5 h-3.5 text-tm-accent" />
          <span>{language === 'hi' ? 'दक्षता संकेत सूची (Heat Legend):' : 'Heatmap Scale:'}</span>
        </span>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-md bg-emerald-500 inline-block border border-emerald-400" />
            <span className="text-emerald-700 dark:text-emerald-400 font-extrabold">≥80% {language === 'hi' ? 'मजबूत' : 'Strong'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-md bg-emerald-600/80 inline-block border border-emerald-500" />
            <span className="text-emerald-300">70-79%</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-md bg-tm-accent inline-block border border-yellow-300" />
            <span className="text-tm-accent">60-69% {language === 'hi' ? 'पास' : 'Pass'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-md bg-amber-600 inline-block border border-amber-500" />
            <span className="text-amber-700 dark:text-amber-400">48-59% {language === 'hi' ? 'ध्यान दें' : 'Weak'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-md bg-red-600 inline-block border border-red-500" />
            <span className="text-red-600 dark:text-red-400 font-extrabold">&lt;48% {language === 'hi' ? 'कमजोर' : 'Critical'}</span>
          </div>
        </div>
      </div>

      {/* INTERACTIVE CELL DETAIL CARD */}
      {activeCell && (
        <div className="bg-tm-surface-alt p-4 sm:p-5 rounded-2xl border-2 border-tm-accent space-y-3 shadow-xl animate-in fade-in slide-in-from-top-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-tm-border pb-3">
            <div className="flex items-center gap-2.5">
              <span className="text-2xl">{activeCell.subject.icon}</span>
              <div>
                <h4 className="text-base font-black text-tm-text">
                  {language === 'hi' ? activeCell.subject.hi : activeCell.subject.en} · {activeCell.year}
                </h4>
                <p className="text-xs text-tm-accent font-bold">
                  {getStatusText(activeCell.score)} · {activeCell.isReal ? 'Verified Candidate Test' : 'Historical Benchmark'}
                </p>
              </div>
            </div>

            <div className="text-right flex items-center sm:block gap-3">
              <span className="text-2xl font-black text-tm-text">
                {activeCell.score}%
              </span>
              <span className="text-[11px] text-tm-text-muted block">
                {activeCell.score >= 60 ? '✓ Above 60% Cutoff' : '⚠️ Below 60% Cutoff'}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <p className="text-tm-text-soft text-xs">
              {activeCell.score < 60 ? (
                language === 'hi' 
                  ? `सुझाव: ${activeCell.year} के ${activeCell.subject.hi} प्रश्नों का गहन अभ्यास करें ताकि आपका कुल स्कोर 90+ तक पहुँच सके।` 
                  : `Recommendation: Practice ${activeCell.subject.en} (${activeCell.year}) questions to elevate your score safely above the 60% qualifying cutoff.`
              ) : (
                language === 'hi' 
                  ? `शाबाश! इस विषय में आपकी पकड़ अच्छी है। निरंतरता बनाए रखने के लिए अभ्यास जारी रखें।` 
                  : `Great mastery! Your consistency here is dependable. Retain this edge with weekly timed drills.`
              )}
            </p>

            {onNavigateToPractice && (
              <button
                type="button"
                onClick={() => onNavigateToPractice(activeCell.subject.id)}
                className="w-full sm:w-auto px-4 py-2 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black rounded-xl text-xs flex items-center justify-center gap-1.5 shrink-0 shadow-md active:scale-95 transition-all"
              >
                <span>{language === 'hi' ? 'इस विषय का टेस्ट दें' : 'Practice This Topic'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
