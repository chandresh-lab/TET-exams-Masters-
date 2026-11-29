import { DifficultyLevel, ExamType, PaperType, Question } from '../types';
import { CuratedTemplate } from './subjectPools';

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function rotateSimpleOptions(
  optionsHi: [string, string, string, string],
  optionsEn: [string, string, string, string],
  correctIdx: number,
  shift: number
): Pick<Question, 'optionsHi' | 'optionsEn' | 'correctOptionIndex'> {
  const s = ((shift % 4) + 4) % 4;
  if (s === 0) return { optionsHi, optionsEn, correctOptionIndex: correctIdx };
  const indices = [0, 1, 2, 3].map((_, idx) => (idx + s) % 4);
  const newCorrect = indices.indexOf(correctIdx);
  return {
    optionsHi: indices.map((i) => optionsHi[i]) as [string, string, string, string],
    optionsEn: indices.map((i) => optionsEn[i]) as [string, string, string, string],
    correctOptionIndex: newCorrect >= 0 ? newCorrect : 0,
  };
}

export const TGT_PGT_HINDI_POOL: Omit<CuratedTemplate, 'subject'>[] = [
  {
    questionHi: 'आचार्य रामचंद्र शुक्ल ने हिंदी साहित्य के आदिकाल को किस नाम से अभिहित किया है?',
    questionEn: 'What name did Acharya Ramchandra Shukla assign to the Adikal period of Hindi Literature?',
    optionsHi: ['वीरगाथा काल (संवत 1050–1375)', 'सिद्ध-सामंत काल', 'चारण काल', 'बीजवपन काल'],
    optionsEn: ['Veergatha Kal (Samvat 1050–1375)', 'Siddha-Samant Kal', 'Charan Kal', 'Beejvapan Kal'],
    correctOptionIndex: 0,
    explanationHi: 'आचार्य शुक्ल ने संवत 1050–1375 की अवधि को "वीरगाथा काल" कहा; राहुल सांकृत्यायन ने सिद्ध-सामंत और महावीर प्रसाद द्विवेदी ने बीजवपन काल कहा।',
    explanationEn: 'Ramchandra Shukla termed Adikal as Veergatha Kal due to heroic Raso epics; Rahul Sankrityayan called it Siddha-Samant Kal.'
  },
  {
    questionHi: 'गोस्वामी तुलसीदास रचित "रामचरितमानस" किस भाषा में और किस प्रमुख छंद शैली में लिखा गया महाकाव्य है?',
    questionEn: 'In which language and primary metrical pattern was Tulsidas’s "Ramcharitmanas" composed?',
    optionsHi: ['अवधी भाषा — दोहा-चौपाई (कड़वक शैली)', 'ब्रज भाषा — सवैया', 'खड़ी बोली — मुक्त छंद', 'मैथिली — पद शैली'],
    optionsEn: ['Awadhi — Doha-Chaupai (Kadvak style)', 'Braj Bhasha — Savaiya', 'Khadi Boli — Free Verse', 'Maithili — Pada'],
    correctOptionIndex: 0,
    explanationHi: 'तुलसीदास ने 1574 ई. (संवत 1631) में अवधी भाषा में 7 कांडों वाला रामचरितमानस दोहा-चौपाई कड़वक शैली में रचा।',
    explanationEn: 'Ramcharitmanas (1574 CE) was composed in Awadhi using sequential Chaupai quatrains punctuated by Dohas.'
  },
  {
    questionHi: '"अष्टछाप" (Ashtachhap - 1565 ई.) की स्थापना किसके द्वारा की गई थी जिसमें सूरदास प्रमुख कवि थे?',
    questionEn: 'Who founded "Ashtachhap" (1565 CE), the group of eight Krishna-bhakti poets led by Surdas?',
    optionsHi: ['गोस्वामी विट्ठलनाथ', 'वल्लभाचार्य', 'निम्बार्काचार्य', 'स्वामी हरिदास'],
    optionsEn: ['Goswami Vitthalnath', 'Vallabhacharya', 'Nimbarkacharya', 'Swami Haridas'],
    correctOptionIndex: 0,
    explanationHi: 'वल्लभाचार्य के पुत्र विट्ठलनाथ ने 1565 ई. में वल्लभ के 4 शिष्यों (सूरदास, कुंभनदास, परमानंददास, कृष्णदास) तथा अपने 4 शिष्यों को मिलाकर अष्टछाप बनाया।',
    explanationEn: 'Vitthalnath established Ashtachhap in 1565 CE combining 4 disciples of Vallabhacharya with 4 of his own.'
  },
  {
    questionHi: '"कामायनी" महाकाव्य के रचयिता जयशंकर प्रसाद हैं; इसमें कुल कितने सर्ग हैं जिनका आरंभ "चिंता" और अंत "आनंद" से होता है?',
    questionEn: 'How many cantos (Sargas) are in Jaishankar Prasad’s Chhayavadi epic "Kamayani" (beginning with Chinta and ending with Anand)?',
    optionsHi: ['15 सर्ग', '12 सर्ग', '18 सर्ग', '9 सर्ग'],
    optionsEn: ['15 Cantos (Sargas)', '12 Cantos', '18 Cantos', '9 Cantos'],
    correctOptionIndex: 0,
    explanationHi: 'कामायनी (1935) छायावाद का श्रेष्ठ महाकाव्य है जिसमें कुल 15 सर्ग हैं: चिंता से प्रारंभ और आनंद सर्ग पर समाप्ति।',
    explanationEn: 'Kamayani (1935) contains 15 psychological Sargas tracing human consciousness from Chinta (Anxiety) to Anand (Bliss).'
  },
  {
    questionHi: 'रीतिकाल को "रीतिबद्ध", "रीतिसिद्ध" और "रीतिमुक्त" तीन धाराओं में बाँटा गया है; बिहारी किस धारा के प्रतिनिधि कवि हैं?',
    questionEn: 'In the Ritikal classification, Bihari (author of Bihari Satsai) belongs to which poetic stream?',
    optionsHi: ['रीतिसिद्ध धारा (Ritisiddha)', 'रीतिबद्ध धारा', 'रीतिमुक्त धारा', 'प्रयोगवादी धारा'],
    optionsEn: ['Ritisiddha Stream', 'Ritibaddha Stream', 'Ritimukta Stream', 'Experimentalist Stream'],
    correctOptionIndex: 0,
    explanationHi: 'बिहारी ने लक्षण-ग्रंथ नहीं लिखा किंतु वे काव्यशास्त्र व रीति-परंपरा से पूर्णतः सिद्ध थे; घनानंद रीतिमुक्त तथा केशवदास-मतिराम रीतिबद्ध कवि हैं।',
    explanationEn: 'Bihari exemplified Ritisiddha poetry—mastering classical poetics implicitly without writing a formal treatise.'
  },
  {
    questionHi: '"तार सप्तक" (प्रथम सप्तक - 1943 ई.) का संपादन किस कवि ने किया जिसे प्रयोगवाद का प्रवर्तन बिंदु माना जाता है?',
    questionEn: 'Who edited "Tar Saptak" (1943), marking the beginning of Prayogvad (Experimentalism) in Hindi poetry?',
    optionsHi: ['सच्चिदानंद हीरानंद वात्स्यायन "अज्ञेय"', 'गजानन माधव मुक्तिबोध', 'सूर्यकांत त्रिपाठी "निराला"', 'नागार्जुन'],
    optionsEn: ['S.H. Vatsyayan "Agyeya"', 'G.M. Muktibodh', 'S.T. "Nirala"', 'Nagarjun'],
    correctOptionIndex: 0,
    explanationHi: 'अज्ञेय ने 1943 में प्रथम तार सप्तक, 1951 में दूसरा, 1959 में तीसरा और 1979 में चौथा सप्तक संपादित किया।',
    explanationEn: 'Agyeya edited all four Saptak anthologies (1943, 1951, 1959, 1979), pioneering modernist Hindi poetry.'
  },
  {
    questionHi: '"कबीर वाणी के डिक्टेटर थे" — कबीरदास की भाषा और शैली के विषय में यह प्रसिद्ध कथन किस आलोचक का है?',
    questionEn: 'Which critic famously described Kabir Das as the "Dictator of Language" (Vani ke Dictator)?',
    optionsHi: ['आचार्य हजारीप्रसाद द्विवेदी', 'आचार्य रामचंद्र शुक्ल', 'डॉ. नामवर सिंह', 'डॉ. नगेंद्र'],
    optionsEn: ['Acharya Hazari Prasad Dwivedi', 'Acharya Ramchandra Shukla', 'Dr. Namwar Singh', 'Dr. Nagendra'],
    correctOptionIndex: 0,
    explanationHi: 'हजारीप्रसाद द्विवेदी ने "कबीर" नामक अपनी आलोचना कृति में उन्हें वाणी का डिक्टेटर कहा, जबकि शुक्ल ने उनकी भाषा को "सधुक्कड़ी" कहा।',
    explanationEn: 'Hazari Prasad Dwivedi celebrated Kabir’s fearless command over vernacular idiom as "Dictator of Speech".'
  },
  {
    questionHi: 'मुंशी प्रेमचंद का अंतिम पूर्ण उपन्यास कौन सा है जिसे भारतीय कृषक जीवन का महाकाव्य कहा जाता है?',
    questionEn: 'Which is Munshi Premchand’s final completed novel, revered as the epic of Indian peasant life?',
    optionsHi: ['गोदान (1936)', 'गबन', 'सेवासदन', 'कर्मभूमि'],
    optionsEn: ['Godaan (1936)', 'Gaban', 'Sevasadan', 'Karmabhoomi'],
    correctOptionIndex: 0,
    explanationHi: 'गोदान (1936) प्रेमचंद का सर्वश्रेष्ठ व अंतिम पूर्ण उपन्यास है; मंगलसूत्र उनका अपूर्ण उपन्यास रहा।',
    explanationEn: 'Godaan (1936), depicting Hori’s struggle in rural Awadh, was Premchand’s last completed novel.'
  },
  {
    questionHi: 'काव्यशास्त्र में "वाक्यं रसात्मकं काव्यम्" यह सुप्रसिद्ध काव्य लक्षण किस आचार्य द्वारा दिया गया है?',
    questionEn: 'In Indian Poetics (Kavya Shastra), who authored the famous definition "Vakyam Rasatmakam Kavyam"?',
    optionsHi: ['आचार्य विश्वनाथ (साहित्य दर्पण)', 'आचार्य मम्मट', 'आचार्य भरतमुनि', 'आचार्य दंडी'],
    optionsEn: ['Acharya Vishwanath (Sahitya Darpana)', 'Acharya Mammata', 'Bharata Muni', 'Dandin'],
    correctOptionIndex: 0,
    explanationHi: 'आचार्य विश्वनाथ ने "साहित्य दर्पण" में "रसयुक्त वाक्य ही काव्य है" कहा, जबकि भरतमुनि "नाट्यशास्त्र" (रस सूत्र) के प्रणेता हैं।',
    explanationEn: 'Acharya Vishwanath defined poetry as "expression permeated by Rasa" in Sahitya Darpana.'
  },
  {
    questionHi: '"जहाँ उपमेय में उपमान की संभावना या कल्पना की जाए" वहाँ कौन सा अलंकार होता है (वाचक शब्द: मनु, मानो, जनु, जानो)?',
    questionEn: 'Which Hindi figure of speech (Alankar) expresses poetic supposition ("manu, mano, janu, jano") between Upameya and Upamana?',
    optionsHi: ['उत्प्रेक्षा अलंकार', 'रूपक अलंकार', 'यमक अलंकार', 'श्लेष अलंकार'],
    optionsEn: ['Utpreksha Alankar', 'Rupak Alankar', 'Yamak Alankar', 'Shlesh Alankar'],
    correctOptionIndex: 0,
    explanationHi: 'उत्प्रेक्षा में "मनु, मानो, जनु, जानो" शब्दों के साथ उपमेय में उपमान की संभावना की जाती है; रूपक में अभेद आरोप होता है।',
    explanationEn: 'Utpreksha imagines similarity using markers like mano/jano, whereas Rupak asserts complete identity.'
  },
  {
    questionHi: '"चरण कमल बंदौ हरिराई" पंक्ति में कौन सा अलंकार प्रयुक्त हुआ है?',
    questionEn: 'Identify the Alankar used in Surdas’s famous line "Charan Kamal Bandau Harirai":',
    optionsHi: ['रूपक अलंकार (Metaphor)', 'उपमा अलंकार', 'अतिशयोक्ति अलंकार', 'विरोधाभास अलंकार'],
    optionsEn: ['Rupak Alankar (Metaphor)', 'Upama Alankar', 'Atishayokti Alankar', 'Virodhabhas Alankar'],
    correctOptionIndex: 0,
    explanationHi: 'यहाँ चरण (उपमेय) पर कमल (उपमान) का अभेद आरोप किया गया है (बिना "सा/सी" वाचक शब्द के), अतः रूपक अलंकार है।',
    explanationEn: 'Feet (upameya) are directly equated with lotus (upamana) without comparison particles, creating Rupak.'
  },
  {
    questionHi: 'सोरठा छंद के विषय में सही कथन क्या है?',
    questionEn: 'What is the accurate structural definition of the "Sortha" meter (Chhand) in Hindi prosody?',
    optionsHi: ['दोहा का ठीक उल्टा — विषम चरणों (1,3) में 11 और सम चरणों (2,4) में 13 मात्राएँ', 'प्रत्येक चरण में 16 मात्राएँ', '13 और 11 मात्राएँ विषम-सम में', 'प्रत्येक चरण में 24 मात्राएँ'],
    optionsEn: ['Exact inverse of Doha: 11 matras in odd quarters (1,3) and 13 matras in even quarters (2,4)', '16 matras in each quarter', '13 and 11 matras respectively', '24 matras per line'],
    correctOptionIndex: 0,
    explanationHi: 'सोरठा अर्धसम मात्रिक छंद है जिसमें 11-13 की यति होती है (दोहा में 13-11 होता है; चौपाई में प्रत्येक चरण में 16 मात्राएँ)।',
    explanationEn: 'Sortha reverses Doha’s 13-11 scheme into 11 matras (1st & 3rd) and 13 matras (2nd & 4th).'
  },
  {
    questionHi: 'हिंदी की पहली कहानी किसे माना जाता है जिसे किशोरीलाल गोस्वामी ने 1900 ई. में "सरस्वती" में प्रकाशित किया?',
    questionEn: 'Which story published by Kishorilal Goswami in Saraswati (1900) is widely regarded as the first modern Hindi short story?',
    optionsHi: ['इंदुमती', 'उसने कहा था', 'दुलाईवाली', 'पंच परमेश्वर'],
    optionsEn: ['Indumati', 'Usne Kaha Tha', 'Dulaiwali', 'Panch Parmeshwar'],
    correctOptionIndex: 0,
    explanationHi: 'आचार्य शुक्ल ने 1900 ई. की "इंदुमती" को हिंदी की प्रथम मौलिक कहानी माना है, जबकि चंद्रधर शर्मा गुलेरी की "उसने कहा था" (1915) मील का पत्थर है।',
    explanationEn: 'Published in 1900 in Saraswati magazine, Indumati marks the milestone of modern Hindi short fiction.'
  },
  {
    questionHi: 'खड़ी बोली हिंदी का प्रथम महाकाव्य "प्रियप्रवास" (1914) किस कवि की अमर रचना है?',
    questionEn: 'Who authored "Priyapravas" (1914), widely hailed as the first epic poem written in modern Khadi Boli Hindi?',
    optionsHi: ['अयोध्यासिंह उपाध्याय "हरिऔध"', 'मैथिलीशरण गुप्त', 'श्रीधर पाठक', 'सुमित्रानंदन पंत'],
    optionsEn: ['Ayodhya Singh Upadhyay "Hariaudh"', 'Maithilisharan Gupt', 'Shridhar Pathak', 'Sumitranandan Pant'],
    correctOptionIndex: 0,
    explanationHi: 'हरिऔध रचित "प्रियप्रवास" (17 सर्ग, कृष्ण-राधा प्रसंग) खड़ी बोली का पहला महाकाव्य है; मैथिलीशरण गुप्त का "साकेत" और "भारत-भारती" प्रसिद्ध हैं।',
    explanationEn: 'Hariaudh’s 17-canto Priyapravas (1914) established Khadi Boli as a vehicle for full-scale epic poetry.'
  },
  {
    questionHi: 'निम्नलिखित में से किस रचना के लिए महादेवी वर्मा को 1982 में भारतीय ज्ञानपीठ पुरस्कार से सम्मानित किया गया था?',
    questionEn: 'For which poetic collection did Mahadevi Verma receive the Jnanpith Award in 1982?',
    optionsHi: ['यामा (Yama)', 'नीहार', 'रश्मि', 'दीपशिखा'],
    optionsEn: ['Yama', 'Nihar', 'Rashmi', 'Deepshikha'],
    correctOptionIndex: 0,
    explanationHi: 'छायावाद की प्रमुख कवयित्री महादेवी वर्मा ("आधुनिक युग की मीरा") को 1982 में "यामा" पर ज्ञानपीठ पुरस्कार मिला।',
    explanationEn: 'Mahadevi Verma earned the 1982 Jnanpith Award for her anthology Yama.'
  },
  {
    questionHi: 'गोस्वामी तुलसीदास रचित "विनयपत्रिका" तथा सूरदास रचित "सूरसागर" की मुख्य काव्य भाषा क्रमशः क्या है?',
    questionEn: 'What is the poetic dialect of Tulsidas’s "Vinay Patrika" and Surdas’s "Sursagar"?',
    optionsHi: ['ब्रजभाषा (दोनों ग्रंथ ब्रजभाषा में हैं)', 'अवधी', 'खड़ी बोली', 'मैथिली'],
    optionsEn: ['Braj Bhasha (both works)', 'Awadhi', 'Khadi Boli', 'Maithili'],
    correctOptionIndex: 0,
    explanationHi: 'तुलसीदास का रामचरितमानस अवधी में है, किंतु विनयपत्रिका, कवितावली व गीतावली तथा सूरदास का सूरसागर ब्रजभाषा में रचित हैं।',
    explanationEn: 'While Ramcharitmanas is in Awadhi, both Vinay Patrika and Sursagar are composed in Braj Bhasha.'
  },
  {
    questionHi: 'आचार्य भरतमुनि ने अपने प्रसिद्ध ग्रंथ "नाट्यशास्त्र" में मूलतः कितने रसों का उल्लेख किया है?',
    questionEn: 'How many primary Rasas did Acharya Bharata enumerate in his foundational treatise "Natyashastra"?',
    optionsHi: ['8 रस (शांत रस बाद में उद्भट/अभिनवगुप्त द्वारा जुड़ा)', '9 रस', '10 रस', '11 रस'],
    optionsEn: ['8 Rasas (Shanta Rasa was added later)', '9 Rasas', '10 Rasas', '11 Rasas'],
    correctOptionIndex: 0,
    explanationHi: 'भरतमुनि ने नाट्यशास्त्र में 8 रस (शृंगार, हास्य, करुण, रौद्र, वीर, भयानक, वीभत्स, अद्भुत) माने हैं; शांत को 9वाँ रस माना जाता है।',
    explanationEn: 'Bharata’s Natyashastra codified 8 dramatic Rasas; Shanta Rasa later completed the Navarasa canon.'
  },
  {
    questionHi: '"रसखान" का वास्तविक नाम क्या था और वे किस भक्ति शाखा के प्रसिद्ध कवि थे?',
    questionEn: 'What was the real name of the celebrated Krishna-bhakti poet "Raskhan"?',
    optionsHi: ['सैयद इब्राहीम (सगुण कृष्ण-भक्ति शाखा)', 'रज्जब अली', 'कुतुबन', 'जायसी'],
    optionsEn: ['Syed Ibrahim (Saguna Krishna-bhakti)', 'Rajjab Ali', 'Qutuban', 'Malik Muhammad Jayasi'],
    correctOptionIndex: 0,
    explanationHi: 'सैयद इब्राहीम "रसखान" ने "सुजान रसखान" और "प्रेमवाटिका" में ब्रजभाषा के सरस सवैये व कवित्त रचे।',
    explanationEn: 'Syed Ibrahim, known as Raskhan, composed iconic devotional Braj Bhasha savaiyas for Lord Krishna.'
  },
  {
    questionHi: 'जयशंकर प्रसाद का प्रसिद्ध नाटक "स्कंदगुप्त" और रामधारी सिंह "दिनकर" का "कुरुक्षेत्र" क्रमशः किस विधा की रचनाएँ हैं?',
    questionEn: 'Jayashankar Prasad’s "Skandagupta" and Ramdhari Singh Dinkar’s "Kurukshetra" belong respectively to which genres?',
    optionsHi: ['ऐतिहासिक नाटक एवं प्रबंध काव्य (खंडकाव्य)', 'उपन्यास एवं आत्मकथा', 'यात्रा वृत्तांत एवं रिपोर्ताज', 'एकांकी एवं निबंध'],
    optionsEn: ['Historical Drama and Narrative Poem (Prabandh Kavya)', 'Novel and Autobiography', 'Travelogue and Reportage', 'One-act Play and Essay'],
    correctOptionIndex: 0,
    explanationHi: 'स्कंदगुप्त (1928) प्रसाद का ऐतिहासिक नाटक है तथा कुरुक्षेत्र (1946) युद्ध व शांति दर्शन पर आधारित दिनकर का प्रबंध काव्य है।',
    explanationEn: 'Skandagupta (1928) is an iconic historical play; Kurukshetra (1946) is Dinkar’s reflective Prabandh Kavya.'
  },
  {
    questionHi: 'संविधान के किस अनुच्छेद के अंतर्गत संघ की राजभाषा हिंदी और लिपि देवनागरी घोषित की गई है?',
    questionEn: 'Which Article of the Indian Constitution designates Hindi in Devanagari script as the Official Language of the Union?',
    optionsHi: ['अनुच्छेद 343(1)', 'अनुच्छेद 351 (हिंदी के विकास का निर्देश)', 'अनुच्छेद 356', 'अनुच्छेद 360'],
    optionsEn: ['Article 343(1)', 'Article 351 (directive to promote Hindi)', 'Article 356', 'Article 360'],
    correctOptionIndex: 0,
    explanationHi: '14 सितंबर 1949 को संविधान सभा द्वारा अनुच्छेद 343(1) के तहत हिंदी (लिपि देवनागरी) को राजभाषा स्वीकार किया गया।',
    explanationEn: 'Article 343(1) declares Hindi in Devanagari script as the official language of the Union of India.'
  },
  {
    questionHi: 'डॉ. हरिवंशराय बच्चन की आत्मकथा कितने खंडों में प्रकाशित है, जिसका प्रथम खंड "क्या भूलूँ क्या याद करूँ" है?',
    questionEn: 'Into how many volumes is Harivansh Rai Bachchan’s celebrated autobiography divided, starting with "Kya Bhooloon Kya Yaad Karoon"?',
    optionsHi: ['4 खंड (क्या भूलूँ..., नीड़ का निर्माण फिर, बसेरे से दूर, दशद्वार से सोपान तक)', '2 खंड', '3 खंड', '6 खंड'],
    optionsEn: ['4 Volumes', '2 Volumes', '3 Volumes', '6 Volumes'],
    correctOptionIndex: 0,
    explanationHi: 'बच्चन जी की 4-खंडीय आत्मकथा को हिंदी आत्मकथा साहित्य का शिखर माना जाता है, जिस पर प्रथम सरस्वती सम्मान मिला।',
    explanationEn: 'Bachchan’s 4-part autobiography earned the inaugural Saraswati Samman for its literary brilliance.'
  },
  {
    questionHi: 'काव्य गुणों की संख्या तीन (माधुर्य, ओज, प्रसाद) मानी गई है; वीर व रौद्र रस में किस काव्य गुण की प्रधानता होती है?',
    questionEn: 'Among the three classical Kavya Gunas (Madhurya, Ojas, Prasada), which dominates Heroic (Vira) and Raudra poetry?',
    optionsHi: ['ओज गुण (संयुक्त व्यंजन व ट-वर्ग बहुलता)', 'माधुर्य गुण (शृंगार/करुण)', 'प्रसाद गुण (सरलता व स्पष्टता)', 'श्लेष गुण'],
    optionsEn: ['Ojas Guna', 'Madhurya Guna', 'Prasada Guna', 'Shlesha Guna'],
    correctOptionIndex: 0,
    explanationHi: 'जिस रचना को पढ़ने से चित्त में उत्साह, जोश व स्फूर्ति उत्पन्न हो, वहाँ ओज गुण (वीर, रौद्र, भयानक रसों में) होता है।',
    explanationEn: 'Ojas Guna produces vigor and spirited intensity, matching heroic and fierce poetic moods.'
  },
  {
    questionHi: 'फणीश्वरनाथ "रेणु" के किस कालजयी उपन्यास ने हिंदी में "आंचलिक उपन्यास" (Regional Novel) की परंपरा को प्रतिष्ठित किया?',
    questionEn: 'Which masterpiece by Phanishwar Nath "Renu" established the "Anchalik" (Regional) novel tradition in Hindi?',
    optionsHi: ['मैला आँचल (1954)', 'राग दरबारी (श्रीलाल शुक्ल)', 'तमस (भीष्म साहनी)', 'गुनाहों का देवता (धर्मवीर भारती)'],
    optionsEn: ['Maila Anchal (1954)', 'Raag Darbari (Shrilal Shukla)', 'Tamas (Bhisham Sahni)', 'Gunahon Ka Devta'],
    correctOptionIndex: 0,
    explanationHi: 'बिहार के पूर्णिया अंचल (मेरीगंज गांव) की पृष्ठभूमि पर 1954 में रचित "मैला आँचल" हिंदी का प्रथम श्रेष्ठ आंचलिक उपन्यास है।',
    explanationEn: 'Set in rural Purnia (Bihar), Maila Anchal (1954) pioneered authentic regional storytelling in Hindi.'
  },
  {
    questionHi: '‘पृथ्वीराज रासो’ किस काल और किस कवि द्वारा रचित वीरगाथात्मक महाकाव्य है?',
    questionEn: 'Who authored the classic Adikal heroic epic "Prithviraj Raso"?',
    optionsHi: ['चंदबरदाई (आदिकाल)', 'जगनिक (परमाल रासो / आल्ह खंड)', 'नरपति नाल्ह (बीसलदेव रासो)', 'दलपति विजय (खुमाण रासो)'],
    optionsEn: ['Chand Bardai (Adikal)', 'Jagnik (Parmal Raso)', 'Narpati Nalha (Bisaldev Raso)', 'Dalpati Vijay (Khuman Raso)'],
    correctOptionIndex: 0,
    explanationHi: 'आचार्य शुक्ल ने चंदबरदाई को हिंदी का प्रथम महाकवि और पृथ्वीराज रासो (69 समय/सर्ग) को हिंदी का प्रथम महाकाव्य कहा है।',
    explanationEn: 'Chand Bardai composed Prithviraj Raso in 69 cantos (Samayas), chronicling King Prithviraj Chauhan.'
  },
];

