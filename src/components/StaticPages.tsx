import React from 'react';
import {
  Mail,
  Phone,
  MapPin,
  ShieldCheck,
  FileText,
  Send,
  CheckCircle2,
  BookOpen,
  Clock,
  Scale,
  RefreshCw,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { AaravBrandLogo } from './AaravBrandLogo';
import { CircularAvatar } from './CircularAvatar';
import heroClassroomImg from '../assets/images/hero_indian_classroom_1795312691662.jpg';
import studentStudyDeskImg from '../assets/images/student_study_desk_1795312691683.jpg';
import aiTeacherMentorImg from '../assets/images/ai_teacher_mentor_1795312691757.jpg';
import heroCandidatePortalImg from '../assets/images/hero_candidate_portal_1795628442005.jpg';

export const PrivacyPolicyView: React.FC = () => {
  const { language } = useLanguage();
  const isHi = language === 'hi';

  return (
    <article className="max-w-4xl mx-auto bg-tm-surface p-6 sm:p-8 rounded-3xl border border-tm-border space-y-6 text-tm-text-soft pb-20 shadow-sm">
      <div className="relative h-44 sm:h-52 rounded-2xl overflow-hidden border border-tm-border bg-[#0B1E3B] group">
        <img
          src={heroCandidatePortalImg}
          alt={isHi ? 'TET MASTER डेटा सुरक्षा एवं गोपनीयता नीति' : 'TET MASTER Data Protection & Privacy Policy'}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1E3B]/95 via-[#0B1E3B]/55 to-[#0B1E3B]/20" />
        <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 text-white">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300 mb-1">
            {isHi ? 'डेटा सुरक्षा एवं पारदर्शिता' : 'Data Protection & Candidate Trust'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            {isHi ? 'गोपनीयता नीति (Privacy Policy)' : 'Privacy Policy'}
          </h1>
          <p className="text-xs text-slate-200 font-medium mt-1">
            Aarav IT Solutions · Jaunpur, Uttar Pradesh · {isHi ? 'अद्यतन संस्करण: 2026' : 'Updated Edition: 2026'}
          </p>
        </div>
      </div>

      <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 text-xs sm:text-sm text-tm-text-soft leading-relaxed">
        <strong className="text-tm-text block mb-1">
          {isHi
            ? 'स्वतंत्र शैक्षिक मंच सूचना (गैर-सरकारी संस्था)'
            : 'Independent Platform Notice (Non-Government Entity)'}
        </strong>
        {isHi
          ? 'यह पोर्टल Aarav IT Solutions (जौनपुर, उत्तर प्रदेश) द्वारा निजी तौर पर संचालित है। हमारा CBSE, UPBEB, UPSC, SSC या किसी सरकारी विभाग से कोई आधिकारिक संबंध नहीं है; सरकारी भर्ती सूचनाओं के लिए सदैव आधिकारिक पोर्टल्स के लिंक दिए जाते हैं।'
          : 'Operated privately by Aarav IT Solutions (Jaunpur, Uttar Pradesh). Not affiliated with CBSE, UPBEB, UPSC, SSC, or any government department; recruitment updates always link directly to official portals.'}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="bg-tm-bg border border-tm-border rounded-xl p-3.5 space-y-1">
          <p className="font-extrabold text-tm-text">{isHi ? 'डेटा बिक्री नहीं' : 'Zero Data Selling'}</p>
          <p className="text-tm-text-muted">
            {isHi ? 'व्यक्तिगत विवरण किसी थर्ड पार्टी को नहीं बेचे जाते।' : 'Candidate contact info is never sold or rented.'}
          </p>
        </div>
        <div className="bg-tm-bg border border-tm-border rounded-xl p-3.5 space-y-1">
          <p className="font-extrabold text-tm-text">{isHi ? 'HTTPS + SHA-256 सुरक्षा' : 'HTTPS & Encryption'}</p>
          <p className="text-tm-text-muted">
            {isHi ? 'OTP सत्यापन व एन्क्रिप्टेड क्लाउड सिंक।' : 'OTP verification with encrypted cloud storage.'}
          </p>
        </div>
        <div className="bg-tm-bg border border-tm-border rounded-xl p-3.5 space-y-1">
          <p className="font-extrabold text-tm-text">{isHi ? 'पूर्ण डेटा नियंत्रण' : 'Right to Delete'}</p>
          <p className="text-tm-text-muted">
            {isHi ? 'प्रोफ़ाइल से खाता व रिकॉर्ड कभी भी हटाएं।' : 'Delete your account and score history anytime.'}
          </p>
        </div>
      </div>

      <div className="space-y-5 text-sm leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-base sm:text-lg font-extrabold text-tm-text">
            {isHi ? '1. एकत्रित जानकारी एवं उसका उपयोग' : '1. Data Collection & Usage'}
          </h2>
          <p>
            {isHi
              ? 'पंजीकरण के समय लिया गया आपका नाम, ईमेल, मोबाइल नंबर, जन्मतिथि, श्रेणी, जिला और शैक्षिक योग्यता केवल OTP/2FA लॉगिन सुरक्षा, मॉक टेस्ट स्कोर कार्ड, विषयवार विश्लेषण और वैकल्पिक सरकारी नौकरी अलर्ट भेजने के लिए उपयोग किया जाता है।'
              : 'Candidate profile details (name, email, mobile, DOB, category, district, qualification) and test records are used strictly for OTP/2FA login, score cards, analytics, and optional job alerts. No personal data is sold or shared externally.'}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base sm:text-lg font-extrabold text-tm-text">
            {isHi ? '2. तकनीकी अवसंरचना एवं कुकीज़' : '2. Infrastructure, Cookies & Security'}
          </h2>
          <p>
            {isHi
              ? 'प्रमाणीकरण, क्लाउड सिंक, पुश सूचनाएं और वैकल्पिक AI अध्ययन सहायता HTTPS प्रोटोकॉल पर Firebase और सर्वर-साइड सुरक्षा नियमों के तहत संचालित होती हैं। आपकी भाषा व थीम प्राथमिकता स्थानीय ब्राउज़र स्टोरेज में सुरक्षित रहती है।'
              : 'Authentication, cloud sync, push alerts, and optional AI study assistance run over HTTPS using Firebase and server-side Gemini APIs, protected by OTP verification and SHA-256 credential hashing. Language and theme settings remain saved locally for smooth access.'}
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base sm:text-lg font-extrabold text-tm-text">
            {isHi ? '3. खाता एवं डेटा हटाने का अधिकार' : '3. Account & Data Deletion'}
          </h2>
          <p>
            {isHi ? (
              <>
                आप <strong>Profile &rarr; Account Actions &rarr; Delete Account &amp; Data</strong> से कभी भी अपना खाता हटा सकते हैं, या{' '}
                <a href="mailto:aaravitssolutions@gmail.com?subject=TET%20MASTER%20Account%20Deletion%20Request" className="text-tm-accent font-bold underline">
                  aaravitssolutions@gmail.com
                </a>{' '}
                पर ईमेल भेजकर डेटा हटाने का अनुरोध कर सकते हैं।
              </>
            ) : (
              <>
                Delete your account anytime inside <strong>Profile &rarr; Account Actions &rarr; Delete Account &amp; Data</strong>, or email{' '}
                <a href="mailto:aaravitssolutions@gmail.com?subject=TET%20MASTER%20Account%20Deletion%20Request" className="text-tm-accent font-bold underline">
                  aaravitssolutions@gmail.com
                </a>.
              </>
            )}
          </p>
        </section>

        <section className="space-y-2 pt-2 border-t border-tm-border">
          <h2 className="text-base sm:text-lg font-extrabold text-tm-text">
            {isHi ? '4. शिकायत एवं डेटा सुरक्षा अधिकारी संपर्क' : '4. Grievance Contact'}
          </h2>
          <p>
            {isHi ? 'ईमेल' : 'Email'}:{' '}
            <a href="mailto:aaravitssolutions@gmail.com" className="text-tm-accent font-bold underline">
              aaravitssolutions@gmail.com
            </a>{' '}
            · {isHi ? 'हेल्पलाइन' : 'Helpline'}:{' '}
            <a href="tel:+917607640067" className="font-bold text-tm-text hover:text-tm-accent underline tabular-nums">
              +91 7607640067
            </a>
          </p>
        </section>
      </div>
    </article>
  );
};

export const TermsConditionsView: React.FC = () => {
  const { language } = useLanguage();
  const isHi = language === 'hi';

  return (
    <article className="max-w-4xl mx-auto bg-tm-surface p-6 sm:p-8 rounded-3xl border border-tm-border space-y-6 text-tm-text-soft pb-20 shadow-sm">
      <div className="relative h-44 sm:h-52 rounded-2xl overflow-hidden border border-tm-border bg-[#0B1E3B] group">
        <img
          src={heroCandidatePortalImg}
          alt={isHi ? 'TET MASTER उपयोग के नियम एवं शर्तें' : 'TET MASTER Candidate Terms & Conditions'}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1E3B]/95 via-[#0B1E3B]/55 to-[#0B1E3B]/20" />
        <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 text-white">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300 mb-1">
            {isHi ? 'सेवा की शर्तें व रिफंड नीति' : 'Service Terms & Refund Policy'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            {isHi ? 'नियम एवं शर्तें (Terms & Conditions)' : 'Terms & Conditions'}
          </h1>
          <p className="text-xs text-slate-200 font-medium mt-1">
            {isHi ? 'सभी अभ्यर्थियों एवं PRO सदस्यों के लिए लागू · 2026' : 'Applicable to all TET Aspirants & Subscribers · 2026'}
          </p>
        </div>
      </div>

      <div className="space-y-5 text-sm leading-relaxed">
        <section className="space-y-2">
          <h2 className="text-base sm:text-lg font-extrabold text-tm-text flex items-center gap-2">
            <Scale className="w-4 h-4 text-tm-accent shrink-0" />
            <span>{isHi ? '1. शैक्षिक उद्देश्य एवं गैर-संबद्धता' : '1. Educational Purpose & Non-Affiliation'}</span>
          </h2>
          <p>
            {isHi
              ? 'TET MASTER पर उपलब्ध मॉक टेस्ट, उत्तर कुंजी (Answer Keys) और भर्ती सारांश केवल शैक्षिक अभ्यास (UPTET, CTET, Super TET, TGT/PGT) के लिए हैं। आवेदन शुल्क, अंतिम तिथि व परीक्षा केंद्र संबंधी अंतिम पुष्टि सदैव संबंधित आधिकारिक सरकारी वेबसाइट से करें।'
              : 'Mock tests, answer keys, and recruitment summaries are provided strictly for exam preparation (UPTET, CTET, Super TET, TGT/PGT). Always verify official dates, fees, and notifications directly on official exam portals.'}
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-extrabold text-tm-text flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-tm-accent shrink-0" />
            <span>{isHi ? '2. PRO प्लान, पेमेंट सत्यापन व रिफंड नीति' : '2. Payments & Refund Policy'}</span>
          </h2>
          <p>
            {isHi ? (
              <>
                बुनियादी अभ्यास टेस्ट निःशुल्क हैं। वैकल्पिक PRO प्लान (₹129 से शुरू) सत्यापित UPI/बैंक UTR नंबर या एडमिन सत्यापन के माध्यम से अनलॉक किए जाते हैं। दोहरे भुगतान (Duplicate Debit) की स्थिति में दोनों UTR प्रमाण{' '}
                <a href="mailto:aaravitssolutions@gmail.com" className="text-tm-accent font-bold underline">
                  aaravitssolutions@gmail.com
                </a>{' '}
                पर भेजने पर 7 कार्य दिवसों के भीतर पूर्ण रिफंड समीक्षा की जाती है।
              </>
            ) : (
              <>
                Core tests are free. Optional PRO plans (from ₹129) unlock full archives via verified UPI/Bank UTR reference or admin verification. Duplicate debits are eligible for full refund review within 7 working days via{' '}
                <a href="mailto:aaravitssolutions@gmail.com" className="text-tm-accent font-bold underline">
                  aaravitssolutions@gmail.com
                </a>{' '}
                with UTR proof.
              </>
            )}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
            <div className="bg-tm-bg border border-tm-border rounded-xl p-3.5 space-y-1">
              <p className="font-extrabold text-tm-text">{isHi ? 'दोहरा भुगतान' : 'Duplicate Payment'}</p>
              <p className="text-tm-text-muted">{isHi ? '7 कार्य दिवसों में 100% रिफंड' : '100% refund within 7 working days'}</p>
            </div>
            <div className="bg-tm-bg border border-tm-border rounded-xl p-3.5 space-y-1">
              <p className="font-extrabold text-tm-text">{isHi ? 'PRO सक्रियण सहायता' : 'Manual UTR Help'}</p>
              <p className="text-tm-text-muted">{isHi ? 'टिकट व स्क्रीनशॉट से त्वरित समाधान' : 'Fast verification via Support Ticket'}</p>
            </div>
            <div className="bg-tm-bg border border-tm-border rounded-xl p-3.5 space-y-1">
              <p className="font-extrabold text-tm-text">{isHi ? 'डिजिटल एक्सेस नीति' : 'Digital Access'}</p>
              <p className="text-tm-text-muted">{isHi ? 'सक्रिय होने के बाद प्लान स्थानांतरणीय नहीं' : 'Non-transferable once PRO activated'}</p>
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-base sm:text-lg font-extrabold text-tm-text">
            {isHi ? '3. भूमिका नियंत्रण एवं बौद्धिक संपदा' : '3. Role Access & Intellectual Property'}
          </h2>
          <p>
            <strong className="text-tm-text">
              {isHi ? 'Admin = पूर्ण नियंत्रण, अभ्यर्थी = पठन व अभ्यास अधिकार।' : 'Admin = Full Control, Candidate = Read Only.'}
            </strong>{' '}
            {isHi
              ? 'केवल अधिकृत एडमिन ही प्रश्न बैंक, प्लान मूल्य और नोटिस अपडेट कर सकते हैं। द्विभाषी व्याख्याएं, PDF प्रमाण पत्र प्रारूप व UI डिज़ाइन Aarav IT Solutions की संपत्ति हैं।'
              : 'Only authorized admins may edit question banks, pricing, and notices. Bilingual explanations, score card formats, and UI workflows belong to Aarav IT Solutions.'}
          </p>
        </section>
      </div>
    </article>
  );
};

export const ContactUsView: React.FC<{ onOpenTickets?: () => void }> = ({ onOpenTickets }) => {
  const { language } = useLanguage();
  const isHi = language === 'hi';
  const [fullName, setFullName] = React.useState('');
  const [contactInfo, setContactInfo] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submittedTicket, setSubmittedTicket] = React.useState<{
    id: string;
    emailed: boolean;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          contactInfo: contactInfo.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setSubmitError(
          isHi
            ? data?.messageHi || 'कृपया सभी विवरण सही-सही भरें और पुनः प्रयास करें।'
            : data?.messageEn || 'Please check your details and try again.'
        );
        return;
      }
      setSubmittedTicket({
        id: String(data.id || 'INQ-SAVED'),
        emailed: Boolean(data.emailed),
      });
      setFullName('');
      setContactInfo('');
      setMessage('');
    } catch {
      setSubmitError(
        isHi
          ? 'नेटवर्क त्रुटि: संदेश भेजा नहीं जा सका। कृपया पुनः प्रयास करें।'
          : 'Network error: unable to send inquiry right now. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto bg-tm-surface p-6 sm:p-8 rounded-3xl border border-tm-border space-y-6 pb-20 shadow-sm">
      <div className="relative h-44 sm:h-52 rounded-2xl overflow-hidden border border-tm-border bg-[#0B1E3B] group">
        <img
          src={studentStudyDeskImg}
          alt={isHi ? 'छात्र सहायता एवं मार्गदर्शन केंद्र' : 'TET Master Student Support Desk'}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1E3B]/95 via-[#0B1E3B]/50 to-[#0B1E3B]/20" />
        <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 flex items-center gap-3.5">
          <CircularAvatar
            src={aiTeacherMentorImg}
            alt="Support Mentor"
            fallbackText="AM"
            size="md"
            ringTone="amber"
            className="!p-0.5 shrink-0"
          />
          <div className="min-w-0 text-white">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight truncate">
              {isHi ? 'संपर्क एवं अभ्यर्थी सहायता (Contact Us)' : 'Contact & Candidate Support'}
            </h1>
            <p className="text-xs text-amber-300 font-semibold truncate">
              Aarav IT Solutions · Jaunpur, Uttar Pradesh
            </p>
          </div>
        </div>
      </div>

      <address className="not-italic grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-tm-bg p-4 rounded-2xl border border-tm-border space-y-1">
          <Mail className="w-5 h-5 text-tm-accent" />
          <span className="text-xs text-tm-text-muted block font-semibold">
            {isHi ? 'आधिकारिक सहायता ईमेल' : 'Support Email'}
          </span>
          <a href="mailto:aaravitssolutions@gmail.com" className="text-sm sm:text-base font-bold text-tm-text hover:text-tm-accent underline-offset-2 hover:underline inline-block break-all">
            aaravitssolutions@gmail.com
          </a>
        </div>

        <div className="bg-tm-bg p-4 rounded-2xl border border-tm-border space-y-1">
          <Phone className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          <span className="text-xs text-tm-text-muted block font-semibold">
            {isHi ? 'हेल्पलाइन एवं कार्यालय' : 'Helpline & Office'}
          </span>
          <a href="tel:+917607640067" className="text-sm sm:text-base font-bold text-tm-text hover:text-tm-accent underline-offset-2 hover:underline block tabular-nums">
            +91 7607640067
          </a>
          <p className="text-xs text-tm-text-muted flex items-center gap-1 pt-0.5">
            <MapPin className="w-3.5 h-3.5 text-tm-accent shrink-0" />
            <span>Jaunpur, Uttar Pradesh, India</span>
          </p>
        </div>

        <div className="bg-tm-bg p-4 rounded-2xl border border-tm-border space-y-1">
          <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          <span className="text-xs text-tm-text-muted block font-semibold">
            {isHi ? 'प्रतिक्रिया समय (SLA)' : 'Response SLA'}
          </span>
          <p className="text-sm sm:text-base font-bold text-tm-text tabular-nums">
            {isHi ? '24–48 कार्य घंटे' : '24–48 Business Hours'}
          </p>
          <p className="text-xs text-tm-text-muted">
            {isHi ? 'सोमवार – शनिवार · 10 AM – 6 PM IST' : 'Mon – Sat · 10 AM – 6 PM IST'}
          </p>
        </div>
      </address>

      {submittedTicket ? (
        <div className="bg-emerald-500/12 border border-emerald-500/50 p-6 rounded-2xl text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emerald-700 dark:text-emerald-400 mx-auto" />
          <h2 className="text-lg font-bold text-tm-text">
            {isHi ? 'संदेश सफलतापूर्वक प्राप्त हुआ' : 'Inquiry Received'}
          </h2>
          <p className="text-xs font-mono font-bold text-amber-800 dark:text-amber-300">
            {isHi ? 'टिकट संदर्भ संख्या' : 'Reference Ticket'}: {submittedTicket.id}
          </p>
          <p className="text-xs text-tm-text-soft max-w-md mx-auto">
            {isHi
              ? 'आपका संदेश सुरक्षित रूप से दर्ज कर लिया गया है। हमारी शैक्षिक सहायता टीम aaravitssolutions@gmail.com या आपके मोबाइल के माध्यम से शीघ्र संपर्क करेगी।'
              : 'Your message has been logged safely. Our educational counseling team will respond to your contact details shortly.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setSubmittedTicket(null)}
              className="px-4 py-2 bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text rounded-xl"
            >
              {isHi ? 'एक और संदेश भेजें' : 'Send another message'}
            </button>
            {onOpenTickets && (
              <button
                type="button"
                onClick={onOpenTickets}
                className="px-4 py-2 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-black rounded-xl"
              >
                {isHi ? 'सपोर्ट टिकट पोर्टल खोलें' : 'Open Support Ticket Portal'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {submitError && (
            <div
              role="alert"
              className="bg-red-500/12 border border-red-500/50 text-red-800 dark:text-red-200 px-4 py-3 rounded-xl text-xs font-semibold"
            >
              {submitError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="contact-full-name" className="text-xs font-bold text-tm-text-soft block mb-1">
                {isHi ? 'आपका पूरा नाम' : 'Your Full Name'}
              </label>
              <input
                id="contact-full-name"
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={isHi ? 'अभ्यर्थी का नाम' : 'Candidate Name'}
                className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent focus:outline-none text-tm-text p-3 rounded-xl text-sm"
              />
            </div>

            <div>
              <label htmlFor="contact-email-mobile" className="text-xs font-bold text-tm-text-soft block mb-1">
                {isHi ? 'ईमेल आईडी या मोबाइल नंबर' : 'Email or Mobile'}
              </label>
              <input
                id="contact-email-mobile"
                type="text"
                required
                minLength={5}
                maxLength={120}
                value={contactInfo}
                onChange={(e) => setContactInfo(e.target.value)}
                placeholder="you@example.com / +919876543210"
                className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent focus:outline-none text-tm-text p-3 rounded-xl text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="contact-message" className="text-xs font-bold text-tm-text-soft block mb-1">
              {isHi ? 'संदेश / प्रश्न' : 'Message / Question'}
            </label>
            <textarea
              id="contact-message"
              rows={4}
              required
              minLength={5}
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                isHi
                  ? 'UPTET / CTET तैयारी या पेमेंट सत्यापन में हम आपकी क्या सहायता कर सकते हैं?'
                  : 'How can we help with your UPTET/CTET preparation or payment verification?'
              }
              className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent focus:outline-none text-tm-text p-3 rounded-xl text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[50px] bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-60 text-tm-accent-fg font-black text-sm rounded-xl shadow-md flex items-center justify-center gap-2 transition-all"
          >
            <Send className="w-4 h-4" />
            <span>
              {isSubmitting
                ? isHi
                  ? 'भेजा जा रहा है...'
                  : 'Sending...'
                : isHi
                  ? 'संदेश भेजें'
                  : 'Send Message'}
            </span>
          </button>

          {onOpenTickets && (
            <div className="pt-3 border-t border-tm-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-tm-text-muted">
              <span>
                {isHi
                  ? 'पंजीकृत अभ्यर्थी / अधिकृत स्टाफ? पेमेंट स्क्रीनशॉट व प्राथमिकता सहायता के लिए टिकट पोर्टल खोलें।'
                  : 'Registered candidate or authorized support staff? Open the structured ticket portal with image uploads.'}
              </span>
              <button
                type="button"
                onClick={onOpenTickets}
                className="px-3.5 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-accent font-black whitespace-nowrap shrink-0"
              >
                {isHi ? 'सपोर्ट टिकट पोर्टल →' : 'Support Ticketing Portal →'}
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
};

export const AboutUsView: React.FC = () => {
  const { language } = useLanguage();
  const isHi = language === 'hi';

  return (
    <article className="max-w-4xl mx-auto bg-tm-surface p-6 sm:p-8 rounded-3xl border border-tm-border space-y-6 text-tm-text-soft pb-20 shadow-sm">
      <div className="relative h-48 sm:h-56 rounded-2xl overflow-hidden border border-tm-border bg-[#0B1E3B] group">
        <img
          src={heroClassroomImg}
          alt="Aarav IT Solutions TET Master Classroom"
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1E3B]/95 via-[#0B1E3B]/50 to-[#0B1E3B]/20" />
        <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 flex items-center gap-3.5">
          <span className="p-0.5 shrink-0">
            <AaravBrandLogo variant="icon" className="w-11 h-11 shadow-lg" />
          </span>
          <div className="min-w-0 text-white">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight truncate">
              {isHi ? 'हमारे बारे में (About TET MASTER)' : 'About TET MASTER'}
            </h1>
            <p className="text-xs text-amber-300 font-semibold truncate">
              Aarav IT Solutions · Jaunpur, Uttar Pradesh
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-5 text-sm leading-relaxed">
        <p className="text-tm-text font-medium text-base">
          {isHi
            ? 'TET MASTER भारत के भावी शिक्षकों के लिए निर्मित एक द्विभाषी (हिंदी + English) ऑनलाइन परीक्षा तैयारी एवं मॉक टेस्ट मंच है।'
            : 'TET MASTER is a bilingual (Hindi + English) online exam preparation platform built to help teaching aspirants practice past papers and timed simulations.'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-tm-bg p-4 rounded-2xl border border-tm-border space-y-1.5">
            <ShieldCheck className="w-5 h-5 text-tm-accent" />
            <h2 className="text-sm font-bold text-tm-text tabular-nums">6,650+ Solved MCQs</h2>
            <p className="text-xs text-tm-text-muted">
              {isHi
                ? 'UPTET, CTET, Super TET एवं UP TGT/PGT (2013–2026) संपूर्ण संग्रह।'
                : 'UPTET, CTET, Super TET & UP TGT/PGT (2013–2026).'}
            </p>
          </div>
          <div className="bg-tm-bg p-4 rounded-2xl border border-tm-border space-y-1.5">
            <FileText className="w-5 h-5 text-tm-accent" />
            <h2 className="text-sm font-bold text-tm-text">
              {isHi ? 'द्विभाषी व्याख्या एवं PDF रिपोर्ट' : 'Bilingual Solutions'}
            </h2>
            <p className="text-xs text-tm-text-muted">
              {isHi
                ? 'प्रत्येक प्रश्न की सटीक हिंदी/अंग्रेजी व्याख्या व डाउनलोड करने योग्य स्कोर कार्ड।'
                : 'Hindi & English concept explanations with downloadable PDF score cards.'}
            </p>
          </div>
          <div className="bg-tm-bg p-4 rounded-2xl border border-tm-border space-y-1.5">
            <MapPin className="w-5 h-5 text-tm-accent" />
            <h2 className="text-sm font-bold text-tm-text">
              {isHi ? 'जौनपुर (उत्तर प्रदेश) से संचालित' : 'Built in Jaunpur, UP'}
            </h2>
            <p className="text-xs text-tm-text-muted">
              {isHi
                ? 'ग्रामीण व शहरी क्षेत्रों के कम नेटवर्क (3G/4G) पर भी तेज़ मोबाइल अनुभव।'
                : 'Lightweight mobile-first portal built for reliable 3G/4G access across India.'}
            </p>
          </div>
        </div>

        {/* Editorial & Fact-Checking Policy for E-E-A-T */}
        <section className="bg-tm-bg border border-tm-border rounded-2xl p-5 space-y-2">
          <h2 className="text-base font-extrabold text-tm-text flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-tm-accent shrink-0" />
            <span>
              {isHi ? 'संपादकीय गुणवत्ता एवं उत्तर कुंजी सत्यापन मानक' : 'Editorial & Fact-Checking Policy'}
            </span>
          </h2>
          <p className="text-xs sm:text-sm text-tm-text-soft leading-relaxed">
            {isHi
              ? 'हमारे प्रश्न बैंक और व्याख्याएं आधिकारिक NCERT पाठ्यपुस्तकों, UPBEB/CBSE की अंतिम उत्तर कुंजियों और विषय-विशेषज्ञ दिशानिर्देशों के अनुसार तैयार की जाती हैं। किसी भी प्रश्न या उत्तर में त्रुटि मिलने पर अभ्यर्थी सपोर्ट टिकट सिस्टम के माध्यम से सुधार का अनुरोध कर सकते हैं।'
              : 'All question sets and pedagogical explanations are curated against official NCERT textbooks, final UPBEB/CBSE answer keys, and subject-matter guidelines. Aspirants can flag any discrepancy directly via our Support Ticketing portal for prompt academic review.'}
          </p>
        </section>

        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 text-xs text-tm-text-soft leading-relaxed">
          <strong className="text-tm-text block mb-1">
            {isHi ? 'स्वतंत्र शैक्षिक मंच' : 'Independent Educational Platform'}
          </strong>
          {isHi
            ? 'Aarav IT Solutions (जौनपुर, उत्तर प्रदेश) द्वारा निजी रूप से संचालित। CBSE, UPBEB या किसी सरकारी निकाय से संबद्ध नहीं।'
            : 'Operated privately by Aarav IT Solutions (Jaunpur, Uttar Pradesh). Not affiliated with CBSE, UPBEB, or any government body.'}
        </div>
      </div>
    </article>
  );
};
