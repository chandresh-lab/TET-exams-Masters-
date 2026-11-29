import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  Search,
  X,
  HelpCircle,
  MessageSquare,
  CreditCard,
  BookOpen,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  fetchLivePaymentSettings,
  getCachedPaymentSettings,
  getFeaturedProPrice,
  subscribePaymentSettings,
} from '../utils/paymentConfig';
import { PaymentSettingsConfig } from '../types';

export type FaqCategory = 'all' | 'tgt_pgt' | 'payment' | 'preparation';

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'all'>;
  categoryLabelHi: string;
  categoryLabelEn: string;
  questionHi: string;
  questionEn: string;
  answerHi: string;
  answerEn: string;
  keywords: string;
}

interface FAQSectionProps {
  onNavigateContact: () => void;
  onNavigateExams: () => void;
  onOpenUpgrade?: () => void;
}

export const FAQSection: React.FC<FAQSectionProps> = ({
  onNavigateContact,
  onNavigateExams,
  onOpenUpgrade,
}) => {
  const { language } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<FaqCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [openId, setOpenId] = useState<string>('tgt-pattern');
  const [paymentConfig, setPaymentConfig] = useState<PaymentSettingsConfig>(() =>
    getCachedPaymentSettings()
  );

  useEffect(() => {
    const unsub = subscribePaymentSettings((cfg) => setPaymentConfig(cfg));
    void fetchLivePaymentSettings().then((cfg) => setPaymentConfig(cfg));
    return unsub;
  }, []);

  const startingPrice = useMemo(() => {
    const enabledAmounts = (paymentConfig.plans || [])
      .filter((p) => p.enabled !== false)
      .map((p) => p.amount);
    if (enabledAmounts.length > 0) return Math.min(...enabledAmounts);
    return getFeaturedProPrice(paymentConfig);
  }, [paymentConfig]);

  const supportEmail = paymentConfig.supportEmail || 'aaravitssolutions@gmail.com';
  const upiId = paymentConfig.upiId || '7607640067@pthdfc';

  const faqItems: FaqItem[] = useMemo(
    () => [
      {
        id: 'tgt-pattern',
        category: 'tgt_pgt',
        categoryLabelHi: 'TGT / PGT परीक्षा संरचना',
        categoryLabelEn: 'TGT / PGT Structure',
        questionHi: 'UP TGT और UP PGT परीक्षा का पैटर्न, कुल प्रश्न और अंक प्रणाली क्या है?',
        questionEn: 'What is the UP TGT and UP PGT exam pattern, question count, and marking scheme?',
        answerHi:
          'UP TGT में संबंधित विषय से 125 बहुविकल्पीय प्रश्न पूछे जाते हैं (कुल 500 अंक, प्रत्येक प्रश्न 4 अंक का, समय 2 घंटे) और इसमें साक्षात्कार नहीं होता। UP PGT लिखित परीक्षा में भी 125 प्रश्न (425 अंक, प्रति प्रश्न 3.4 अंक, समय 2 घंटे) होते हैं, जिसके बाद 50 अंकों का साक्षात्कार व 25 अंक विशेष योग्यता (B.Ed/M.Ed/PhD) के लिए निर्धारित हैं। दोनों परीक्षाओं में नकारात्मक अंकन (Negative Marking) नहीं होता।',
        answerEn:
          'UP TGT consists of 125 subject-specific MCQs worth 500 marks (4 marks each) in 2 hours with no interview stage. UP PGT written exam also has 125 MCQs worth 425 marks (3.4 marks each) in 2 hours, followed by a 50-mark interview and 25 marks for special academic weightage (B.Ed/M.Ed/PhD). Neither exam has negative marking.',
        keywords: 'tgt pgt pattern marks 125 500 425 negative marking duration interview',
      },
      {
        id: 'tgt-pgt-subjects',
        category: 'tgt_pgt',
        categoryLabelHi: 'TGT / PGT परीक्षा संरचना',
        categoryLabelEn: 'TGT / PGT Structure',
        questionHi: 'TET MASTER में TGT और PGT के कौन-कौन से वर्षवार पेपर व विषय उपलब्ध हैं?',
        questionEn: 'Which TGT and PGT subjects and previous-year papers are included on TET MASTER?',
        answerHi:
          'यहाँ 2013 से 2026 तक के TGT (हिंदी साहित्य, अंग्रेजी साहित्य, संस्कृत, सामाजिक विज्ञान SST, गणित और विज्ञान) तथा PGT (मानविकी, साहित्यिक आलोचना, उच्च गणित, भौतिक विज्ञान, रसायन विज्ञान और जीव विज्ञान) के 2,000+ द्विभाषी प्रश्न विस्तृत व्याख्या सहित उपलब्ध हैं।',
        answerEn:
          'Our archive covers 2013–2026 papers with 2,000+ bilingual MCQs and detailed explanations across TGT (Hindi Literature, English Literature, Sanskrit, Social Studies, Maths, Science) and PGT (Humanities, Literary Criticism, Higher Mathematics, Physics, Chemistry, Biology).',
        keywords: 'subjects year wise 2013 2026 syllabus tgt hindi english maths science sst pgt physics chemistry biology',
      },
      {
        id: 'tgt-pgt-eligibility',
        category: 'tgt_pgt',
        categoryLabelHi: 'TGT / PGT परीक्षा संरचना',
        categoryLabelEn: 'TGT / PGT Structure',
        questionHi: 'TGT (कक्षा 9–10) और PGT (कक्षा 11–12) के लिए शैक्षिक योग्यता में क्या अंतर है?',
        questionEn: 'What is the eligibility difference between TGT (Classes 9–10) and PGT (Classes 11–12)?',
        answerHi:
          'TGT पदों के लिए संबंधित विषय में स्नातक (Graduation) के साथ B.Ed अनिवार्य है। PGT पदों के लिए संबंधित विषय में स्नातकोत्तर (Master’s / Post-Graduation) डिग्री आवश्यक होती है; UP PGT में B.Ed अनिवार्य नहीं है लेकिन B.Ed, M.Ed या PhD होने पर अतिरिक्त भारांक (Weightage) मिलता है।',
        answerEn:
          'TGT requires a Bachelor’s degree in the relevant subject along with a B.Ed qualification. PGT requires a Master’s (Post-Graduate) degree in the target subject; while B.Ed is not mandatory for UP PGT eligibility, holding B.Ed, M.Ed, or PhD awards additional weightage marks.',
        keywords: 'eligibility qualification b.ed graduation post graduation pg masters class 9 10 11 12',
      },
      {
        id: 'tet-vs-tgt-pgt',
        category: 'tgt_pgt',
        categoryLabelHi: 'TGT / PGT परीक्षा संरचना',
        categoryLabelEn: 'TGT / PGT Structure',
        questionHi: 'UPTET / CTET, Super TET और TGT / PGT मॉक टेस्ट में क्या अंतर है?',
        questionEn: 'How do UPTET/CTET, Super TET, and TGT/PGT mock tests differ in the app?',
        answerHi:
          'UPTET व CTET पात्रता परीक्षाएं हैं (150 प्रश्न, 2.5 घंटे, उत्तीर्ण मानक 60% / 55% आरक्षित वर्ग)। Super TET PRT व Junior (150 प्रश्न) भर्ती परीक्षाएं हैं जिनमें GK, शिक्षण कौशल व विषय शामिल हैं। वहीं TGT और PGT पूर्णतः विषय-विशेषज्ञ (125 प्रश्न, 2 घंटे) मेरिट आधारित भर्ती परीक्षाएं हैं। आप Exam Selector से सभी के पूर्ण मॉक या 30-प्रश्नों के विषयवार स्प्रिंट चला सकते हैं।',
        answerEn:
          'UPTET and CTET are 150-question (2.5h) eligibility exams requiring 60% (55% reserved). Super TET PRT/Junior are 150-question selection exams covering GK, teaching skills, and core subjects. TGT and PGT focus strictly on 125 advanced subject MCQs (2h). You can run full simulations or 30-question topic sprints for all six tracks from the Exam Selector.',
        keywords: 'difference uptet ctet super tet tgt pgt passing marks 150 125',
      },
      {
        id: 'payment-process',
        category: 'payment',
        categoryLabelHi: 'पेमेंट व PRO प्लान',
        categoryLabelEn: 'Payments & PRO Access',
        questionHi: 'UPI QR कोड या बैंक ट्रांसफर से PRO प्लान कैसे सक्रिय करें?',
        questionEn: 'How do I activate PRO membership using UPI QR Code or Bank Transfer?',
        answerHi:
          `PRO अपग्रेड विंडो खोलकर अपना पसंदीदा प्लान चुनें (शुरुआती शुल्क ₹${startingPrice})। आप स्क्रीन पर बने डायनामिक UPI QR कोड को GPay/PhonePe/Paytm से स्कैन कर सकते हैं या UPI ID (${upiId}) व बैंक खाते में भुगतान कर सकते हैं। भुगतान के बाद 12-अंकों का UTR / रेफरेंस नंबर दर्ज करें—सत्यापन होते ही PRO एक्सेस तुरंत सक्रिय हो जाता है।`,
        answerEn:
          `Open the PRO Upgrade modal and pick a plan (starting at ₹${startingPrice}). Scan the dynamically generated UPI QR code with any UPI app (GPay, PhonePe, Paytm), pay directly to ${upiId}, or use the listed bank transfer details. Enter your 12-digit UTR/Transaction Reference ID to verify and unlock PRO access immediately.`,
        keywords: 'payment upi qr code bank transfer utr price pro activate upgrade',
      },
      {
        id: 'payment-debited-pending',
        category: 'payment',
        categoryLabelHi: 'पेमेंट व PRO प्लान',
        categoryLabelEn: 'Payments & PRO Access',
        questionHi: 'पैसे कट गए लेकिन PRO सक्रिय नहीं हुआ या UTR त्रुटि आ रही है—क्या करें?',
        questionEn: 'Amount was debited from my bank/UPI, but PRO did not activate or UTR failed—what should I do?',
        answerHi:
          `सबसे पहले सुनिश्चित करें कि आपने 12-अंकों का सही UTR नंबर बिना स्पेस के दर्ज किया है और पहले से उपयोग किया गया UTR दोबारा नहीं डाला है। यदि नेटवर्क बाधा के कारण सत्यापन अटक गया है, तो अपनी पंजीकृत ईमेल व पेमेंट स्क्रीनशॉट/UTR विवरण ${supportEmail} पर भेजें—एडमिन टीम सत्यापन करके आपका PRO खाता सक्रिय कर देगी।`,
        answerEn:
          `First verify that you entered the exact 12-digit UTR number without spaces and have not submitted a duplicate transaction reference. If network interruption prevented instant verification, email your registered account email and UTR/payment screenshot to ${supportEmail}—our support team will manually reconcile and activate your PRO pass.`,
        keywords: 'debited money deducted failed pending utr duplicate error help support',
      },
      {
        id: 'payment-refund-policy',
        category: 'payment',
        categoryLabelHi: 'पेमेंट व PRO प्लान',
        categoryLabelEn: 'Payments & PRO Access',
        questionHi: 'दोहरे भुगतान (Duplicate Payment) पर रिफंड प्रक्रिया और समय-सीमा क्या है?',
        questionEn: 'What is the refund policy and timeline for duplicate or accidental payments?',
        answerHi:
          `यदि एक ही प्लान के लिए तकनीकी त्रुटि से दो बार भुगतान कट जाता है, तो दोनों UTR नंबर के साथ ${supportEmail} पर ईमेल करें या Contact Us फॉर्म भरें। बैंक मिलान के बाद 7 कार्य दिवसों के भीतर रिफंड प्रक्रिया पूरी कर दी जाती है।`,
        answerEn:
          `If a technical issue caused a duplicate debit for the same plan, share both UTR transaction IDs via email to ${supportEmail} or through the Contact Us page. Verified duplicate payments are reviewed and refunded within 7 working days.`,
        keywords: 'refund cancellation duplicate payment timeline days support',
      },
      {
        id: 'payment-data-safety',
        category: 'payment',
        categoryLabelHi: 'पेमेंट व PRO प्लान',
        categoryLabelEn: 'Payments & PRO Access',
        questionHi: 'क्या अपग्रेड करने पर मेरे पुराने स्कोर कार्ड, स्ट्रीक और बुकमार्क सुरक्षित रहते हैं?',
        questionEn: 'Will my existing score cards, study streak, and bookmarks remain intact after upgrading?',
        answerHi:
          'हाँ। आपका फ्री व PRO डेटा एक ही सत्यापित कैंडिडेट खाते से जुड़ा रहता है। अपग्रेड के बाद आपके सभी पुराने स्कोर कार्ड, प्रमाण पत्र, बुकमार्क और दैनिक अध्ययन स्ट्रीक सुरक्षित रहते हैं।',
        answerEn:
          'Yes. All your historical score cards, certificate IDs, bookmarked questions, and daily practice streaks stay tied to your candidate profile seamlessly before and after upgrading to PRO.',
        keywords: 'existing history score card streak bookmarks upgrade safe account',
      },
      {
        id: 'prep-tgt-pgt-strategy',
        category: 'preparation',
        categoryLabelHi: 'तैयारी और टिप्स',
        categoryLabelEn: 'Preparation Tips',
        questionHi: 'TGT/PGT और TET परीक्षाओं की तैयारी के लिए दैनिक समय-सारणी कैसे बनाएं?',
        questionEn: 'How should I structure my daily study schedule for TGT/PGT and TET exams?',
        answerHi:
          'सफलता के लिए 70-20-10 नियम अपनाएं: 70% समय अपने मुख्य विषय के 2013–2026 पिछले वर्षों के प्रश्नों (PYQs) को हल करने में दें, 20% समय गलत हुए प्रश्नों की ‘Explanation Dekhein’ व्याख्या व बुकमार्क रिवीजन में लगाएं, और 10% समय समयबद्ध फुल मॉक टेस्ट देकर गति जांचने में दें।',
        answerEn:
          'Follow the 70-20-10 routine: spend 70% of your study block solving topic-wise 2013–2026 Previous Year Questions in your core subject, 20% reviewing bilingual explanations and saved bookmarks for wrong answers, and 10% taking full timed mock simulations to benchmark speed.',
        keywords: 'daily schedule time table strategy study plan pyq explanation revision',
      },
      {
        id: 'prep-weak-subjects',
        category: 'preparation',
        categoryLabelHi: 'तैयारी और टिप्स',
        categoryLabelEn: 'Preparation Tips',
        questionHi: 'कमजोर विषयों को पहचानकर स्कोर सुधारने में कौन-से फीचर मदद करते हैं?',
        questionEn: 'Which platform tools help me identify weak subjects and boost my accuracy?',
        answerHi:
          'हर टेस्ट के बाद Profile अनुभाग में आपका Subject Performance Heatmap और Automated Insight कार्ड स्वतः बताता है कि कौन-सा विषय मजबूत है और किसमें सुधार आवश्यक है। कठिन अवधारणाओं के लिए AI Study Studio (वॉइस व डाउट सॉल्वर) और 30-प्रश्नों वाले मिनी स्प्रिंट का उपयोग करें।',
        answerEn:
          'After every test, check your Profile Subject Performance Heatmap and Automated Insight panel to pinpoint your weakest subject. Pair focused 30-question subject sprints with Question Bookmarks and the AI Study Studio doubt solver to turn weak areas into scoring strengths.',
        keywords: 'weak subject heatmap accuracy ai studio doubt solver bookmark improve score',
      },
      {
        id: 'prep-exam-hall-pacing',
        category: 'preparation',
        categoryLabelHi: 'तैयारी और टिप्स',
        categoryLabelEn: 'Preparation Tips',
        questionHi: '2 घंटे (125 प्रश्न) या 2.5 घंटे (150 प्रश्न) की परीक्षा में समय प्रबंधन कैसे करें?',
        questionEn: 'What is the best time-pacing strategy during a 125-question or 150-question timed test?',
        answerHi:
          'चूंकि UPTET, CTET, Super TET और UP TGT/PGT में निगेटिव मार्किंग नहीं होती, इसलिए टू-पास (Two-Pass) रणनीति अपनाएं: पहले 70 मिनट में सभी सीधे और सरल प्रश्न हल करें; शेष समय में गणना वाले या कठिन प्रश्नों को पूरा करें और अंत में 100% प्रश्न अवश्य सबमिट करें।',
        answerEn:
          'Since UPTET, CTET, Super TET, and UP TGT/PGT have no negative marking, use a Two-Pass strategy: clear all direct conceptual questions in the first 70–85 minutes (~40s per question), reserve the remaining window for calculation/literature analysis questions, and ensure 100% of items are attempted before final submission.',
        keywords: 'time management pacing negative marking two pass 125 150 mock timer',
      },
      {
        id: 'prep-offline-mobile',
        category: 'preparation',
        categoryLabelHi: 'तैयारी और टिप्स',
        categoryLabelEn: 'Preparation Tips',
        questionHi: 'क्या ग्रामीण क्षेत्रों में कम नेटवर्क या ऑफ़लाइन मोड में भी अभ्यास किया जा सकता है?',
        questionEn: 'Can I practice questions on mobile or in low-connectivity rural areas?',
        answerHi:
          'हाँ। TET MASTER एक इंस्टॉल करने योग्य PWA और Android APK सपोर्ट करता है। एक बार प्रश्न बैंक सिंक होने के बाद आप कमजोर इंटरनेट नेटवर्क में भी प्रश्नों का अभ्यास जारी रख सकते हैं और नेटवर्क आते ही स्कोर कार्ड क्लाउड में सिंक हो जाते हैं।',
        answerEn:
          'Yes. TET MASTER runs as an installable PWA and Android APK with cached offline question bank support. Once loaded, you can practice smoothly even in low-network areas, and your score cards automatically sync back to the cloud when connectivity resumes.',
        keywords: 'offline mobile village rural low internet pwa apk install',
      },
    ],
    [startingPrice, supportEmail, upiId]
  );

  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faqItems.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = `${item.questionHi} ${item.questionEn} ${item.answerHi} ${item.answerEn} ${item.keywords}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [faqItems, selectedCategory, searchQuery]);

  const faqSchemaJson = useMemo(
    () =>
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqItems.map((item) => ({
          '@type': 'Question',
          name: item.questionEn,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answerEn,
          },
        })),
      }),
    [faqItems]
  );

  const categoryTabs: Array<{
    id: FaqCategory;
    labelHi: string;
    labelEn: string;
  }> = [
    { id: 'all', labelHi: 'सभी विषय', labelEn: 'All Questions' },
    { id: 'tgt_pgt', labelHi: 'TGT / PGT पैटर्न', labelEn: 'TGT & PGT Exam' },
    { id: 'payment', labelHi: 'पेमेंट व PRO सहायता', labelEn: 'Payments & UTR' },
    { id: 'preparation', labelHi: 'तैयारी टिप्स', labelEn: 'Preparation Tips' },
  ];

  const handleSelectCategory = (cat: FaqCategory) => {
    setSelectedCategory(cat);
    const firstMatch = faqItems.find((item) => cat === 'all' || item.category === cat);
    if (firstMatch) {
      setOpenId(firstMatch.id);
    }
  };

  return (
    <section
      aria-labelledby="faq-section-heading"
      className="bg-tm-surface p-6 sm:p-8 rounded-3xl border border-tm-border shadow-md shadow-black/5 dark:shadow-black/20 space-y-6"
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faqSchemaJson }} />

      {/* Header & Search */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-tm-accent">
            <HelpCircle className="w-4 h-4 shrink-0" />
            <span>{language === 'hi' ? 'सहायता व अक्सर पूछे जाने वाले प्रश्न' : 'Candidate Support & FAQ'}</span>
          </div>
          <h2
            id="faq-section-heading"
            className="text-xl sm:text-2xl font-extrabold text-tm-text tracking-tight text-balance"
          >
            {language === 'hi'
              ? 'TGT/PGT परीक्षा पैटर्न, पेमेंट व तैयारी FAQ'
              : 'Frequently Asked Questions'}
          </h2>
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="w-4 h-4 text-tm-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label={language === 'hi' ? 'FAQ खोजें' : 'Search FAQs'}
            placeholder={language === 'hi' ? 'प्रश्न खोजें (जैसे TGT, UTR, रिफंड)...' : 'Search TGT, PGT, UTR, tips...'}
            className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl pl-10 pr-9 py-2.5 text-xs sm:text-sm text-tm-text placeholder:text-tm-text-muted transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={language === 'hi' ? 'खोज साफ़ करें' : 'Clear FAQ search'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-tm-text-muted hover:text-tm-text rounded-lg"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Segmented Controls */}
      <div
        role="tablist"
        aria-label={language === 'hi' ? 'FAQ श्रेणियाँ' : 'FAQ categories'}
        className="flex flex-wrap items-center gap-2 border-b border-tm-border pb-4"
      >
        {categoryTabs.map((tab) => {
          const isActive = selectedCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelectCategory(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-tm-accent text-tm-accent-fg shadow-sm'
                  : 'bg-tm-bg text-tm-text-soft border border-tm-border hover:border-tm-accent/60 hover:text-tm-text'
              }`}
            >
              {language === 'hi' ? tab.labelHi : tab.labelEn}
            </button>
          );
        })}
      </div>

      {/* FAQ Accordion List */}
      {filteredFaqs.length === 0 ? (
        <div className="bg-tm-bg border border-tm-border rounded-2xl p-6 text-center space-y-3">
          <p className="text-sm font-bold text-tm-text">
            {language === 'hi'
              ? 'आपकी खोज से मेल खाने वाला कोई प्रश्न नहीं मिला।'
              : 'No matching FAQ found for your search.'}
          </p>
          <p className="text-xs text-tm-text-muted">
            {language === 'hi'
              ? 'कृपया फ़िल्टर रीसेट करें या सीधे हमारी हेल्पलाइन टीम से संपर्क करें।'
              : 'Reset filters or reach out directly to our candidate support team.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
              className="px-4 py-2 rounded-xl bg-tm-accent text-tm-accent-fg text-xs font-bold"
            >
              {language === 'hi' ? 'सभी प्रश्न दिखाएं' : 'Reset Filters'}
            </button>
            <button
              type="button"
              onClick={onNavigateContact}
              className="px-4 py-2 rounded-xl border border-tm-border text-tm-text-soft hover:text-tm-text text-xs font-bold"
            >
              {language === 'hi' ? 'संपर्क करें' : 'Contact Support'}
            </button>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-tm-border border border-tm-border rounded-2xl bg-tm-bg overflow-hidden">
          {filteredFaqs.map((item, idx) => {
            const isOpen = openId === item.id;
            const panelId = `faq-panel-${item.id}`;
            const buttonId = `faq-trigger-${item.id}`;
            const numPrefix = String(idx + 1).padStart(2, '0');

            return (
              <div key={item.id} className="transition-colors">
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenId(isOpen ? '' : item.id)}
                    className="w-full text-left px-4 sm:px-6 py-4 flex items-start justify-between gap-4 hover:bg-tm-surface-alt/60 transition-colors cursor-pointer"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs text-tm-text-muted tabular-nums">
                        <span className="font-mono font-bold text-tm-accent">{numPrefix}</span>
                        <span aria-hidden="true">·</span>
                        <span>{language === 'hi' ? item.categoryLabelHi : item.categoryLabelEn}</span>
                      </div>
                      <span className="block text-sm sm:text-base font-bold text-tm-text leading-snug">
                        {language === 'hi' ? item.questionHi : item.questionEn}
                      </span>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-tm-text-muted shrink-0 mt-1.5 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-tm-accent' : ''
                      }`}
                    />
                  </button>
                </h3>

                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="px-4 sm:px-6 pb-5 pt-0.5 text-xs sm:text-sm text-tm-text-soft leading-relaxed max-w-4xl"
                  >
                    {language === 'hi' ? item.answerHi : item.answerEn}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Action Strip for Direct Resolution */}
      <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <span className="text-tm-text-muted">
          {language === 'hi'
            ? `सहायता ईमेल: ${supportEmail}`
            : `Support: ${supportEmail}`}
        </span>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onNavigateExams}
            className="px-3.5 py-2 rounded-xl bg-tm-bg border border-tm-border hover:border-tm-accent text-tm-text font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-tm-accent" />
            <span>{language === 'hi' ? 'TGT/PGT अभ्यास शुरू करें' : 'Start TGT/PGT Practice'}</span>
          </button>
          {onOpenUpgrade && (
            <button
              type="button"
              onClick={onOpenUpgrade}
              className="px-3.5 py-2 rounded-xl bg-tm-bg border border-tm-border hover:border-tm-accent text-tm-text font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <CreditCard className="w-3.5 h-3.5 text-tm-accent" />
              <span>{language === 'hi' ? 'UPI QR व प्लान देखें' : 'View Plans & UPI QR'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onNavigateContact}
            className="px-3.5 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{language === 'hi' ? 'संपर्क / सहायता टीम' : 'Contact Support'}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