export const TGT_PGT_ENGLISH_POOL: Omit<CuratedTemplate, 'subject'>[] = [
  {
    questionHi: 'शेक्सपियर के किस प्रसिद्ध दुखांत नाटक (Tragedy) को टी.एस. एलियट ने "एक कलात्मक असफलता" (Artistic Failure) कहा और जिसमें "Objective Correlative" सिद्धांत प्रतिपादित किया?',
    questionEn: 'Which Shakespearean tragedy did T.S. Eliot famously call an "artistic failure" while formulating his theory of "Objective Correlative"?',
    optionsHi: ['Hamlet', 'Macbeth', 'Othello', 'King Lear'],
    optionsEn: ['Hamlet', 'Macbeth', 'Othello', 'King Lear'],
    correctOptionIndex: 0,
    explanationHi: 'टी.एस. एलियट ने अपने निबंध "Hamlet and His Problems" (1919) में कहा कि हैमलेट की भावना का उपयुक्त बाह्य वस्तु-सहसंबंध नाटक में नहीं मिल पाया।',
    explanationEn: 'In "Hamlet and His Problems" (1919), Eliot argued Hamlet’s emotion lacks an adequate "objective correlative".'
  },
  {
    questionHi: 'विलियम वर्ड्सवर्थ और एस.टी. कॉलरिज द्वारा 1798 में प्रकाशित किस कृति से अंग्रेजी साहित्य में "रोमांटिक युग" (Romantic Revival) की शुरुआत मानी जाती है?',
    questionEn: 'Which joint 1798 publication by William Wordsworth and S.T. Coleridge ushered in the Romantic Age in English Literature?',
    optionsHi: ['Lyrical Ballads', 'The Prelude', 'Biographia Literaria', 'Songs of Innocence'],
    optionsEn: ['Lyrical Ballads', 'The Prelude', 'Biographia Literaria', 'Songs of Innocence'],
    correctOptionIndex: 0,
    explanationHi: '1798 में प्रकाशित "Lyrical Ballads" (1800 में Preface सहित) में वर्ड्सवर्थ ने कविता को "स्पॉन्टेनियस ओवरफ्लो ऑफ पावरफुल फीलिंग्स" कहा।',
    explanationEn: 'Lyrical Ballads (1798) opened with "The Rime of the Ancient Mariner" and closed with "Tintern Abbey".'
  },
  {
    questionHi: 'जॉन कीट्स (John Keats) ने "Negative Capability" (नकारात्मक क्षमता) की अवधारणा का उल्लेख किस पत्र में किया जिसका अर्थ अनिश्चितता व रहस्य में बिना व्याकुल हुए बने रहना है?',
    questionEn: 'What does John Keats’s critical term "Negative Capability" signify?',
    optionsHi: ['Capability of remaining in uncertainties and doubts without irritable reaching after fact & reason', 'Writing strictly tragic poetry', 'Rejecting classical Greek myths', 'Using double negatives in grammar'],
    optionsEn: ['Remaining in uncertainties, mysteries, and doubts without irritable reaching after fact and reason', 'Writing strictly pessimistic verse', 'Avoiding sensory imagery', 'Rejecting Shakespearean blank verse'],
    correctOptionIndex: 0,
    explanationHi: 'दिसंबर 1817 के पत्र में कीट्स ने शेक्सपियर को Negative Capability का सर्वश्रेष्ठ उदाहरण बताया।',
    explanationEn: 'In his 1817 letter to George and Tom Keats, John Keats praised Shakespeare’s supreme Negative Capability.'
  },
  {
    questionHi: 'जॉन मिल्टन (John Milton) के महाकाव्य "Paradise Lost" (1667) किस छंद (Meter) में लिखा गया है और इसमें कुल कितनी पुस्तकें हैं?',
    questionEn: 'Which meter did John Milton employ in "Paradise Lost" (1674 final edition) and how many Books does it contain?',
    optionsHi: ['Blank Verse (Unrhymed Iambic Pentameter) — 12 Books', 'Heroic Couplet — 10 Books', 'Spenserian Stanza — 24 Books', 'Terza Rima — 14 Books'],
    optionsEn: ['Blank Verse (Unrhymed Iambic Pentameter) — 12 Books', 'Heroic Couplet — 10 Books', 'Spenserian Stanza — 24 Books', 'Terza Rima — 14 Books'],
    correctOptionIndex: 0,
    explanationHi: '1667 के प्रथम संस्करण में 10 पुस्तकें थीं जिन्हें 1674 के द्वितीय संस्करण में मिल्टन ने Blank Verse में 12 पुस्तकों में विभाजित किया।',
    explanationEn: 'Milton wrote Paradise Lost in majestic Blank Verse, restructuring it from 10 books (1667) into 12 books (1674).'
  },
  {
    questionHi: 'जॉन गॉल्सवर्दी (John Galsworthy) को साहित्य का नोबेल पुरस्कार किस वर्ष प्राप्त हुआ जिनके नाटक सामाजिक न्याय (जैसे Strife, Justice) पर केंद्रित थे?',
    questionEn: 'In which year did English playwright and novelist John Galsworthy (author of "Justice" and "Strife") receive the Nobel Prize in Literature?',
    optionsHi: ['1932', '1923', '1948', '1950'],
    optionsEn: ['1932', '1923', '1948', '1950'],
    correctOptionIndex: 0,
    explanationHi: 'गॉल्सवर्दी को "The Forsyte Saga" व सामाजिक नाटकों के लिए 1932 में नोबेल पुरस्कार मिला (TGT के प्रमुख निर्धारित लेखक)।',
    explanationEn: 'John Galsworthy won the 1932 Nobel Prize; "Justice" (1910) even prompted prison solitary-confinement reforms in Britain.'
  },
  {
    questionHi: '"A thing of beauty is a joy for ever" किस प्रसिद्ध कविता की प्रारंभिक पंक्ति है?',
    questionEn: 'Which poem by John Keats opens with the immortal line "A thing of beauty is a joy for ever"?',
    optionsHi: ['Endymion (1818)', 'Ode to a Nightingale', 'Ode on a Grecian Urn', 'Hyperion'],
    optionsEn: ['Endymion (1818)', 'Ode to a Nightingale', 'Ode on a Grecian Urn', 'Hyperion'],
    correctOptionIndex: 0,
    explanationHi: 'जॉन कीट्स की लंबी कथात्मक कविता "Endymion" (Book I) की पहली पंक्ति "A thing of beauty is a joy for ever" है।',
    explanationEn: 'Endymion (Book I) famously opens with "A thing of beauty is a joy for ever: Its loveliness increases..."'
  },
  {
    questionHi: 'पी.बी. शैले (P.B. Shelley) ने "O Wind, If Winter comes, can Spring be far behind?" पंक्ति किस कविता के अंत में लिखी है?',
    questionEn: 'Identify the poem by P.B. Shelley that concludes with "O Wind, If Winter comes, can Spring be far behind?"',
    optionsHi: ['Ode to the West Wind', 'To a Skylark', 'Adonais', 'Ozymandias'],
    optionsEn: ['Ode to the West Wind', 'To a Skylark', 'Adonais', 'Ozymandias'],
    correctOptionIndex: 0,
    explanationHi: '"Ode to the West Wind" (Terza Rima, 5 खंड) का समापन आशावादी क्रांतिकारी स्वर में इस पंक्ति से होता है।',
    explanationEn: 'Written in Terza Rima, "Ode to the West Wind" ends on a prophetic note of renewal and hope.'
  },
  {
    questionHi: 'चार्ल्स डिकेंस (Charles Dickens) का कौन सा उपन्यास आत्मकथात्मक शैली (Autobiographical tone) में है जिसे वे स्वयं अपना "Favourite Child" कहते थे?',
    questionEn: 'Which semi-autobiographical novel did Charles Dickens affectionately call his "favourite child"?',
    optionsHi: ['David Copperfield (1850)', 'Great Expectations', 'Oliver Twist', 'A Tale of Two Cities'],
    optionsEn: ['David Copperfield (1850)', 'Great Expectations', 'Oliver Twist', 'A Tale of Two Cities'],
    correctOptionIndex: 0,
    explanationHi: 'डिकेंस ने "David Copperfield" की भूमिका में इसे अपना सबसे प्रिय साहित्यिक शिशु बताया था।',
    explanationEn: 'Dickens wrote in the preface to David Copperfield: "Like many fond parents, I have in my heart a favourite child."'
  },
  {
    questionHi: 'अंग्रेजी छंदशास्त्र में शेक्सपियरियन सॉनेट (Shakespearean Sonnet) की तुक योजना (Rhyme Scheme) क्या होती है?',
    questionEn: 'What is the characteristic Rhyme Scheme of a 14-line Shakespearean Sonnet?',
    optionsHi: ['abab cdcd efef gg (3 Quatrains + 1 Heroic Couplet)', 'abba abba cde cde', 'abab bcbc cdcd ee', 'aabb ccdd eeff gg'],
    optionsEn: ['abab cdcd efef gg (3 quatrains + concluding couplet)', 'abba abba cde cde (Petrarchan)', 'abab bcbc cdcd ee (Spenserian)', 'aabb ccdd eeff gg'],
    correctOptionIndex: 0,
    explanationHi: 'शेक्सपियर ने 154 सॉनेट लिखे जिनमें तीन 4-पंक्तियों वाले Quatrains और अंत में निष्कर्षात्मक युग्म (gg) होता है।',
    explanationEn: 'Shakespearean sonnets use three alternating-rhyme quatrains followed by an epigrammatic rhyming couplet (gg).'
  },
  {
    questionHi: 'अलंकार पहचानें (Figure of Speech): "The camel is the ship of the desert" और "Parting is such sweet sorrow" में क्रमशः कौन से अलंकार हैं?',
    questionEn: 'Identify the Figures of Speech in "The camel is the ship of the desert" and "Parting is such sweet sorrow" respectively:',
    optionsHi: ['Metaphor (रूपक) और Oxymoron (विरोधाभास)', 'Simile और Personification', 'Hyperbole और Alliteration', 'Pun और Metonymy'],
    optionsEn: ['Metaphor and Oxymoron', 'Simile and Personification', 'Hyperbole and Alliteration', 'Pun and Metonymy'],
    correctOptionIndex: 0,
    explanationHi: 'बिना "like/as" के प्रत्यक्ष तुलना Metaphor है, जबकि दो विपरीत शब्दों ("sweet sorrow") को साथ रखना Oxymoron है।',
    explanationEn: 'Implicit comparison is Metaphor; juxtaposing contradictory terms ("sweet sorrow") is Oxymoron.'
  },
  {
    questionHi: 'सही व्याकरण (Subjunctive/Concord Grammar): "Neither the Principal nor the teachers _____ present in the auditorium yesterday."',
    questionEn: 'Choose the grammatically correct verb: "Neither the Principal nor the teachers _____ present at the seminar yesterday."',
    optionsHi: ['were', 'was', 'has been', 'is'],
    optionsEn: ['were', 'was', 'has been', 'is'],
    correctOptionIndex: 0,
    explanationHi: 'Rule of Proximity: "Neither...nor" या "Either...or" से जुड़े कर्ताओं में क्रिया निकटतम कर्ता ("teachers" - बहुवचन, भूतकाल "yesterday") के अनुसार "were" लगेगी।',
    explanationEn: 'With "Neither...nor", the verb agrees with the nearer subject ("teachers" plural) and past marker ("yesterday") -> were.'
  },
  {
    questionHi: 'वॉल्ट व्हिटमैन (Walt Whitman) ने अब्राहम लिंकन की मृत्यु पर कौन सी प्रसिद्ध शोक-कविता (Elegy) लिखी?',
    questionEn: 'Which famous elegy on Abraham Lincoln’s assassination was written by American poet Walt Whitman?',
    optionsHi: ['O Captain! My Captain! (तथा When Lilacs Last in the Dooryard Bloom’d)', 'In Memoriam A.H.H.', 'Lycidas', 'Thyrsis'],
    optionsEn: ['O Captain! My Captain!', 'In Memoriam A.H.H.', 'Lycidas', 'Thyrsis'],
    correctOptionIndex: 0,
    explanationHi: '1865 में अब्राहम लिंकन की हत्या पर व्हिटमैन ने "O Captain! My Captain!" की रचना की ("Leaves of Grass" में संकलित)।',
    explanationEn: 'Walt Whitman honored President Abraham Lincoln in 1865 with the extended ship-of-state elegy "O Captain! My Captain!".'
  },
  {
    questionHi: 'शेक्सपियर के दुखांत नाटकों में प्रयुक्त "Hamartia" (अरस्तू के Poetics से) का क्या तात्पर्य है?',
    questionEn: 'In Aristotelian tragedy and Shakespearean criticism, what does the Greek term "Hamartia" denote?',
    optionsHi: ['नायक की चरित्रगत त्रुटि या निर्णय की भूल (Tragic Flaw / Error of Judgment)', 'सुखद संयोग', 'दर्शकों का हास्य', 'कोरस गीत'],
    optionsEn: ['The protagonist’s fatal flaw or error of judgment leading to downfall', 'Comic relief', 'Unexpected happy ending', 'Opening prologue'],
    correctOptionIndex: 0,
    explanationHi: 'अरस्तू के अनुसार नायक के पतन का कारण उसकी कोई मानवीय त्रुटि या निर्णय-भूल (Hamartia) होती है—जैसे मैकबेथ की अंधी महत्वाकांक्षा।',
    explanationEn: 'Hamartia marks the tragic hero’s fateful mistake or character flaw (e.g., Macbeth’s ambition, Othello’s jealousy).'
  },
  {
    questionHi: 'जॉन मिल्टन ने प्रेस की स्वतंत्रता (Freedom of the Press) के समर्थन में 1644 ई. में कौन सा प्रसिद्ध गद्य पैम्फलेट लिखा था?',
    questionEn: 'Which celebrated 1644 prose tract did John Milton write defending Freedom of the Press against pre-publication censorship?',
    optionsHi: ['Areopagitica', 'Samson Agonistes', 'Comus', 'L’Allegro'],
    optionsEn: ['Areopagitica', 'Samson Agonistes', 'Comus', 'L’Allegro'],
    correctOptionIndex: 0,
    explanationHi: 'संसद को संबोधित "Areopagitica" (1644) बिना पूर्व-सेंसरशिप के अभिव्यक्ति और मुद्रण की स्वतंत्रता का विश्वप्रसिद्ध घोषणापत्र है।',
    explanationEn: 'Areopagitica (1644) remains one of history’s most eloquent defenses of unlicensed printing and free inquiry.'
  },
  {
    questionHi: 'विलियम वर्ड्सवर्थ की कौन सी आत्मकथात्मक कविता (14 पुस्तकें, मरणोपरांत 1850 में प्रकाशित) कवि के मन के विकास को दर्शाती है?',
    questionEn: 'Which 14-book autobiographical blank-verse epic by William Wordsworth charts the "Growth of a Poet’s Mind"?',
    optionsHi: ['The Prelude (1850)', 'The Excursion', 'Tintern Abbey', 'Michael'],
    optionsEn: ['The Prelude (published posthumously in 1850)', 'The Excursion', 'Tintern Abbey', 'Michael'],
    correctOptionIndex: 0,
    explanationHi: '1799 से लिखना शुरू की गई "The Prelude" को वर्ड्सवर्थ की पत्नी मैरी हचिंसन ने 1850 में उनके निधन के बाद प्रकाशित कराया।',
    explanationEn: 'Wordsworth worked on The Prelude throughout his adult life; it was published in 1850 right after his death.'
  },
  {
    questionHi: 'रॉबर्ट फ्रॉस्ट (Robert Frost) की प्रसिद्ध कविता "Stopping by Woods on a Snowy Evening" की अंतिम पंक्तियाँ कौन सी हैं जिन्हें पं. नेहरू भी अपनी मेज पर रखते थे?',
    questionEn: 'Which concluding lines appear in Robert Frost’s poem "Stopping by Woods on a Snowy Evening"?',
    optionsHi: ['"And miles to go before I sleep"', '"Two roads diverged in a yellow wood"', '"Good fences make good neighbours"', '"Earth’s the right place for love"'],
    optionsEn: ['"And miles to go before I sleep"', '"Two roads diverged in a yellow wood"', '"Good fences make good neighbours"', '"Earth’s the right place for love"'],
    correctOptionIndex: 0,
    explanationHi: 'कर्तव्य पथ की निरंतरता दर्शाने वाली "The woods are lovely, dark and deep / But I have promises to keep / And miles to go before I sleep" इस कविता का समापन है।',
    explanationEn: 'Frost concludes the poem by repeating "And miles to go before I sleep" to affirm life’s duties.'
  },
  {
    questionHi: 'T.S. Eliot की आधुनिकतावादी महाकाव्यात्मक कविता "The Waste Land" (1922) किस व्यक्ति को समर्पित है ("il miglior fabbro")?',
    questionEn: 'To whom did T.S. Eliot dedicate his landmark modernist poem "The Waste Land" (1922) as "il miglior fabbro" (the better craftsman)?',
    optionsHi: ['Ezra Pound', 'W.B. Yeats', 'James Joyce', 'Virginia Woolf'],
    optionsEn: ['Ezra Pound', 'W.B. Yeats', 'James Joyce', 'Virginia Woolf'],
    correctOptionIndex: 0,
    explanationHi: 'एज़रा पाउंड ने "The Waste Land" का क्रांतिकारी संपादन किया था, जिसके सम्मान में एलियट ने दांते के शब्दों "il miglior fabbro" से उन्हें समर्पित किया।',
    explanationEn: 'Ezra Pound heavily edited The Waste Land, earning Eliot’s dedication "For Ezra Pound: il miglior fabbro".'
  },
  {
    questionHi: 'अरनेस्ट हेमिंग्वे के किस लघु उपन्यास को 1953 में पुलित्जर पुरस्कार मिला जो क्यूबा के वृद्ध मछुआरे सैंटियागो की अदम्य जिजीविषा की कथा है?',
    questionEn: 'Which 1952 novella by Ernest Hemingway about Cuban fisherman Santiago won the Pulitzer Prize and anchored his 1954 Nobel Prize?',
    optionsHi: ['The Old Man and the Sea', 'A Farewell to Arms', 'For Whom the Bell Tolls', 'The Sun Also Rises'],
    optionsEn: ['The Old Man and the Sea', 'A Farewell to Arms', 'For Whom the Bell Tolls', 'The Sun Also Rises'],
    correctOptionIndex: 0,
    explanationHi: '"Man is not made for defeat" — सैंटियागो व विशाल मार्लिन मछली के संघर्ष की यह कथा हेमिंग्वे की सर्वश्रेष्ठ रचना है।',
    explanationEn: 'The Old Man and the Sea celebrates Santiago’s stoic endurance ("A man can be destroyed but not defeated").'
  },
  {
    questionHi: 'मुल्क राज आनंद, आर.के. नारायण और राजा राव को भारतीय अंग्रेजी उपन्यास की किस श्रेणी में जाना जाता है?',
    questionEn: 'Mulk Raj Anand, R.K. Narayan, and Raja Rao together form the foundational "Big Three" of which literary tradition?',
    optionsHi: ['Indo-Anglian (Indian Writing in English) Fiction Pioneers of the 1930s', 'Victorian Gothic Novelists', 'American Transcendentalists', 'Post-War Theatre of the Absurd'],
    optionsEn: ['Founding Pioneers of Indian English Fiction (1930s)', 'Victorian Gothic Novelists', 'American Transcendentalists', 'Theatre of the Absurd'],
    correctOptionIndex: 0,
    explanationHi: '1930 के दशक में "Untouchable" (आनंद), "Swami and Friends" (नारायण) व "Kanthapura" (राजा राव) ने भारतीय अंग्रेजी उपन्यास की नींव रखी।',
    explanationEn: 'Untouchable (1935), Swami and Friends (1935), and Kanthapura (1938) launched modern Indian English fiction.'
  },
  {
    questionHi: 'Choose the correct Conditional Type-3 structure: "If she _____ harder, she would have topped the PGT exam."',
    questionEn: 'Complete the Third Conditional sentence: "If she _____ earlier, she would have caught the morning train."',
    optionsHi: ['had started', 'started', 'has started', 'would start'],
    optionsEn: ['had started', 'started', 'has started', 'would start'],
    correctOptionIndex: 0,
    explanationHi: 'Type-3 (अवास्तविक भूतकाल) शर्त वाक्य की मानक संरचना: If + Subject + had + V3, Subject + would have + V3।',
    explanationEn: 'Third Conditional unreal past clauses require Past Perfect ("had + V3") in the "if" clause.'
  },
  {
    questionHi: 'Identify the literary term for a speech spoken aloud by a dramatic character alone on stage revealing inner thoughts directly to the audience:',
    questionEn: 'In drama, what is a speech delivered by a solitary character on stage voicing private inner thoughts aloud?',
    optionsHi: ['Soliloquy', 'Monologue (Dramatic)', 'Aside', 'Epilogue'],
    optionsEn: ['Soliloquy', 'Dramatic Monologue', 'Aside', 'Epilogue'],
    correctOptionIndex: 0,
    explanationHi: 'Soliloquy (स्वगत कथन, जैसे "To be, or not to be" in Hamlet) पात्र के एकांत आंतरिक चिंतन को दर्शाता है, जबकि Dramatic Monologue में मौन श्रोता उपस्थित होता है।',
    explanationEn: 'A Soliloquy voices unspoken thoughts alone on stage, whereas an Aside is a brief remark unheard by other characters present.'
  },
  {
    questionHi: 'मैथ्यू आर्नल्ड की कौन सी शोक-कविता (Pastoral Elegy) ऑक्सफोर्ड के मित्र आर्थर ह्यू क्लॉ की स्मृति में लिखी गई थी?',
    questionEn: 'Which pastoral elegy did Matthew Arnold compose in memory of his friend and fellow poet Arthur Hugh Clough?',
    optionsHi: ['Thyrsis (1866)', 'Dover Beach', 'The Scholar-Gipsy', 'Sohrab and Rustum'],
    optionsEn: ['Thyrsis (1866)', 'Dover Beach', 'The Scholar-Gipsy', 'Sohrab and Rustum'],
    correctOptionIndex: 0,
    explanationHi: 'Thyrsis (1866) अंग्रेजी साहित्य की 4 महान पास्टोरल एलेजी (Lycidas, Adonais, Thyrsis, In Memoriam) में से एक है।',
    explanationEn: 'Thyrsis honors Arthur Hugh Clough and stands alongside Lycidas and Adonais among English pastoral elegies.'
  },
];

