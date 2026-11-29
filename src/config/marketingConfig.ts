export type SocialPlatformId = 'facebook' | 'instagram' | 'youtube' | 'x' | 'whatsapp' | 'linkedin';

export interface SocialChannelConfig {
  id: SocialPlatformId;
  name: string;
  handle: string;
  url: string;
  roleHi: string;
  roleEn: string;
  audienceHi: string;
  audienceEn: string;
  ctaHi: string;
  ctaEn: string;
}

export const OFFICIAL_SOCIAL_CHANNELS: SocialChannelConfig[] = [
  {
    id: 'youtube',
    name: 'YouTube (Daily AI Videos)',
    handle: '@Aarav_IT_Solutions_officials',
    url: 'https://www.youtube.com/@Aarav_IT_Solutions_officials?sub_confirmation=1',
    roleHi: 'वेबसाइट व परीक्षा से जुड़े दैनिक ऑटो AI-आधारित वीडियो',
    roleEn: 'Daily Auto AI-Based Educational & Website Prep Videos',
    audienceHi: 'UPTET, CTET, Super TET MCQ, PYQ एवं सरकारी जॉब अपडेट्स (प्रतिदिन नए AI वीडियो)',
    audienceEn: 'Daily automated AI videos on UPTET, CTET, Super TET MCQs & portal guides',
    ctaHi: 'चैनल सब्सक्राइब करें',
    ctaEn: 'Watch Daily AI Videos',
  },
  {
    id: 'instagram',
    name: 'Instagram',
    handle: '@tetmasterindia',
    url: 'https://www.instagram.com/tetmasterindia/',
    roleHi: 'दैनिक 1-मिनट शॉर्ट नोट्स व रील्स',
    roleEn: 'Daily 1-Min Exam Reels & Infographics',
    audienceHi: 'NCF 2005, NEP 2020 और महत्वपूर्ण सूत्र',
    audienceEn: 'Quick visual formulas & pedagogy cards',
    ctaHi: 'फ़ॉलो करें',
    ctaEn: 'Follow Page',
  },
  {
    id: 'facebook',
    name: 'Facebook',
    handle: 'TET MASTER Official',
    url: 'https://www.facebook.com/tetmasterindia',
    roleHi: 'अभ्यर्थी चर्चा समूह एवं लाइव टेस्ट अपडेट्स',
    roleEn: 'Aspirant Study Community & Live Quiz Updates',
    audienceHi: 'UPTET, CTET व UP शिक्षक भर्ती समुदाय',
    audienceEn: 'Daily bilingual quiz polls & notifications',
    ctaHi: 'पेज से जुड़ें',
    ctaEn: 'Join Community',
  },
  {
    id: 'x',
    name: 'X (Twitter)',
    handle: '@TetMasterIndia',
    url: 'https://x.com/TetMasterIndia',
    roleHi: 'ताज़ा परीक्षा तिथियां, एडमिट कार्ड व परिणाम',
    roleEn: 'Instant Exam Dates, Admit Card & Result Alerts',
    audienceHi: 'CBSE CTET, UPBEB व सरकारी भर्ती सूचना',
    audienceEn: 'Breaking teaching recruitment announcements',
    ctaHi: 'अपडेट्स पाएं',
    ctaEn: 'Follow Alerts',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    handle: '+91 7607640067',
    url: 'https://api.whatsapp.com/send?text=' + encodeURIComponent('TET MASTER – UPTET, CTET, Super TET & UP TGT/PGT Bilingual Mock Tests: '),
    roleHi: 'सीधे मित्रों व स्टडी ग्रुप में साझा करें',
    roleEn: 'Direct Peer & Study Group Sharing',
    audienceHi: '1-क्लिक द्विभाषी मॉक टेस्ट आमंत्रण',
    audienceEn: '1-click score cards & paper invite links',
    ctaHi: 'शेयर करें',
    ctaEn: 'Share Now',
  },
];

export interface UtmParams {
  source: string;
  medium: string;
  campaign: string;
  content?: string;
}