export const TGT_PGT_SANSKRIT_POOL: Omit<CuratedTemplate, 'subject'>[] = [
  {
    questionHi: 'महर्षि पाणिनि के "अष्टाध्यायी" में कुल कितने अध्याय हैं तथा इसके अंतर्गत कुल कितने पाद हैं?',
    questionEn: 'How many Adhyayas (chapters) and Padas (quarters) comprise Maharishi Panini’s "Ashtadhyayi"?',
    optionsHi: ['8 अध्याय एवं 32 पाद (प्रत्येक अध्याय में 4 पाद)', '10 अध्याय एवं 40 पाद', '6 अध्याय एवं 24 पाद', '12 अध्याय एवं 36 पाद'],
    optionsEn: ['8 Chapters (Adhyayas) and 32 Padas (4 per chapter)', '10 Chapters and 40 Padas', '6 Chapters and 24 Padas', '12 Chapters and 36 Padas'],
    correctOptionIndex: 0,
    explanationHi: 'संस्कृत व्याकरण के आधार स्तंभ "अष्टाध्यायी" में 8 अध्याय, प्रत्येक में 4 पाद (कुल 32 पाद) तथा लगभग 3,995 सूत्र हैं।',
    explanationEn: 'Panini’s Ashtadhyayi organizes ~4,000 sutras across 8 chapters divided into 4 quarter-chapters (32 Padas).'
  },
  {
    questionHi: 'महाकवि कालिदास विरचित "अभिज्ञानशाकुन्तलम्" नाटक में कुल कितने अंक हैं तथा इसका चतुर्थ अंक किसलिए प्रसिद्ध है?',
    questionEn: 'How many Acts (Ankas) are in Kalidasa’s masterpiece "Abhijnanashakuntalam", and why is Act IV celebrated?',
    optionsHi: ['7 अंक — चतुर्थ अंक शकुंतला की विदाई एवं कण्व ऋषि के चार श्लोकों हेतु प्रसिद्ध है', '5 अंक — युद्ध वर्णन हेतु', '10 अंक — राज्याभिषेक हेतु', '3 अंक — संवाद हेतु'],
    optionsEn: ['7 Acts — Act IV is renowned for Shakuntala’s farewell and Sage Kanva’s four core verses', '5 Acts', '10 Acts', '3 Acts'],
    correctOptionIndex: 0,
    explanationHi: '"काव्येषु नाटकं रम्यं तत्र रम्या शकुन्तला, तत्रापि च चतुर्थोऽङ्कः तत्र श्लोकचतुष्टयम्।" अभिज्ञानशाकुन्तलम् में 7 अंक हैं।',
    explanationEn: 'Abhijnanashakuntalam has 7 Acts; Act IV ("Ya syatyadya Shakuntala...") is hailed as the pinnacle of Sanskrit drama.'
  },
  {
    questionHi: 'संस्कृत में "वृहत्त्रयी" (Brihattrayi - तीन महाकाव्य) के अंतर्गत कौन से तीन ग्रंथ सम्मिलित हैं?',
    questionEn: 'Which three Sanskrit Mahakavyas constitute the classical canon "Brihattrayi"?',
    optionsHi: ['किरातार्जुनीयम् (भारवि), शिशुपालवधम् (माघ), नैषधीयचरितम् (श्रीहर्ष)', 'रघुवंशम्, कुमारसंभवम्, मेघदूतम् (लघुत्रयी)', 'रामायण, महाभारत, पुराण', 'कादम्बरी, दशकुमारचरित, वासवदत्ता'],
    optionsEn: ['Kiratarjuniyam (Bharavi), Shishupalavadham (Magha), Naishadhiyacharitam (Sriharsha)', 'Raghuvamsham, Kumarasambhavam, Meghadutam (Laghutrayi)', 'Ramayana, Mahabharata, Puranas', 'Kadambari, Dashakumaracharita, Vasavadatta'],
    correctOptionIndex: 0,
    explanationHi: 'किरातार्जुनीयम् (18 सर्ग), शिशुपालवधम् (20 सर्ग) और नैषधीयचरितम् (22 सर्ग) को बृहत्त्रयी तथा कालिदास के तीन काव्यों को लघुत्रयी कहते हैं।',
    explanationEn: 'Kiratarjuniyam, Shishupalavadham, and Naishadhiyacharitam form Brihattrayi; Kalidasa’s three poems form Laghutrayi.'
  },
  {
    questionHi: '"हितं मनोहारि च दुर्लभं वचः" — यह प्रसिद्ध सूक्ति महाकवि भारवि के किस महाकाव्य से उद्धृत है?',
    questionEn: 'From which Mahakavya by Bharavi is the celebrated maxim "Hitam manohari cha durlabham vachah" taken?',
    optionsHi: ['किरातार्जुनीयम् (प्रथम सर्ग)', 'रघुवंशम्', 'उत्तररामचरितम्', 'स्वप्नवासवदत्तम्'],
    optionsEn: ['Kiratarjuniyam (Canto I)', 'Raghuvamsham', 'Uttararamacharitam', 'Svapnavasavadattam'],
    correctOptionIndex: 0,
    explanationHi: 'किरातार्जुनीयम् के प्रथम सर्ग में वनेचर युधिष्ठिर से कहता है कि हितकारी और मधुर दोनों गुणों से युक्त वचन दुर्लभ होता है।',
    explanationEn: 'Spoken by the Vanachara scout to Yudhishthira in Kiratarjuniyam Canto I ("Beneficial yet pleasing counsel is rare").'
  },
  {
    questionHi: '"एकेन रसेन करुण एव निमित्तभेदात्" — करुण रस को ही एकमात्र मूल रस किस संस्कृत नाटककार ने माना (उत्तररामचरितम्)?',
    questionEn: 'Which playwright declared Karuna Rasa as the single fundamental rasa in "Uttararamacharitam"?',
    optionsHi: ['महाकवि भवभूति', 'महाकवि भास', 'शूद्रक', 'विशाखदत्त'],
    optionsEn: ['Mahakavi Bhavabhuti', 'Bhasa', 'Shudraka', 'Vishakhadatta'],
    correctOptionIndex: 0,
    explanationHi: 'भवभूति ने अपने प्रसिद्ध नाटक "उत्तररामचरितम्" (7 अंक) में करुण रस की प्रधानता स्थापित की।',
    explanationEn: 'Bhavabhuti established Karuna Rasa as the sole primary sentiment taking diverse forms in Uttararamacharitam.'
  },
  {
    questionHi: 'कारक प्रकरण: "सहयुक्तेऽप्रधाने" सूत्र के अनुसार सह, साकम्, सार्धम्, समम् के योग में कौन सी विभक्ति होती है?',
    questionEn: 'According to Panini’s sutra "Sahayukte apradhane", which Vibhakti (case) follows particles meaning "with" (saha, sakam, samam)?',
    optionsHi: ['तृतीया विभक्ति (उदा. पुत्रेण सह आगतः पिता)', 'द्वितीया विभक्ति', 'चतुर्थी विभक्ति', 'पञ्चमी विभक्ति'],
    optionsEn: ['Tritiya Vibhakti (Instrumental, e.g., Putrena saha)', 'Dvitiya Vibhakti', 'Chaturthi Vibhakti', 'Panchami Vibhakti'],
    correctOptionIndex: 0,
    explanationHi: '"सहयुक्तेऽप्रधाने" से अप्रधान कर्ता में तृतीया विभक्ति लगती है — जैसे "रामेण सह सीता वनं गता"।',
    explanationEn: 'The secondary companion takes the Instrumental case (Tritiya Vibhakti) when governed by "saha".'
  },
  {
    questionHi: 'सन्धि-विच्छेद: "उज्ज्वलः" और "वागीशः" में क्रमशः कौन सी सन्धियाँ हैं?',
    questionEn: 'Identify the Sandhi rules governing "Ujjvalah" (उत् + ज्वलः) and "Vagishah" (वाक् + ईशः) respectively:',
    optionsHi: ['ष्टुत्व/श्चुत्व व्यंजन सन्धि और जश्त्व व्यंजन सन्धि', 'यण् और अयादि स्वर सन्धि', 'विसर्ग सत्व और उत्व सन्धि', 'दीर्घ और गुण सन्धि'],
    optionsEn: ['Shchutva (Consonant) Sandhi and Jashtva (Consonant) Sandhi', 'Yan and Ayadi Vowel Sandhi', 'Visarga Sandhi', 'Dirgha and Guna Sandhi'],
    correctOptionIndex: 0,
    explanationHi: 'उत्+ज्वलः -> उज्ज्वलः (स्तोः श्चुना श्चुः); वाक्+ईशः -> वागीशः (झलां जशोऽन्ते से क् का ग्)।',
    explanationEn: 'Ujjvalah applies palatalization (Stoh shchuna shchuh), while Vagishah applies voicing (Jhalam jasho’nte).'
  },
  {
    questionHi: 'माहेश्वर सूत्रों की संख्या 14 है; इनमें "अच्" (अ से च् तक) और "हल्" (ह से ल् तक) प्रत्याहार क्रमशः किसका बोध कराते हैं?',
    questionEn: 'In the 14 Maheshvara Sutras, what do the Pratyaharas "Ach" (अच्) and "Hal" (हल्) denote respectively?',
    optionsHi: ['सभी स्वर (Vowels) और सभी व्यंजन (Consonants)', 'केवल दीर्घ स्वर और अनुस्वार', 'विसर्ग और ऊष्म वर्ण', 'अन्तःस्थ और संयुक्त व्यंजन'],
    optionsEn: ['All Vowels and all Consonants', 'Long vowels only', 'Visarga and Sibilants', 'Semi-vowels'],
    correctOptionIndex: 0,
    explanationHi: 'प्रारंभ के 4 माहेश्वर सूत्र (अइउण्, ऋऌक्, एओङ्, ऐऔच्) अच् = स्वर बनाते हैं तथा शेष 10 सूत्र हल् = व्यंजन बताते हैं।',
    explanationEn: 'First 4 Maheshvara Sutras define Ach (all vowels) and the remaining 10 define Hal (all consonants).'
  },
  {
    questionHi: '‘रघुवंशम्’ महाकाव्य (19 सर्ग) में महाकवि कालिदास ने किस वंश के राजाओं का चरित्र वर्णित किया है?',
    questionEn: 'In the 19-canto Mahakavya "Raghuvamsham", Kalidasa chronicles the kings of which royal dynasty?',
    optionsHi: ['सूर्यवंश (इक्ष्वाकु वंश — दिलीप, रघु, अज, दशरथ, राम आदि)', 'चंद्रवंश (कुरु वंश)', 'मौर्य वंश', 'गुप्त वंश'],
    optionsEn: ['Solar Dynasty / Ikshvaku lineage (Dilipa, Raghu, Dasharatha, Rama)', 'Lunar Dynasty', 'Maurya Dynasty', 'Gupta Dynasty'],
    correctOptionIndex: 0,
    explanationHi: 'रघुवंशम् (19 सर्ग) में दिलीप से लेकर अग्निवर्ण तक सूर्यवंशी (रघुवंशी) 31 राजाओं की कीर्ति का वर्णन है।',
    explanationEn: 'Raghuvamsham celebrates the lineage of the Ikshvaku solar kings from King Dilipa to Agnivarna.'
  },
  {
    questionHi: 'महाकवि बाणभट्ट रचित "कादम्बरी" साहित्य की किस गद्य विधा के अंतर्गत आता है?',
    questionEn: 'What prose sub-genre does Banabhatta’s "Kadambari" represent in Sanskrit Alankara Shastra?',
    optionsHi: ['कथा (काल्पनिक गद्य काव्य, जबकि हर्षचरित आख्यायिका है)', 'नाटक (रुपक)', 'महाकाव्य', 'चम्पू काव्य'],
    optionsEn: ['Katha (imaginative prose romance, unlike Harshacharita which is Akhyayika)', 'Nataka (Drama)', 'Mahakavya', 'Champu Kavya'],
    correctOptionIndex: 0,
    explanationHi: 'संस्कृत गद्य काव्य के दो भेद हैं—कथा (कविकल्पित, जैसे कादम्बरी) और आख्यायिका (ऐतिहासिक वृत्त पर आधारित, जैसे हर्षचरितम्)।',
    explanationEn: 'Kadambari exemplifies an imaginative prose Katha, whereas Harshacharita is a historical Akhyayika.'
  },
  {
    questionHi: '"अर्थगौरव" (Depth of Meaning in few words) किस महाकवि की काव्य शैली की सर्वाधिक प्रसिद्ध विशेषता है?',
    questionEn: '"Arthagaurava" (depth and weight of meaning) is famously celebrated as the hallmark of which Sanskrit poet?',
    optionsHi: ['महाकवि भारवि ("भारवेरर्थगौरवम्")', 'कालिदास ("उपमा कालिदासस्य")', 'दण्डी ("दण्डिनः पदलालित्यम्")', 'माघ ("माघे सन्ति त्रयो गुणाः")'],
    optionsEn: ['Bharavi ("Bharaverarthagauravam")', 'Kalidasa (Upama)', 'Dandin (Padalalitya)', 'Magha (all three qualities)'],
    correctOptionIndex: 0,
    explanationHi: 'प्रसिद्ध उक्ति: "उपमा कालिदासस्य भारवेरर्थगौरवम्। दण्डिनः पदलालित्यं माघे सन्ति त्रयो गुणाः।।"',
    explanationEn: 'Classical criticism pairs Kalidasa with Simile, Bharavi with Arthagaurava, Dandin with Padalalitya, and Magha with all three.'
  },
  {
    questionHi: 'संस्कृत नाट्यशास्त्र में "मृच्छकटिकम्" (मिट्टी की गाड़ी, 10 अंक) प्रकरण ग्रंथ के रचयिता कौन हैं?',
    questionEn: 'Who authored the celebrated 10-act Prakarana drama "Mrichchhakatikam" (The Little Clay Cart)?',
    optionsHi: ['महाराज शूद्रक', 'विशाखदत्त (मुद्राराक्षस)', 'भास (स्वप्नवासवदत्तम्)', 'श्रीहर्ष (रत्नावली)'],
    optionsEn: ['King Shudraka', 'Vishakhadatta (Mudrarakshasa)', 'Bhasa (Svapnavasavadattam)', 'Sriharsha (Ratnavali)'],
    correctOptionIndex: 0,
    explanationHi: 'शूद्रक रचित मृच्छकटिकम् (चारुदत्त व वसंतसेना की कथा) में 10 अंक हैं और यह जनसामान्य के यथार्थ जीवन का जीवंत चित्रण करता है।',
    explanationEn: 'Shudraka’s Mrichchhakatikam portrays Charudatta and Vasantasena in realistic urban Ujjayini across 10 Acts.'
  },
  {
    questionHi: '‘इको यणचि’ किस स्वर सन्धि का विधायक सूत्र है?',
    questionEn: 'Panini’s sutra "Iko Yanachi" (इको यणचि) governs which Vowel Sandhi?',
    optionsHi: ['यण् सन्धि (इ/उ/ऋ/ऌ के स्थान पर य्/व्/र्/ल्)', 'गुण सन्धि (आद्गुणः)', 'वृद्धि सन्धि (वृद्धिरेचि)', 'अयादि सन्धि (एचोऽयवायावः)'],
    optionsEn: ['Yan Sandhi (इको यणचि)', 'Guna Sandhi', 'Vriddhi Sandhi', 'Ayadi Sandhi'],
    correctOptionIndex: 0,
    explanationHi: 'असमान स्वर (अच्) परे होने पर इक् (इ, उ, ऋ, ऌ) के स्थान पर क्रमशः यण् (य्, व्, र्, ल्) हो जाता है—जैसे सु + आगतम् = स्वागतम्।',
    explanationEn: 'Iko Yanachi converts i/u/r/l before dissimilar vowels into semivowels y/v/r/l (e.g., सु + आगतम् = स्वागतम्).'
  },
  {
    questionHi: '‘उपकृष्णम्’ (कृष्णस्य समीपम्) पद में प्रयुक्त "उप" अव्यय किस अर्थ में आता है तथा यहाँ कौन सा समास है?',
    questionEn: 'In the Sanskrit compound "उपकृष्णम्" (कृष्णस्य समीपम्), which Samas is formed?',
    optionsHi: ['अव्ययीभाव समास (सामीप्य अर्थ में)', 'द्विगु समास', 'द्वंद्व समास', 'कर्मधारय समास'],
    optionsEn: ['Avyayibhav Samas (expressing proximity — समीप)', 'Dvigu Samas', 'Dvandva Samas', 'Karmadharaya Samas'],
    correctOptionIndex: 0,
    explanationHi: '"अव्ययं विभक्तिसमीपसमृद्धि..." सूत्र से सामीप्य अर्थ में "उप" के साथ नित्य नपुंसकलिंग एकवचन अव्ययीभाव समास होता है।',
    explanationEn: 'Indeclinables expressing proximity like उप form neuter singular Avyayibhav compounds (उपकृष्णम्).'
  },
  {
    questionHi: '‘साधवे’ पद "साधु" शब्द की किस विभक्ति और वचन का रूप है?',
    questionEn: 'Identify the Vibhakti and Vachana of the form "साधवे" from the stem "साधु" (Good person):',
    optionsHi: ['चतुर्थी विभक्ति एकवचन', 'तृतीया एकवचन (साधुना)', 'सप्तमी एकवचन (साधौ)', 'प्रथमा बहुवचन (साधवः)'],
    optionsEn: ['Chaturthi Vibhakti Singular (चतुर्थी एकवचन)', 'Tritiya Singular', 'Saptami Singular', 'Prathama Plural'],
    correctOptionIndex: 0,
    explanationHi: 'उकारान्त पुल्लिंग "साधु" शब्द के रूप: साधुः (प्रथमा), साधुना (तृतीया), साधवे (चतुर्थी), साधोः (पंचमी/षष्ठी), साधौ (सप्तमी)।',
    explanationEn: 'Masculine u-stem साधु declines to साधवे in the Dative Singular (Chaturthi Ekavachana).'
  },
  {
    questionHi: 'ईश्वरकृष्ण द्वारा रचित "सांख्यकारिका" में सांख्य दर्शन के अनुसार कुल कितने मूल तत्त्व (Principles) माने गए हैं?',
    questionEn: 'How many fundamental Tattvas (Cosmic Principles) are enumerated in Samkhya Philosophy (Samkhyakarika)?',
    optionsHi: ['25 तत्त्व (प्रकृति, पुरुष एवं 23 विकार)', '16 तत्त्व', '7 पदार्थ', '9 तत्त्व'],
    optionsEn: ['25 Tattvas (Purusha, Prakriti, and 23 evolutes)', '16 Tattvas', '7 Padarthas', '9 Tattvas'],
    correctOptionIndex: 0,
    explanationHi: 'सांख्य दर्शन द्वैतवादी है जिसमें चेतन "पुरुष" (25वाँ), जड़ "प्रकृति" तथा बुद्धि, अहंकार, मन, 10 इंद्रियाँ, 5 तन्मात्रा व 5 महाभूत मिलाकर 25 तत्त्व हैं।',
    explanationEn: 'Classical Samkhya posits dualism between Purusha and Prakriti across a taxonomy of 25 Tattvas.'
  },
];

export const TGT_PGT_SCIENCE_POOL: Omit<CuratedTemplate, 'subject'>[] = [
  {
    questionHi: 'न्यूटन के गुरुत्वाकर्षण नियम के अनुसार, यदि दो पिंडों के बीच की दूरी आधी (r/2) कर दी जाए, तो गुरुत्वाकर्षण बल कितना हो जाएगा?',
    questionEn: 'According to Newton’s Law of Universal Gravitation, if the distance between two masses is halved (r/2), what happens to the gravitational force?',
    optionsHi: ['4 गुना बढ़ जाएगा (4F)', '2 गुना बढ़ जाएगा (2F)', 'एक चौथाई रह जाएगा (F/4)', 'अपरिवर्तित रहेगा'],
    optionsEn: ['Increases to 4 times (4F)', 'Doubles (2F)', 'Drops to one-fourth (F/4)', 'Remains unchanged'],
    correctOptionIndex: 0,
    explanationHi: 'F = G m₁m₂ / r²; दूरी r को r/2 करने पर हर r²/4 हो जाता है, अतः बल F′ = 4F हो जाएगा।',
    explanationEn: 'Since F is proportional to 1/r², halving r multiplies the force by (2)² = 4.'
  },
  {
    questionHi: 'एक उत्तल लेंस (Convex Lens) की फोकस दूरी +25 सेमी है। इसकी क्षमता (Power in Dioptres) क्या होगी?',
    questionEn: 'What is the optical power (in Dioptres) of a converging Convex Lens with a focal length of +25 cm?',
    optionsHi: ['+4.0 D', '+2.5 D', '-4.0 D', '+0.25 D'],
    optionsEn: ['+4.0 D', '+2.5 D', '-4.0 D', '+0.25 D'],
    correctOptionIndex: 0,
    explanationHi: 'क्षमता P (डायोप्टर में) = 100 / f(cm) = 100 / (+25) = +4.0 D।',
    explanationEn: 'Optical Power P = 1 / f(meters) = 100 / 25 cm = +4.0 Dioptres.'
  },
  {
    questionHi: 'ऊष्मागतिकी का प्रथम नियम (First Law of Thermodynamics: ΔQ = ΔU + ΔW) मूल रूप से किस संरक्षण सिद्धांत पर आधारित है?',
    questionEn: 'The First Law of Thermodynamics (ΔQ = ΔU + ΔW) is fundamentally a mathematical statement of which conservation law?',
    optionsHi: ['ऊर्जा संरक्षण का नियम (Law of Conservation of Energy)', 'संवेग संरक्षण', 'कोणीय संवेग संरक्षण', 'आवेश संरक्षण'],
    optionsEn: ['Law of Conservation of Energy', 'Conservation of Linear Momentum', 'Conservation of Angular Momentum', 'Conservation of Charge'],
    correctOptionIndex: 0,
    explanationHi: 'किसी निकाय को दी गई ऊष्मा (ΔQ) उसकी आंतरिक ऊर्जा में वृद्धि (ΔU) तथा बाह्य कार्य (ΔW) के योग के बराबर होती है — यही ऊर्जा संरक्षण है।',
    explanationEn: 'Heat supplied equals change in internal energy plus external work done—conserving total energy.'
  },
  {
    questionHi: 'रासायनिक आबंधन: मीथेन (CH₄), अमोनिया (NH₃) और जल (H₂O) के केंद्रीय परमाणु में कौन सा संकरण (Hybridization) पाया जाता है?',
    questionEn: 'What is the state of Hybridization of the central atom in CH₄, NH₃, and H₂O molecules?',
    optionsHi: ['sp³ संकरण (क्रमशः 0, 1 व 2 एकाकी युग्म के साथ)', 'sp² संकरण', 'sp संकरण', 'sp³d संकरण'],
    optionsEn: ['sp³ hybridization (with 0, 1, and 2 lone pairs respectively)', 'sp² hybridization', 'sp hybridization', 'sp³d hybridization'],
    correctOptionIndex: 0,
    explanationHi: 'तीनों में स्टेरिक संख्या 4 (sp³) है, लेकिन लोन पेयर के कारण बंध कोण घटते हैं: CH₄ (109.5°), NH₃ (107°), H₂O (104.5°)।',
    explanationEn: 'All three exhibit sp³ hybridization; increasing lone-pair repulsion compresses bond angles from 109.5° to 104.5°.'
  },
  {
    questionHi: 'बफर विलयन और pH: 25°C पर किसी तनु HCl विलयन की मोलरता 10⁻³ M है। इसका pH मान कितना होगा?',
    questionEn: 'At 25°C, what is the pH of a 10⁻³ M aqueous solution of Hydrochloric acid (HCl)?',
    optionsHi: ['pH = 3', 'pH = 11', 'pH = 4', 'pH = 7'],
    optionsEn: ['pH = 3', 'pH = 11', 'pH = 4', 'pH = 7'],
    correctOptionIndex: 0,
    explanationHi: 'प्रबल अम्ल HCl पूर्ण आयनित होकर [H⁺] = 10⁻³ M देता है; pH = -log₁₀[H⁺] = -log₁₀(10⁻³) = 3।',
    explanationEn: 'Since HCl dissociates completely, [H⁺] = 10⁻³ M, giving pH = -log₁₀(10⁻³) = 3.'
  },
  {
    questionHi: 'प्रकाश-संश्लेषण की "अप्रकाशिक अभिक्रिया" (Calvin Cycle / Dark Reaction) क्लोरोप्लास्ट के किस भाग में संपन्न होती है?',
    questionEn: 'In which compartment of the chloroplast does the Calvin Cycle (C3 / Light-independent reaction) occur?',
    optionsHi: ['स्ट्रोमा (Stroma)', 'थायलेकॉइड झिल्ली / ग्राना', 'माइटोकॉन्ड्रियल मैट्रिक्स', 'गॉल्जीकाय'],
    optionsEn: ['Stroma of the chloroplast', 'Thylakoid lumen / Grana', 'Mitochondrial matrix', 'Golgi cisternae'],
    correctOptionIndex: 0,
    explanationHi: 'प्रकाश अभिक्रिया (ATP/NADPH निर्माण) ग्राना/थायलेकॉइड में और कैल्विन चक्र (CO₂ स्थिरीकरण, RuBisCO एंजाइम) स्ट्रोमा में होता है।',
    explanationEn: 'Light reactions occur on thylakoid membranes (grana), while RuBisCO fixes CO₂ inside the stroma.'
  },
  {
    questionHi: 'डीएनए (DNA) प्रतिकृति के दौरान "ओकाजाकी खंड" (Okazaki Fragments) किस रज्जुक पर बनते हैं और इन्हें जोड़ने वाला एंजाइम कौन है?',
    questionEn: 'During DNA replication, Okazaki fragments are synthesized on which strand, and which enzyme seals them together?',
    optionsHi: ['लैगिंग स्ट्रैंड (Lagging strand) पर, DNA लाइगेज द्वारा जोड़े जाते हैं', 'लीडिंग स्ट्रैंड पर, हेलिकेज द्वारा', 'RNA टेम्पलेट पर, लाइपेज द्वारा', 'केवल राइबोसोम पर'],
    optionsEn: ['Lagging strand, joined by DNA Ligase', 'Leading strand, joined by Helicase', 'RNA strand, joined by Amylase', 'Ribosome, joined by Protease'],
    correctOptionIndex: 0,
    explanationHi: 'DNA पॉलिमरेज केवल 5′→3′ दिशा में संश्लेषण करता है, अतः लैगिंग (असंतत) रज्जुक पर छोटे ओकाजाकी खंड बनते हैं जिन्हें DNA Ligase जोड़ता है।',
    explanationEn: 'Discontinuous 5′→3′ synthesis on the lagging template produces Okazaki fragments later sealed by DNA Ligase.'
  },
  {
    questionHi: 'विद्युत परिपथ में 10 Ω और 15 Ω के दो प्रतिरोधक समानांतर क्रम (Parallel) में जुड़े हैं। इनका तुल्य प्रतिरोध (Equivalent Resistance) क्या होगा?',
    questionEn: 'Two resistors of 10 Ω and 15 Ω are connected in parallel. What is their equivalent resistance?',
    optionsHi: ['6 Ω', '25 Ω', '12.5 Ω', '5 Ω'],
    optionsEn: ['6 Ω', '25 Ω', '12.5 Ω', '5 Ω'],
    correctOptionIndex: 0,
    explanationHi: '1/R = 1/10 + 1/15 = (3+2)/30 = 5/30 = 1/6 => R = 6 Ω।',
    explanationEn: 'Using 1/Req = 1/10 + 1/15 = 5/30 = 1/6, the equivalent resistance is 6 Ω.'
  },
  {
    questionHi: 'मेंडल के द्विसंकर क्रॉस (Dihybrid Cross - F₂ पीढ़ी) में फीनोटाइपिक अनुपात (Phenotypic Ratio) क्या प्राप्त होता है?',
    questionEn: 'What is the classic Mendelian F₂ Phenotypic Ratio obtained in a Dihybrid Cross with independent assortment?',
    optionsHi: ['9 : 3 : 3 : 1', '3 : 1', '1 : 2 : 1', '15 : 1'],
    optionsEn: ['9 : 3 : 3 : 1', '3 : 1', '1 : 2 : 1', '15 : 1'],
    correctOptionIndex: 0,
    explanationHi: 'एकसंकर (Monohybrid) में फीनोटाइप अनुपात 3:1 (जीनोटाइप 1:2:1) तथा द्विसंकर क्रॉस की F₂ पीढ़ी में 9:3:3:1 होता है।',
    explanationEn: 'Independent assortment of two unlinked traits produces the classic 9:3:3:1 F₂ phenotypic ratio.'
  },
  {
    questionHi: 'बेंजीन अणु (C₆H₆) में सिग्मा (σ) और पाई (π) सहसंयोजक आबंधों की संख्या क्रमशः कितनी होती है?',
    questionEn: 'How many sigma (σ) and pi (π) covalent bonds exist in a single Benzene (C₆H₆) molecule?',
    optionsHi: ['12 σ तथा 3 π बंध', '6 σ तथा 3 π बंध', '9 σ तथा 6 π बंध', '15 σ तथा 3 π बंध'],
    optionsEn: ['12 σ bonds and 3 π bonds', '6 σ and 3 π bonds', '9 σ and 6 π bonds', '15 σ and 3 π bonds'],
    correctOptionIndex: 0,
    explanationHi: 'बेंजीन में 6 C–C सिग्मा + 6 C–H सिग्मा = 12 σ बंध, तथा तीन एकांतर द्विबंधों के 3 π बंध होते हैं।',
    explanationEn: 'Six C–C sigma bonds plus six C–H sigma bonds give 12 σ bonds, accompanied by 3 delocalized π bonds.'
  },
  {
    questionHi: 'केप्लर के ग्रहों की गति का द्वितीय नियम (क्षेत्रीय वेग की नियतता) भौतिकी के किस संरक्षण नियम का प्रत्यक्ष परिणाम है?',
    questionEn: 'Kepler’s Second Law of Planetary Motion (Equal Areas in Equal Times) is a direct consequence of which conservation law?',
    optionsHi: ['कोणीय संवेग संरक्षण (Conservation of Angular Momentum)', 'रेखीय संवेग संरक्षण', 'द्रव्यमान संरक्षण', 'आवेश संरक्षण'],
    optionsEn: ['Conservation of Angular Momentum', 'Conservation of Linear Momentum', 'Conservation of Mass', 'Conservation of Charge'],
    correctOptionIndex: 0,
    explanationHi: 'गुरुत्वाकर्षण बल केंद्रीय बल (Central Force) होने के कारण सूर्य के सापेक्ष बल-आघूर्ण शून्य होता है, जिससे कोणीय संवेग L नियत रहता है।',
    explanationEn: 'Because central gravitational torque is zero, orbital angular momentum remains constant, yielding constant areal velocity.'
  },
  {
    questionHi: 'पूर्ण आंतरिक परावर्तन (Total Internal Reflection - TIR) की घटना तब होती है जब प्रकाश की किरण:',
    questionEn: 'Under what two conditions does Total Internal Reflection (TIR) of light occur?',
    optionsHi: ['सघन माध्यम से विरल माध्यम में जाए और आपतन कोण क्रांतिक कोण से अधिक हो', 'विरल से सघन में जाए और आपतन कोण 0° हो', 'दोनों माध्यमों का अपवर्तनांक समान हो', 'प्रकाश केवल निर्वात में चले'],
    optionsEn: ['Ray travels from denser to rarer medium with incidence angle exceeding Critical Angle', 'Rarer to denser medium at normal incidence', 'Equal refractive indices', 'Light propagates in vacuum'],
    correctOptionIndex: 0,
    explanationHi: 'हीरे की चमक, ऑप्टिकल फाइबर संचार व मरीचिका TIR के उदाहरण हैं; इसके लिए n₁ > n₂ और θᵢ > θc अनिवार्य हैं।',
    explanationEn: 'Optical fibers and diamond brilliance rely on TIR: traveling denser -> rarer at angle > critical angle.'
  },
  {
    questionHi: 'पौली के अपवर्जन सिद्धांत (Pauli Exclusion Principle) के अनुसार किसी परमाणु में किन्हीं दो इलेक्ट्रॉनों के लिए:',
    questionEn: 'What does the Pauli Exclusion Principle assert for any two electrons within the same atom?',
    optionsHi: ['चारों क्वांटम संख्याओं (n, l, m, s) का मान एकसमान नहीं हो सकता', 'उनका चक्रण (spin) सदैव समानांतर होना चाहिए', 'वे केवल s-कक्षक में रहते हैं', 'उनकी ऊर्जा हमेशा शून्य होती है'],
    optionsEn: ['No two electrons can share identical values for all four quantum numbers (n, l, m, s)', 'Both must have parallel spins', 'Both occupy only the s-orbital', 'Their masses differ'],
    correctOptionIndex: 0,
    explanationHi: 'एक ही कक्षक (समान n, l, m) में अधिकतम दो इलेक्ट्रॉन विपरीत चक्रण (+1/2 तथा -1/2) के साथ ही रह सकते हैं।',
    explanationEn: 'An atomic orbital (n, l, m) holds at most two electrons, and they must have opposite spin quantum numbers (±½).'
  },
  {
    questionHi: 'कोशिका विभाजन के किस चरण में समजात गुणसूत्रों के मध्य "जीन विनिमय" (Crossing Over) होता है जिससे आनुवंशिक विविधता आती है?',
    questionEn: 'During Meiosis I, at which sub-stage of Prophase I does genetic "Crossing Over" (Chiasmata exchange) occur?',
    optionsHi: ['पैकीटीन (Pachytene — रीकॉम्बिनेज एंजाइम द्वारा)', 'मेटाफेज II', 'टेलोफेज', 'एनाफेज II'],
    optionsEn: ['Pachytene of Prophase I', 'Metaphase II', 'Telophase I', 'Anaphase II'],
    correctOptionIndex: 0,
    explanationHi: 'अर्धसूत्री विभाजन प्रथम के प्रोफेज I की पैकीटीन अवस्था में नॉन-सिस्टर क्रोमैटिड्स के बीच जीन विनिमय (Crossing over) संपन्न होता है।',
    explanationEn: 'Crossing over between non-sister chromatids takes place in Pachytene, catalyzed by recombinase.'
  },
  {
    questionHi: 'यदि किसी गोलीय दर्पण (अवतल या उत्तल) की वक्रता त्रिज्या (Radius of Curvature) 32 सेमी है, तो उसकी फोकस दूरी (f) क्या होगी?',
    questionEn: 'If a spherical mirror has a radius of curvature (R) of 32 cm, what is the magnitude of its focal length (f)?',
    optionsHi: ['16 सेमी (f = R/2)', '64 सेमी', '32 सेमी', '8 सेमी'],
    optionsEn: ['16 cm (since f = R/2)', '64 cm', '32 cm', '8 cm'],
    correctOptionIndex: 0,
    explanationHi: 'उपाक्षीय किरणों के लिए गोलीय दर्पण की फोकस दूरी वक्रता त्रिज्या की आधी होती है: f = 32 / 2 = 16 सेमी।',
    explanationEn: 'For paraxial rays, spherical mirror focal length equals half its radius of curvature: f = 32 / 2 = 16 cm.'
  },
  {
    questionHi: 'ऑक्सीकरण संख्या ज्ञात करें: पोटेशियम परमैंगनेट (KMnO₄) तथा पोटेशियम डाइक्रोमेट (K₂Cr₂O₇) में क्रमशः Mn व Cr की ऑक्सीकरण अवस्था क्या है?',
    questionEn: 'Determine the oxidation states of Manganese in KMnO₄ and Chromium in K₂Cr₂O₇ respectively:',
    optionsHi: ['+7 तथा +6', '+5 तथा +4', '+4 तथा +3', '+6 तथा +7'],
    optionsEn: ['+7 and +6', '+5 and +4', '+4 and +3', '+6 and +7'],
    correctOptionIndex: 0,
    explanationHi: 'KMnO₄ में: (+1) + x + 4(-2) = 0 => x = +7; K₂Cr₂O₇ में: 2(+1) + 2x + 7(-2) = 0 => x = +6।',
    explanationEn: 'Solving charge balance gives Mn = +7 in KMnO₄ and Cr = +6 in K₂Cr₂O₇.'
  },
  {
    questionHi: 'मानव नेफ्रॉन (गुर्दे की क्रियात्मक इकाई) में रक्त के "अतिसूक्ष्म निस्यंदन" (Ultrafiltration) की प्रक्रिया कहाँ संपन्न होती है?',
    questionEn: 'In a human kidney nephron, where does high-pressure Ultrafiltration of blood plasma occur?',
    optionsHi: ['ग्लोमेरुलस एवं बोमन संपुट (Malpighian Corpuscle)', 'हेनले का लूप', 'संग्रहण नलिका', 'मूत्राशय'],
    optionsEn: ['Glomerulus and Bowman’s Capsule', 'Loop of Henle', 'Collecting Duct', 'Urinary Bladder'],
    correctOptionIndex: 0,
    explanationHi: 'अभिवाही धमनी का व्यास अपवाही से अधिक होने के कारण ग्लोमेरुलस में उच्च दाब से बोमन संपुट में अतिसूक्ष्म छनन होता है।',
    explanationEn: 'Hydrostatic pressure across glomerular capillaries filters plasma water and solutes into Bowman’s capsule.'
  },
  {
    questionHi: 'फ्लोएम ऊतक (Phloem) पौधों में सुक्रोज जैसे भोज्य पदार्थों का परिवहन किस दिशा में करता है, जबकि जाइलम जल का परिवहन करता है?',
    questionEn: 'Unlike unidirectional water transport in Xylem, in what direction does Phloem translocate organic sugars (sucrose) in plants?',
    optionsHi: ['द्वि-दिशात्मक (Bidirectional — स्रोत से सिंक की ओर)', 'केवल नीचे की ओर', 'केवल ऊपर की ओर', 'केवल जड़ों से तने तक'],
    optionsEn: ['Bidirectional (Source to Sink depending on season/demand)', 'Strictly downward', 'Strictly upward', 'Only horizontally'],
    correctOptionIndex: 0,
    explanationHi: 'मास फ्लो परिकल्पना (Münch) के अनुसार फ्लोएम पत्तियों से जड़ों, कलियों या फलों तक आवश्यकतानुसार ऊपर व नीचे दोनों दिशाओं में परिवहन करता है।',
    explanationEn: 'Phloem translocation moves sucrose bidirectionally from photosynthetic sources to active metabolic sinks.'
  },
  {
    questionHi: 'कैनिज़ारो अभिक्रिया (Cannizzaro Reaction) निम्नलिखित में से किस प्रकार के एल्डिहाइड द्वारा दी जाती है?',
    questionEn: 'Which class of Aldehydes undergoes disproportionation in the classic Cannizzaro Reaction with concentrated NaOH?',
    optionsHi: ['α-हाइड्रोजन रहित एल्डिहाइड (जैसे HCHO व C₆H₅CHO)', 'α-हाइड्रोजन युक्त एल्डिहाइड (ऐल्डॉल संघनन)', 'केवल कीटोन', 'कार्बोक्सिलिक अम्ल'],
    optionsEn: ['Aldehydes lacking an α-hydrogen atom (e.g., Formaldehyde & Benzaldehyde)', 'Aldehydes possessing α-hydrogen', 'Symmetric Ketones', 'Carboxylic acids'],
    correctOptionIndex: 0,
    explanationHi: 'जिन एल्डिहाइड में α-H नहीं होता वे सांद्र क्षार की उपस्थिति में स्व-ऑक्सीकरण व अपचयन द्वारा अल्कोहल तथा अम्ल लवण बनाते हैं।',
    explanationEn: 'Aldehydes without α-hydrogens self-oxidize and self-reduce to form one carboxylate salt and one alcohol.'
  },
  {
    questionHi: 'कार्नोट ऊष्मा इंजन (Carnot Heat Engine) यदि 600 K के स्रोत तथा 300 K के सिंक के बीच कार्य कर रहा हो, तो इसकी अधिकतम दक्षता (η) कितनी होगी?',
    questionEn: 'An ideal Carnot heat engine operates between a hot reservoir at 600 K and a cold sink at 300 K. What is its maximum theoretical efficiency?',
    optionsHi: ['50%', '100%', '25%', '75%'],
    optionsEn: ['50%', '100%', '25%', '75%'],
    correctOptionIndex: 0,
    explanationHi: 'कार्नोट दक्षता η = 1 - (T₂ / T₁) = 1 - (300 / 600) = 1 - 0.5 = 0.50 अर्थात 50%।',
    explanationEn: 'Carnot efficiency η = 1 - (T_cold / T_hot) = 1 - (300/600) = 0.50 = 50%.'
  },
];