export function buildUtmShareUrl(
  origin: string,
  path: string,
  params: UtmParams
): string {
  const cleanOrigin = (origin || 'https://ais-pre-3qt67sywo6uanclwpf7hx6-441609729142.asia-northeast1.run.app')
    .trim()
    .replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${cleanOrigin}${cleanPath}`);
  url.searchParams.set('utm_source', params.source);
  url.searchParams.set('utm_medium', params.medium);
  url.searchParams.set('utm_campaign', params.campaign);
  if (params.content) {
    url.searchParams.set('utm_content', params.content);
  }
  return url.toString();
}

export interface SocialSharePayload {
  origin: string;
  path?: string;
  title: string;
  summaryText: string;
  campaign?: string;
  hashtags?: string[];
}

export function buildPlatformShareIntents(payload: SocialSharePayload) {
  const path = payload.path || '/';
  const campaign = payload.campaign || 'organic_share';
  const tags = payload.hashtags?.length ? payload.hashtags : ['UPTET', 'CTET', 'SuperTET', 'TETMaster'];

  const fbUrl = buildUtmShareUrl(payload.origin, path, {
    source: 'facebook',
    medium: 'social_share',
    campaign,
  });
  const xUrl = buildUtmShareUrl(payload.origin, path, {
    source: 'x',
    medium: 'social_share',
    campaign,
  });
  const waUrl = buildUtmShareUrl(payload.origin, path, {
    source: 'whatsapp',
    medium: 'social_share',
    campaign,
  });
  const liUrl = buildUtmShareUrl(payload.origin, path, {
    source: 'linkedin',
    medium: 'social_share',
    campaign,
  });
  const igUrl = buildUtmShareUrl(payload.origin, path, {
    source: 'instagram',
    medium: 'bio_story',
    campaign,
  });
  const ytUrl = buildUtmShareUrl(payload.origin, path, {
    source: 'youtube',
    medium: 'video_desc',
    campaign,
  });

  const hashLine = tags.map((t) => `#${t.replace(/^#/, '')}`).join(' ');

  return {
    facebookShareUrl: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(fbUrl)}&quote=${encodeURIComponent(payload.summaryText)}`,
    xShareUrl: `https://twitter.com/intent/tweet?text=${encodeURIComponent(payload.summaryText)}&url=${encodeURIComponent(xUrl)}&hashtags=${encodeURIComponent(tags.join(','))}`,
    whatsappShareUrl: `https://api.whatsapp.com/send?text=${encodeURIComponent(`${payload.summaryText}\n\n🔗 ${waUrl}`)}`,
    linkedinShareUrl: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(liUrl)}`,
    instagramCaption: `${payload.summaryText}\n\n👉 Practice Free Now (Link in Bio / Story): ${igUrl}\n\n${hashLine} #TeachingJobsIndia #UPTGT #UPPGT`,
    youtubeDescription: `${payload.title}\n${payload.summaryText}\n\n📝 Attempt Free Timed Mock Tests & Download PDF Score Cards:\n${ytUrl}\n\n${hashLine}`,
    trackedUrls: {
      facebook: fbUrl,
      x: xUrl,
      whatsapp: waUrl,
      linkedin: liUrl,
      instagram: igUrl,
      youtube: ytUrl,
    },
  };
}

export interface AdCampaignTemplate {
  id: string;
  platform: 'Facebook / Instagram Ads' | 'YouTube Video & Community' | 'X (Twitter) Campaign' | 'Google Search Ads';
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  landingPath: string;
  headlineHi: string;
  headlineEn: string;
  copyHi: string;
  copyEn: string;
  ctaLabel: string;
}