export const TGT_PGT_SST_POOL: Omit<CuratedTemplate, 'subject'>[] = [
  {
    questionHi: 'सिंधु घाटी सभ्यता का कौन सा स्थल अपने उन्नत "गोदीवाड़ा" (Dockyard) और मनका निर्माण कारखाने के लिए प्रसिद्ध है?',
    questionEn: 'Which Indus Valley Civilization site is famous for its brick-lined maritime Dockyard and bead-making workshop?',
    optionsHi: ['लोथल (गुजरात - भोगवा नदी)', 'कालीबंगा', 'बनवाली', 'राखीगढ़ी'],
    optionsEn: ['Lothal (Gujarat on Bhogava river)', 'Kalibangan', 'Banawali', 'Rakhigarhi'],
    correctOptionIndex: 0,
    explanationHi: 'एस.आर. राव द्वारा उत्खनित लोथल हड़प्पा कालीन प्रमुख बंदरगाह नगर था जहाँ विश्व का प्राचीनतम ज्ञात ज्वारीय गोदीवाड़ा मिला।',
    explanationEn: 'Excavated by S.R. Rao along the Sabarmati/Bhogava basin, Lothal featured an engineered tidal dockyard.'
  },
  {
    questionHi: 'गुप्त वंश के किस शासक को इतिहासकार विन्सेंट स्मिथ ने अपनी सैन्य विजयों के कारण "भारत का नेपोलियन" कहा और जिनके दरबार में हरिषेण ने प्रयाग प्रशस्ति की रचना की?',
    questionEn: 'Which Gupta Emperor was dubbed the "Napoleon of India" by V.A. Smith and immortalized in Harishena’s Prayag Prashasti?',
    optionsHi: ['समुद्रगुप्त', 'चंद्रगुप्त द्वितीय (विक्रमादित्य)', 'स्कंदगुप्त', 'कुमारगुप्त प्रथम'],
    optionsEn: ['Samudragupta', 'Chandragupta II (Vikramaditya)', 'Skandagupta', 'Kumaragupta I'],
    correctOptionIndex: 0,
    explanationHi: 'इलाहाबाद स्तंभ अभिलेख (प्रयाग प्रशस्ति) संस्कृत चंपू शैली में हरिषेण द्वारा रचित समुद्रगुप्त की दिग्विजय का प्रामाणिक प्रमाण है।',
    explanationEn: 'Samudragupta’s unbroken campaigns across Aryavarta and Dakshinapatha are inscribed on the Allahabad Pillar by Harishena.'
  },
  {
    questionHi: 'संविधान के किस अनुच्छेद को डॉ. बी.आर. अंबेडकर ने "संविधान की आत्मा और हृदय" (Heart & Soul of the Constitution) कहा?',
    questionEn: 'Which Article did Dr. B.R. Ambedkar hail as the "Heart and Soul of the Indian Constitution"?',
    optionsHi: ['अनुच्छेद 32 (संवैधानिक उपचारों का अधिकार)', 'अनुच्छेद 14', 'अनुच्छेद 19', 'अनुच्छेद 368'],
    optionsEn: ['Article 32 (Right to Constitutional Remedies)', 'Article 14', 'Article 19', 'Article 368'],
    correctOptionIndex: 0,
    explanationHi: 'अनुच्छेद 32 नागरिकों को मौलिक अधिकारों के हनन पर सीधे सर्वोच्च न्यायालय जाकर 5 प्रकार की रिट (बंदी प्रत्यक्षीकरण, परमादेश आदि) दायर करने का अधिकार देता है।',
    explanationEn: 'Article 32 empowers citizens to petition the Supreme Court directly for five writs to enforce Fundamental Rights.'
  },
  {
    questionHi: 'भारत में संसदीय प्रणाली में "धन विधेयक" (Money Bill - अनुच्छेद 110) से संबंधित सही संवैधानिक प्रावधान क्या है?',
    questionEn: 'What is the true constitutional rule regarding a Money Bill (Article 110) in India?',
    optionsHi: ['इसे केवल लोकसभा में राष्ट्रपति की पूर्व अनुमति से पेश किया जा सकता है; राज्यसभा अधिकतम 14 दिन रोक सकती है', 'इसे राज्यसभा में भी प्रारंभ किया जा सकता है', 'दोनों सदनों की संयुक्त बैठक बुलाई जा सकती है', 'लोकसभा अध्यक्ष इस पर निर्णय नहीं करता'],
    optionsEn: ['Introduced only in Lok Sabha with prior Presidential assent; Rajya Sabha can hold it for at most 14 days', 'Can originate in Rajya Sabha', 'Subject to Joint Sitting under Art 108', 'Certified by Vice President'],
    correctOptionIndex: 0,
    explanationHi: 'कोई विधेयक धन विधेयक है या नहीं, इसका अंतिम प्रमाणन लोकसभा अध्यक्ष करता है; राज्यसभा इसे अस्वीकार या संशोधित नहीं कर सकती (अधिकतम 14 दिन)।',
    explanationEn: 'The Lok Sabha Speaker certifies Money Bills; Rajya Sabha can only recommend changes within 14 days, with no joint sitting allowed.'
  },
  {
    questionHi: 'महात्मा गांधी ने किस गोलमेज सम्मेलन (Round Table Conference) में भारतीय राष्ट्रीय कांग्रेस के एकमात्र प्रतिनिधि के रूप में भाग लिया?',
    questionEn: 'In which Round Table Conference in London did Mahatma Gandhi participate as the sole representative of the Indian National Congress?',
    optionsHi: ['द्वितीय गोलमेज सम्मेलन (1931)', 'प्रथम गोलमेज सम्मेलन (1930)', 'तृतीय गोलमेज सम्मेलन (1932)', 'इनमें से कोई नहीं'],
    optionsEn: ['Second Round Table Conference (1931)', 'First Round Table Conference (1930)', 'Third Round Table Conference (1932)', 'None of these'],
    correctOptionIndex: 0,
    explanationHi: 'गांधी-इरविन समझौते (मार्च 1931) के पश्चात गांधीजी ने सितंबर–दिसंबर 1931 में लंदन में द्वितीय गोलमेज सम्मेलन में भाग लिया।',
    explanationEn: 'Following the Gandhi-Irwin Pact of March 1931, Gandhi attended the Second Round Table Conference in London.'
  },
  {
    questionHi: 'भूगोल: पृथ्वी पर कोरियोलिस बल (Coriolis Force) के कारण उत्तरी गोलार्ध में बहने वाली पवनें किस दिशा में विक्षेपित होती हैं?',
    questionEn: 'Due to the Coriolis Effect caused by Earth’s rotation, winds in the Northern Hemisphere are deflected in which direction (Ferrel’s Law)?',
    optionsHi: ['अपनी गति की दाहिनी ओर (Right)', 'अपनी गति की बाईं ओर (Left)', 'सीधे विषुवत रेखा के समानांतर', 'ऊर्ध्वाधर ऊपर की ओर'],
    optionsEn: ['To the right of their direction of motion', 'To the left of their motion', 'Parallel to the equator', 'Vertically upward'],
    correctOptionIndex: 0,
    explanationHi: 'फेरल के नियम के अनुसार, कोरियोलिस बल के कारण पवनें व समुद्री धाराएँ उत्तरी गोलार्ध में दाईं ओर तथा दक्षिणी गोलार्ध में बाईं ओर मुड़ जाती हैं।',
    explanationEn: 'By Ferrel’s Law, Coriolis deflection steers winds to the right in the Northern Hemisphere and left in the Southern.'
  },
  {
    questionHi: 'भारतीय मानक समय (IST - 82°30′ पूर्वी देशांतर) भारत के कितने राज्यों से होकर गुजरती है तथा उत्तर प्रदेश के किस स्थान से मानी जाती है?',
    questionEn: 'Through how many Indian states does the Standard Meridian (82°30′ E) pass, and near which UP town is its reference center?',
    optionsHi: ['5 राज्य (UP, MP, छत्तीसगढ़, ओडिशा, आंध्र प्रदेश) — नैनी/मिर्जापुर', '8 राज्य — दिल्ली', '4 राज्य — वाराणसी', '6 राज्य — लखनऊ'],
    optionsEn: ['5 States (UP, MP, Chhattisgarh, Odisha, Andhra Pradesh) — Naini / Mirzapur (UP)', '8 States — Delhi', '4 States — Varanasi', '6 States — Lucknow'],
    correctOptionIndex: 0,
    explanationHi: 'IST (GMT + 5:30) 82.5° पूर्वी देशांतर 5 भारतीय राज्यों से गुजरती है और प्रयागराज के नैनी (मिर्जापुर) से संदर्भित है।',
    explanationEn: '82°30′ E traverses UP, MP, Chhattisgarh, Odisha, and Andhra Pradesh, putting IST 5 hours 30 minutes ahead of GMT.'
  },
  {
    questionHi: 'अर्थशास्त्र में "मुद्रास्फीति" (Inflation) को नियंत्रित करने के लिए भारतीय रिजर्व बैंक (RBI) मौद्रिक नीति में रेपो दर (Repo Rate) के साथ क्या करता है?',
    questionEn: 'During high Inflation, what monetary policy action does the RBI typically take regarding the Repo Rate?',
    optionsHi: ['रेपो दर में वृद्धि करता है (सख्त/महंगी मौद्रिक नीति)', 'रेपो दर को शून्य कर देता है', 'CRR को घटा देता है', 'नोट छापकर बाजार में बांटता है'],
    optionsEn: ['Raises the Repo Rate (Contractionary / Tight monetary policy)', 'Reduces Repo Rate to zero', 'Lowers Cash Reserve Ratio', 'Prints excess currency'],
    correctOptionIndex: 0,
    explanationHi: 'रेपो दर बढ़ाने से वाणिज्यिक बैंकों का ऋण महंगा होता है, जिससे बाजार में तरलता कम होती है और मांग-जनित मुद्रास्फीति घटती है।',
    explanationEn: 'Raising the Repo Rate increases borrowing costs for commercial banks, curbing excess liquidity and cooling inflation.'
  },
  {
    questionHi: 'अर्थशास्त्र में "गिफेन वस्तुएँ" (Giffen Goods) किस नियम का अपवाद मानी जाती हैं?',
    questionEn: 'In Microeconomics, Giffen Goods constitute a classic exception to which fundamental economic law?',
    optionsHi: ['मांग का नियम (Law of Demand — मूल्य बढ़ने पर भी मांग बढ़ती है)', 'पूर्ति का नियम', 'घटती सीमांत उपयोगिता', 'तुलनात्मक लागत सिद्धांत'],
    optionsEn: ['Law of Demand (positive price-quantity demand slope)', 'Law of Supply', 'Diminishing Marginal Productivity', 'Comparative Advantage'],
    correctOptionIndex: 0,
    explanationHi: 'गिफेन वस्तुएँ अत्यंत घटिया (Inferior) आवश्यक वस्तुएँ हैं जिनका धनात्मक कीमत प्रभाव (मांग वक्र ऊपर की ओर ढाल) होता है।',
    explanationEn: 'For Giffen goods, the strong negative income effect outweighs the substitution effect, making demand rise with price.'
  },
  {
    questionHi: '"इलबर्ट बिल विवाद" (Ilbert Bill Controversy - 1883) किस ब्रिटिश वायसराय के कार्यकाल में हुआ था जिन्हें भारत में स्थानीय स्वशासन का जनक भी कहा जाता है?',
    questionEn: 'Under which British Viceroy (famous as the Father of Local Self-Government in India) did the Ilbert Bill Controversy (1883) erupt?',
    optionsHi: ['लॉर्ड रिपन (Lord Ripon)', 'लॉर्ड लिटन', 'लॉर्ड कर्जन', 'लॉर्ड डफरिन'],
    optionsEn: ['Lord Ripon', 'Lord Lytton', 'Lord Curzon', 'Lord Dufferin'],
    correctOptionIndex: 0,
    explanationHi: 'लॉर्ड रिपन ने 1882 में स्थानीय स्वशासन प्रस्ताव पारित किया और 1883 में इलबर्ट बिल लाकर भारतीय न्यायाधीशों को यूरोपीय मुकदमों की सुनवाई का अधिकार देने का प्रयास किया।',
    explanationEn: 'Lord Ripon passed the 1882 Local Self-Government Resolution and sought judicial parity through the 1883 Ilbert Bill.'
  },
  {
    questionHi: 'भारतीय संविधान का कौन सा अनुच्छेद "राज्य के नीति निर्देशक तत्वों" के अंतर्गत ग्राम पंचायतों के संगठन (Organisation of Village Panchayats) का निर्देश देता है?',
    questionEn: 'Which Directive Principle of State Policy (DPSP) directs the State to organize Village Panchayats as units of self-government?',
    optionsHi: ['अनुच्छेद 40', 'अनुच्छेद 44 (समान नागरिक संहिता)', 'अनुच्छेद 50 (न्यायपालिका का पृथक्करण)', 'अनुच्छेद 51 (अंतरराष्ट्रीय शांति)'],
    optionsEn: ['Article 40', 'Article 44 (Uniform Civil Code)', 'Article 50 (Separation of Judiciary)', 'Article 51 (International Peace)'],
    correctOptionIndex: 0,
    explanationHi: 'गांधीवादी दर्शन से प्रेरित अनुच्छेद 40 ग्राम पंचायतों के गठन की बात करता है, जिसे 73वें संविधान संशोधन (1992) द्वारा संवैधानिक दर्जा मिला।',
    explanationEn: 'Gandhian Article 40 guided the eventual enactment of the 73rd Constitutional Amendment.'
  },
  {
    questionHi: '1907 के भारतीय राष्ट्रीय कांग्रेस के किस अधिवेशन में कांग्रेस "गरम दल" (Extremists) और "नरम दल" (Moderates) में विभाजित हुई और किसकी अध्यक्षता में हुई?',
    questionEn: 'At which 1907 session did the Indian National Congress suffer the Surat Split between Moderates and Extremists, and who presided?',
    optionsHi: ['सूरत अधिवेशन — रासबिहारी घोष की अध्यक्षता में (1916 लखनऊ में पुनः एकीकरण)', 'बनारस अधिवेशन 1905 — गोखले', 'कलकत्ता अधिवेशन 1906 — दादाभाई नौरोजी', 'लाहौर अधिवेशन 1929 — जवाहरलाल नेहरू'],
    optionsEn: ['Surat Session (1907) — presided by Rash Behari Ghosh', 'Banaras 1905 — Gokhale', 'Calcutta 1906 — Naoroji', 'Lahore 1929 — Nehru'],
    correctOptionIndex: 0,
    explanationHi: '1907 में सूरत विभाजन के पश्चात 1916 के लखनऊ अधिवेशन (अंबिका चरण मजूमदार की अध्यक्षता) में दोनों दल पुनः एक हुए।',
    explanationEn: 'Following the 1907 Surat Split under Rash Behari Ghosh, both wings reunited at Lucknow in 1916.'
  },
  {
    questionHi: 'भूगोल में "एल्बेडो" (Albedo) शब्द का क्या अर्थ है?',
    questionEn: 'In Climatology and Physical Geography, what does the term "Albedo" quantify?',
    optionsHi: ['किसी सतह द्वारा आपतित सौर विकिरण के परावर्तित होने का अनुपात (ताजी बर्फ का सर्वाधिक ~80-90%)', 'वायुमंडलीय आद्रता', 'समुद्री जल की लवणता', 'भूकंपीय तरंग की गहराई'],
    optionsEn: ['Fraction of incoming solar radiation reflected back by a surface (highest on fresh snow)', 'Relative humidity', 'Ocean salinity in ppt', 'Focal depth of earthquakes'],
    correctOptionIndex: 0,
    explanationHi: 'पृथ्वी का औसत एल्बेडो लगभग 30–35% है; गहरे महासागरों व वनों की तुलना में हिमाच्छादित ध्रुवों का एल्बेडो बहुत अधिक होता है।',
    explanationEn: 'Albedo measures surface reflectivity: fresh snow reflects >80% of sunlight while dark oceans absorb most.'
  },
  {
    questionHi: 'भारतीय संसद के दोनों सदनों की संयुक्त बैठक (Joint Sitting - अनुच्छेद 108) कौन आहूत (Summon) करता है और इसकी अध्यक्षता कौन करता है?',
    questionEn: 'Who summons a Joint Sitting of Parliament under Article 108, and who presides over the session?',
    optionsHi: ['राष्ट्रपति आहूत करते हैं; लोकसभा अध्यक्ष (Speaker) अध्यक्षता करते हैं', 'प्रधानमंत्री आहूत व उपराष्ट्रपति अध्यक्षता करते हैं', 'लोकसभा अध्यक्ष आहूत व राष्ट्रपति अध्यक्षता करते हैं', 'भारत के मुख्य न्यायाधीश अध्यक्षता करते हैं'],
    optionsEn: ['Summoned by the President; presided over by the Speaker of Lok Sabha', 'Summoned by PM; chaired by Vice President', 'Summoned by Speaker; chaired by President', 'Chaired by Chief Justice'],
    correctOptionIndex: 0,
    explanationHi: 'साधारण विधेयक पर गतिरोध दूर करने हेतु अनुच्छेद 108 के तहत राष्ट्रपति संयुक्त बैठक बुलाते हैं जिसकी अध्यक्षता लोकसभा अध्यक्ष करते हैं।',
    explanationEn: 'Under Article 108/118, the President summons a Joint Sitting while the Lok Sabha Speaker presides.'
  },
  {
    questionHi: 'चोल साम्राज्य (Chola Dynasty) किस प्रशासनिक विशेषता के लिए भारतीय इतिहास में अद्वितीय माना जाता है जिसकी पुष्टि उत्तरमेरूर अभिलेख से होती है?',
    questionEn: 'For which administrative hallmark is the medieval Chola Empire uniquely celebrated in the Uttaramerur Inscription?',
    optionsHi: ['अत्यधिक स्वायत्त ग्राम स्वशासन एवं सभा/उर समितियाँ (Local Village Self-Government)', 'मनसबदारी प्रणाली (अकबर)', 'बाजार नियंत्रण व्यवस्था (अलाउद्दीन खिलजी)', 'स्थायी बंदोबस्त (लॉर्ड कॉर्नवालिस)'],
    optionsEn: ['Highly autonomous Village Self-Government (Ur and Sabha assemblies)', 'Mansabdari system', 'Market price controls', 'Permanent Settlement'],
    correctOptionIndex: 0,
    explanationHi: 'परांतक चोल प्रथम के उत्तरमेरूर अभिलेख (तमिलनाडु) में ग्राम सभाओं ("वरियम" समितियों) के लिए लॉटरी (कुदावोलाई) चुनाव प्रणाली का विस्तृत वर्णन मिलता है।',
    explanationEn: 'Parantaka I’s Uttaramerur inscription documents democratic Kudavolai lot elections for village Sabha committees.'
  },
  {
    questionHi: 'अर्थशास्त्र: जब किसी वस्तु की कीमत में वृद्धि होने पर उसकी मांग की मात्रा लगभग अपरिवर्तित रहती है (जैसे जीवनरक्षक दवाएँ और नमक), तो मांग की लोच (Price Elasticity) कैसी मानी जाती है?',
    questionEn: 'When quantity demanded barely changes despite sharp price shifts (e.g., insulin or table salt), Price Elasticity of Demand is?',
    optionsHi: ['अत्यंत बेलोचदार (Inelastic Demand, |e_p| < 1)', 'पूर्णतः लोचदार (Perfectly Elastic)', 'इकाई लोचदार (Unitary Elastic = 1)', 'असीमित लोचदार'],
    optionsEn: ['Relatively Inelastic (|e_p| < 1)', 'Perfectly Elastic', 'Unitary Elastic', 'Infinite Elasticity'],
    correctOptionIndex: 0,
    explanationHi: 'आवश्यक जीवनोपयोगी वस्तुओं के लिए मूल्य परिवर्तन का मांग पर बहुत कम प्रभाव पड़ता है, अतः इनकी मांग बेलोचदार (|e_p| < 1) होती है।',
    explanationEn: 'Essential goods without close substitutes exhibit low price responsiveness, giving Inelastic Demand (|e| < 1).'
  },
  {
    questionHi: 'प्लेट विवर्तनिकी सिद्धांत (Plate Tectonics): जब दो महाद्वीपीय स्थलमंडलीय प्लेटें आपस में टकराती हैं (अभिसारी सीमा — जैसे भारतीय व यूरेशियाई प्लेट), तो किस प्रकार के पर्वतों का निर्माण होता है?',
    questionEn: 'What type of mountain range forms along a Continental-Continental Convergent plate boundary (e.g., Indian & Eurasian plates)?',
    optionsHi: ['नवीन वलित पर्वत (Fold Mountains — जैसे हिमालय)', 'ज्वालामुखी पर्वत', 'ब्लॉक/भ्रंशोत्थ पर्वत (जैसे सतपुड़ा/वोस्जेस)', 'अवशिष्ट पर्वत (जैसे अरावली)'],
    optionsEn: ['Fold Mountains (e.g., the Himalayas)', 'Shield Volcanoes', 'Fault-Block Horsts', 'Residual Eroded Monoliths'],
    correctOptionIndex: 0,
    explanationHi: 'टेथिस सागर के अवसादों के भारतीय व यूरेशियन प्लेटों के बीच संपीड़न से हिमालय जैसे विशाल वलित पर्वत बने।',
    explanationEn: 'Collision of the Indian and Eurasian continental plates folded Tethyan marine sediments upward into the Himalayas.'
  },
  {
    questionHi: 'भारतीय आर्थिक नियोजन के इतिहास में किस पंचवर्षीय योजना के अंतर्गत "महालनोबिस मॉडल" को अपनाकर भारी एवं बुनियादी उद्योगों (भिलाई, दुर्गापुर, राउरकेला इस्पात संयंत्र) पर बल दिया गया?',
    questionEn: 'Which Five-Year Plan adopted the P.C. Mahalanobis two-sector growth model emphasizing heavy capital-goods industries?',
    optionsHi: ['द्वितीय पंचवर्षीय योजना (1956–1961)', 'प्रथम पंचवर्षीय योजना (1951–56, हैरोड-डोमर मॉडल)', 'तृतीय पंचवर्षीय योजना', 'पाँचवीं पंचवर्षीय योजना'],
    optionsEn: ['Second Five-Year Plan (1956–1961)', 'First Plan (Harrod-Domar)', 'Third Plan', 'Fifth Plan'],
    correctOptionIndex: 0,
    explanationHi: 'प्रथम योजना कृषि (हैरोड-डोमर) पर तथा द्वितीय पंचवर्षीय योजना पी.सी. महालनोबिस के तीव्र औद्योगीकरण मॉडल पर आधारित थी।',
    explanationEn: 'The Second Five-Year Plan shifted focus to heavy industrialization (Bhilai, Durgapur, Rourkela) via the Mahalanobis model.'
  },
  {
    questionHi: 'मॉन्ट्रियल प्रोटोकॉल (1987) तथा क्योटो प्रोटोकॉल (1997) अंतरराष्ट्रीय स्तर पर क्रमशः किस पर्यावरणीय समस्या से संबंधित हैं?',
    questionEn: 'What environmental crises were targeted respectively by the Montreal Protocol (1987) and the Kyoto Protocol (1997)?',
    optionsHi: ['ओजोन परत क्षरण (CFC रोकथाम) तथा ग्रीनहाउस गैस उत्सर्जन (जलवायु परिवर्तन)', 'रेगिस्तानीकरण तथा परमाणु परीक्षण', 'समुद्री प्लास्टिक तथा ध्वनि प्रदूषण', 'मृदा अपरदन तथा वनाग्नि'],
    optionsEn: ['Ozone Layer Depletion (CFCs) and Greenhouse Gas Emissions (Climate Change)', 'Desertification and Nuclear Testing', 'Marine Plastics and Noise Pollution', 'Soil Erosion and Wildfires'],
    correctOptionIndex: 0,
    explanationHi: '1987 का मॉन्ट्रियल प्रोटोकॉल (16 सितंबर) ओजोन-क्षयकारी पदार्थों (CFC/HCFC) पर प्रतिबंध से जुड़ा है, और क्योटो प्रोटोकॉल ग्रीनहाउस गैसों की कटौती से।',
    explanationEn: 'Montreal (1987) phased out ozone-depleting CFCs, while Kyoto (1997) set binding targets on greenhouse gases.'
  },
  {
    questionHi: 'प्राचीन भारत में बौद्ध व जैन धर्म के समानांतर चौथी शताब्दी ईसा पूर्व में मौर्य वंश की स्थापना चाणक्य (कौटिल्य) के मार्गदर्शन में किसने की, जिनकी शासन पुस्तक "अर्थशास्त्र" प्रसिद्ध है?',
    questionEn: 'Who founded the Mauryan Empire (~321 BCE) with the strategic counsel of Chanakya (author of "Arthashastra")?',
    optionsHi: ['चंद्रगुप्त मौर्य', 'अजातशत्रु', 'महापद्मनंद', 'पुष्यमित्र शुंग'],
    optionsEn: ['Chandragupta Maurya', 'Ajatashatru', 'Mahapadma Nanda', 'Pushyamitra Shunga'],
    correctOptionIndex: 0,
    explanationHi: 'कौटिल्य (विष्णुगुप्त) की सहायता से नंद वंश के धनानंद को पराजित कर चंद्रगुप्त मौर्य ने मगध में अखंड मौर्य साम्राज्य की नींव रखी।',
    explanationEn: 'Guided by Kautilya, Chandragupta Maurya overthrew Dhana Nanda to unify northern India under the Mauryan Empire.'
  },
];

/**
 * Ensures 4 unique string options in both languages before slot rotation.
 */
function ensureUniqueHigherMathOptions(
  ans: string,
  candidates: string[],
  step = 3
): string[] {
  const seen = new Set<string>([ans.trim().toLowerCase()]);
  const uniq: string[] = [];
  for (const c of candidates) {
    const trimmed = c.trim();
    if (!seen.has(trimmed.toLowerCase())) {
      seen.add(trimmed.toLowerCase());
      uniq.push(trimmed);
      if (uniq.length === 3) break;
    }
  }
  let pad = 1;
  while (uniq.length < 3) {
    let fallback: string;
    const match = /^(-?\d+)(.*)$/.exec(ans.trim());
    if (match) {
      const val = parseInt(match[1], 10) + pad * step + 5;
      fallback = `${val}${match[2]}`;
    } else {
      fallback = `${ans} [${pad}]`;
    }
    pad++;
    if (!seen.has(fallback.toLowerCase())) {
      seen.add(fallback.toLowerCase());
      uniq.push(fallback);
    }
  }
  return uniq;
}

/**
 * Deterministic generator for TGT/PGT Mathematics MCQs (9 categories: Quadratic, AP, Determinant,
 * Derivative, Definite Integral, Trig, Coordinate Distance, Matrix Trace, Permutations/nCr)
 * with guaranteed 4 distinct options.
 */