export const AD_CAMPAIGN_TEMPLATES: AdCampaignTemplate[] = [
  {
    id: 'meta-uptet-2026',
    platform: 'Facebook / Instagram Ads',
    utmSource: 'facebook',
    utmMedium: 'paid_social',
    utmCampaign: 'uptet_ctet_2026_pro',
    landingPath: '/',
    headlineHi: 'UPTET, CTET व Super TET 2026 – 6,650+ द्विभाषी प्रश्न व PDF स्कोर कार्ड',
    headlineEn: 'Crack UPTET, CTET & Super TET 2026 – 6,650+ Bilingual Mock Tests',
    copyHi:
      '2013–2026 के सभी आधिकारिक पैटर्न पेपर हिंदी और English में हल करें। विषयवार कमज़ोरी चार्ट, AI शिक्षक व्याख्या और ₹129 से अनलिमिटेड PRO पास — आज ही निःशुल्क डेमो टेस्ट दें!',
    copyEn:
      'Practice 2013–2026 UPTET, CTET, Super TET & UP TGT/PGT solved papers in Hindi & English with subject analytics, AI teacher voice explanations, and PDF score cards. Start free or unlock PRO from ₹129!',
    ctaLabel: 'Start Free Mock Test',
  },
  {
    id: 'ig-reels-syllabus',
    platform: 'Facebook / Instagram Ads',
    utmSource: 'instagram',
    utmMedium: 'reels_promo',
    utmCampaign: 'syllabus_blueprint_2026',
    landingPath: '/syllabus',
    headlineHi: 'UPTET & CTET 2026 नया सिलेबस और पासिंग मार्क्स गाइड',
    headlineEn: 'Complete UPTET, CTET & TGT/PGT 2026 Syllabus + Weightage',
    copyHi:
      'क्या आप जानते हैं CDP, हिंदी, गणित व EVS से कितने प्रश्न आते हैं? नवीनतम 2026 पाठ्यक्रम, उत्तीर्णांक मानदंड और निःशुल्क विषयवार अभ्यास सेट देखें। लिंक स्टोरी / बायो में!',
    copyEn:
      'Master every high-weightage topic across CDP, Maths, Hindi, English & EVS. Check the complete 2026 exam blueprint and launch instant 30-MCQ topic drills!',
    ctaLabel: 'View 2026 Syllabus',
  },
  {
    id: 'youtube-pyq-series',
    platform: 'YouTube Video & Community',
    utmSource: 'youtube',
    utmMedium: 'video_description',
    utmCampaign: 'pyq_marathon_2026',
    landingPath: '/leaderboard',
    headlineHi: 'लाइव अखिल भारतीय रैंकिंग + 2013–2026 पिछले पेपर हल करें',
    headlineEn: 'All-India TET Leaderboard & 2013–2026 Previous Year Papers',
    copyHi:
      'वीडियो देखने के बाद खुद की तैयारी जांचें! नीचे दिए लिंक पर जाकर 150 प्रश्नों का टाइमर मॉक टेस्ट दें और साप्ताहिक अखिल भारतीय लीडरबोर्ड पर अपनी रैंक देखें।',
    copyEn:
      'Test what you learned in this class! Attempt a full 150-MCQ timed mock paper with Hindi/English explanations and check your live rank on the All-India Leaderboard:',
    ctaLabel: 'Check Live Rank',
  },
  {
    id: 'x-govt-jobs-thread',
    platform: 'X (Twitter) Campaign',
    utmSource: 'x',
    utmMedium: 'social_post',
    utmCampaign: 'teacher_jobs_alerts_2026',
    landingPath: '/',
    headlineHi: 'UP शिक्षक भर्ती, CTET, KVS, NVS व TGT/PGT नवीनतम अपडेट्स व मॉक टेस्ट',
    headlineEn: 'UP Teacher Recruitment, CTET, KVS & TGT/PGT Alerts + Mock Portal',
    copyHi:
      'UPTET, CTET, Super TET और UP TGT/PGT की तैयारी करने वाले अभ्यर्थी अब एक ही मंच पर 6,650+ प्रश्न, AI टीचर स्टूडियो व आधिकारिक सरकारी पोर्टल अपडेट पा सकते हैं। #UPTET #CTET #SuperTET #TeachingJobs',
    copyEn:
      'Preparing for UPTET, CTET, Super TET or UP TGT/PGT? Practice 6,650+ bilingual MCQs (2013–2026), track weak subjects, and verify official recruitment portals on TET MASTER. #UPTET #CTET #SuperTET',
    ctaLabel: 'Practice on TET MASTER',
  },
  {
    id: 'google-search-ads',
    platform: 'Google Search Ads',
    utmSource: 'google',
    utmMedium: 'cpc',
    utmCampaign: 'search_uptet_ctet_mock',
    landingPath: '/',
    headlineHi: 'UPTET CTET Mock Test 2026 | Free Bilingual Practice & PDF',
    headlineEn: 'UPTET, CTET & Super TET Mock Tests (Hindi & English) | TET MASTER',
    copyHi:
      '6,650+ solved PYQs (2013–2026), instant Hindi-English switch, timed 150-MCQ simulator & downloadable certificate. PRO Unlimited starts at ₹129.',
    copyEn:
      'Attempt full-length 150-MCQ UPTET, CTET & Super TET papers & 125-MCQ TGT/PGT drills with difficulty filters, analytics & verified score cards.',
    ctaLabel: 'Attempt Free Test',
  },
];