export function generateTgtPgtMathQuestion(
  year: number,
  qIndex: number,
  exam: ExamType,
  paper: PaperType,
  seedOffset: number
): Question {
  const rng = mulberry32(year * 1709 + qIndex * 223 + seedOffset * 53);
  const mode = qIndex % 9;

  let qHi = '';
  let qEn = '';
  let ans = '';
  let distractors: string[] = [];
  let expHi = '';
  let expEn = '';

  switch (mode) {
    case 0: {
      // Quadratic roots sum & product
      const r1 = 2 + Math.floor(rng() * 8);
      const r2 = 3 + Math.floor(rng() * 9);
      const b = -(r1 + r2);
      const c = r1 * r2;
      const ansSumProd = `${r1 + r2}, ${c}`;
      qHi = `द्विघात समीकरण x² - ${r1 + r2}x + ${c} = 0 के मूलों का योग (α + β) और गुणनफल (αβ) क्रमशः क्या होगा?`;
      qEn = `Find the sum (α + β) and product (αβ) of the roots of the quadratic equation x² - ${r1 + r2}x + ${c} = 0:`;
      ans = ansSumProd;
      distractors = ensureUniqueHigherMathOptions(ans, [
        `${Math.abs(b) + 2}, ${c}`,
        `${r1 + r2}, -${c}`,
        `-${r1 + r2}, ${c}`,
      ]);
      expHi = `ax²+bx+c=0 के लिए α+β = -b/a = ${r1 + r2} तथा αβ = c/a = ${c}।`;
      expEn = `For x² + (${b})x + ${c} = 0, sum = -b/a = ${r1 + r2} and product = c/a = ${c}.`;
      break;
    }
    case 1: {
      // Arithmetic Progression nth term
      const a = 3 + Math.floor(rng() * 11);
      const d = 2 + Math.floor(rng() * 6);
      const n = 10 + Math.floor(rng() * 12);
      const tn = a + (n - 1) * d;
      qHi = `समांतर श्रेणी (A.P.) ${a}, ${a + d}, ${a + 2 * d}, ... का ${n}वाँ पद ज्ञात कीजिए।`;
      qEn = `Find the ${n}th term of the Arithmetic Progression (A.P.): ${a}, ${a + d}, ${a + 2 * d}, ...`;
      ans = `${tn}`;
      distractors = ensureUniqueHigherMathOptions(ans, [`${tn + d}`, `${tn - d}`, `${a + n * d}`, `${tn + 2 * d}`], d);
      expHi = `Tₙ = a + (n - 1)d = ${a} + (${n} - 1)×${d} = ${a} + ${(n - 1) * d} = ${tn}।`;
      expEn = `Using Tₙ = a + (n - 1)d: ${a} + ${n - 1} × ${d} = ${tn}.`;
      break;
    }
    case 2: {
      // 2x2 Determinant evaluation
      const a = 2 + Math.floor(rng() * 7);
      const b = 1 + Math.floor(rng() * 6);
      const c = 1 + Math.floor(rng() * 5);
      const d = 3 + Math.floor(rng() * 8);
      const det = a * d - b * c;
      qHi = `सारणिक (Determinant) | [${a}, ${b}] ; [${c}, ${d}] | का मान ज्ञात कीजिए।`;
      qEn = `Evaluate the 2×2 determinant | [${a}, ${b}] ; [${c}, ${d}] |:`;
      ans = `${det}`;
      distractors = ensureUniqueHigherMathOptions(
        ans,
        [`${a * d + b * c}`, `${det + 4}`, `${det - 3}`, `${det + 7}`, `${det - 5}`],
        5
      );
      expHi = `2×2 सारणिक का मान = (${a} × ${d}) - (${b} × ${c}) = ${a * d} - ${b * c} = ${det}।`;
      expEn = `Determinant = (${a}×${d}) - (${b}×${c}) = ${a * d} - ${b * c} = ${det}.`;
      break;
    }
    case 3: {
      // Derivative dy/dx at x = k
      const k = 2 + Math.floor(rng() * 6);
      const p = 2 + Math.floor(rng() * 4);
      const x0 = 1 + Math.floor(rng() * 3);
      const deriv = p * k * Math.pow(x0, p - 1) + 5;
      qHi = `यदि y = ${k}x^${p} + 5x - 7 है, तो x = ${x0} पर अवकलज dy/dx का मान क्या होगा?`;
      qEn = `If y = ${k}x^${p} + 5x - 7, what is the value of the derivative dy/dx at x = ${x0}?`;
      ans = `${deriv}`;
      distractors = ensureUniqueHigherMathOptions(
        ans,
        [`${deriv + 5}`, `${Math.max(1, deriv - k)}`, `${k * Math.pow(x0, p) + 5}`, `${deriv + 9}`],
        4
      );
      expHi = `dy/dx = ${p * k}x^${p - 1} + 5। x = ${x0} रखने पर: ${p * k}(${x0}^${p - 1}) + 5 = ${deriv}।`;
      expEn = `dy/dx = ${p * k}x^${p - 1} + 5. Evaluating at x = ${x0} gives ${deriv}.`;
      break;
    }
    case 4: {
      // Definite Integral ∫_0^b coeff * x^(pow-1) dx = b^pow
      const pow = 2 + Math.floor(rng() * 3); // 2, 3 or 4
      const upper = 2 + Math.floor(rng() * 4); // 2..5
      const coeff = pow;
      const val = Math.pow(upper, pow);
      qHi = `निश्चित समाकल ∫₀^${upper} (${coeff}x^${pow - 1}) dx का मान ज्ञात कीजिए।`;
      qEn = `Evaluate the definite integral ∫₀^${upper} (${coeff}x^${pow - 1}) dx:`;
      ans = `${val}`;
      distractors = ensureUniqueHigherMathOptions(
        ans,
        [`${val + upper}`, `${coeff * upper + 1}`, `${val * 2}`, `${Math.max(2, val - upper)}`],
        5
      );
      expHi = `∫(${coeff}x^${pow - 1})dx = [x^${pow}]₀^${upper} = ${upper}^${pow} - 0 = ${val}।`;
      expEn = `Antiderivative is x^${pow}; from 0 to ${upper} yields ${upper}^${pow} = ${val}.`;
      break;
    }
    case 5: {
      // Trigonometry value / identity: sin²θ + cos²θ + tan(45°)*k
      const mult = 2 + Math.floor(rng() * 9);
      const val = mult + 1;
      qHi = `त्रिकोणमिति व्यंजक (sin²θ + cos²θ) + ${mult}·tan(45°)·cot(45°) का मान किसी भी न्यून कोण θ के लिए क्या होगा?`;
      qEn = `Evaluate (sin²θ + cos²θ) + ${mult}·tan(45°)·cot(45°) for any acute angle θ:`;
      ans = `${val}`;
      distractors = ensureUniqueHigherMathOptions(ans, [`${mult}`, `${val + 2}`, `${Math.max(1, mult - 1)}`, `${val + 5}`], 3);
      expHi = `सर्वसमिका sin²θ + cos²θ = 1 तथा tan(45°) = 1, cot(45°) = 1। अतः मान = 1 + ${mult}(1)(1) = ${val}।`;
      expEn = `Since sin²θ + cos²θ = 1 and tan 45° = cot 45° = 1, the value equals 1 + ${mult} = ${val}.`;
      break;
    }
    case 6: {
      // Coordinate distance between two points forming Pythagorean triple
      const x1 = 1 + Math.floor(rng() * 7);
      const y1 = 1 + Math.floor(rng() * 7);
      const triples: [number, number, number][] = [
        [3, 4, 5],
        [6, 8, 10],
        [5, 12, 13],
        [8, 15, 17],
        [9, 12, 15],
      ];
      const [dx, dy, dist] = triples[(year + qIndex) % triples.length];
      const x2 = x1 + dx;
      const y2 = y1 + dy;
      qHi = `बिंदुओं A(${x1}, ${y1}) तथा B(${x2}, ${y2}) के बीच की दूरी (Distance) क्या होगी?`;
      qEn = `Find the Euclidean distance between points A(${x1}, ${y1}) and B(${x2}, ${y2}):`;
      ans = `${dist} units`;
      distractors = ensureUniqueHigherMathOptions(
        ans,
        [`${dx + dy} units`, `${dist + 3} units`, `${Math.max(2, dist - 2)} units`, `${dist + 6} units`],
        4
      );
      expHi = `दूरी सूत्र √((x₂-x₁)² + (y₂-y₁)²) = √(${dx}² + ${dy}²) = √${dist * dist} = ${dist} मात्रक।`;
      expEn = `Distance formula: √((${dx})² + (${dy})²) = √${dist * dist} = ${dist} units.`;
      break;
    }
    case 7: {
      // Matrix Trace of 3x3 Matrix
      const d1 = 2 + Math.floor(rng() * 8);
      const d2 = 3 + Math.floor(rng() * 8);
      const d3 = 1 + Math.floor(rng() * 7);
      const off1 = 4 + Math.floor(rng() * 5);
      const off2 = 2 + Math.floor(rng() * 6);
      const trace = d1 + d2 + d3;
      qHi = `आव्यूह A = [[${d1}, ${off1}, 0], [${off2}, ${d2}, 1], [3, -2, ${d3}]] का अनुरेख (Trace of Matrix A) क्या होगा?`;
      qEn = `Find the Trace tr(A) of the 3×3 matrix A = [[${d1}, ${off1}, 0], [${off2}, ${d2}, 1], [3, -2, ${d3}]]:`;
      ans = `${trace}`;
      distractors = ensureUniqueHigherMathOptions(ans, [`${trace + off1}`, `${Math.max(2, trace - 3)}`, `${trace + 4}`], 3);
      expHi = `किसी वर्ग आव्यूह का अनुरेख मुख्य विकर्ण के अवयवों का योग होता है: tr(A) = ${d1} + ${d2} + ${d3} = ${trace}।`;
      expEn = `Trace is the sum of principal diagonal entries: ${d1} + ${d2} + ${d3} = ${trace}.`;
      break;
    }
    default: {
      // Combinatorics C(n, 2)
      const n = 5 + Math.floor(rng() * 7);
      const val = (n * (n - 1)) / 2;
      qHi = `यदि किसी समुच्चय में ${n} विभिन्न बिंदु (तीन संरेख नहीं) हों, तो उनसे कुल कितनी सरल रेखाएँ खींची जा सकती हैं (ⁿC₂)?`;
      qEn = `Given ${n} distinct non-collinear points in a plane, how many straight lines can be drawn (ⁿC₂)?`;
      ans = `${val}`;
      distractors = ensureUniqueHigherMathOptions(ans, [`${n * (n - 1)}`, `${val + n}`, `${Math.max(3, val - n + 2)}`], 3);
      expHi = `ⁿC₂ = n(n - 1)/2 = (${n} × ${n - 1})/2 = ${val}।`;
      expEn = `Number of lines = C(${n}, 2) = ${n} × ${n - 1} / 2 = ${val}.`;
      break;
    }
  }

  const rotated = rotateSimpleOptions(
    [ans, distractors[0], distractors[1], distractors[2]],
    [ans, distractors[0], distractors[1], distractors[2]],
    0,
    year + qIndex
  );

  const difficulty: DifficultyLevel = mode === 0 || mode === 1 || mode === 7 ? 'medium' : 'hard';

  return {
    id: `tpgmath-${exam}-${year}-${paper === 'Paper 1' ? 'p1' : 'p2'}-${String(qIndex + 1).padStart(3, '0')}`,
    exam,
    year,
    paper,
    subject: 'maths',
    questionHi: qHi,
    questionEn: qEn,
    optionsHi: rotated.optionsHi,
    optionsEn: rotated.optionsEn,
    correctOptionIndex: rotated.correctOptionIndex,
    explanationHi: expHi,
    explanationEn: expEn,
    difficulty,
    createdBy: 'system-tet-bank',
  };
}
