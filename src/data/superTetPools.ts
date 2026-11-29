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

export const GK_CA_POOL: Omit<CuratedTemplate, 'subject'>[] = [
  {
    questionHi: 'संविधान के किस अनुच्छेद के अंतर्गत 6 से 14 वर्ष तक के बच्चों को निःशुल्क एवं अनिवार्य शिक्षा का मौलिक अधिकार प्राप्त है?',
    questionEn: 'Under which Article of the Indian Constitution is free and compulsory education for children aged 6–14 a Fundamental Right?',
    optionsHi: ['अनुच्छेद 21A', 'अनुच्छेद 45', 'अनुच्छेद 19', 'अनुच्छेद 32'],
    optionsEn: ['Article 21A', 'Article 45', 'Article 19', 'Article 32'],
    correctOptionIndex: 0,
    explanationHi: '86वें संविधान संशोधन अधिनियम 2002 द्वारा अनुच्छेद 21A जोड़ा गया, जो 6-14 वर्ष के बच्चों को शिक्षा का मौलिक अधिकार देता है।',
    explanationEn: 'Inserted by the 86th Constitutional Amendment Act 2002, Article 21A guarantees free and compulsory education for ages 6–14.'
  },
  {
    questionHi: 'उत्तर प्रदेश में "ऑपरेशन कायाकल्प" (Operation Kayakalp) किस विभाग से संबंधित है?',
    questionEn: 'In Uttar Pradesh, "Operation Kayakalp" is primarily associated with which department?',
    optionsHi: ['बेसिक शिक्षा विभाग (परिषदीय विद्यालयों का आधुनिकीकरण)', 'परिवहन विभाग', 'सिंचाई विभाग', 'खनन विभाग'],
    optionsEn: ['Basic Education Department (upgrading primary school infrastructure)', 'Transport Department', 'Irrigation Department', 'Mining Department'],
    correctOptionIndex: 0,
    explanationHi: 'ऑपरेशन कायाकल्प के तहत उत्तर प्रदेश के सरकारी प्राथमिक व उच्च प्राथमिक विद्यालयों में स्मार्ट क्लास, पेयजल, शौचालय व फर्नीचर विकसित किए जा रहे हैं।',
    explanationEn: 'Operation Kayakalp transforms government primary and upper primary schools in UP with 19 core infrastructure parameters.'
  },
  {
    questionHi: 'निम्नलिखित में से किसे "भारत का मैकियावेली" (Machiavelli of India) कहा जाता है?',
    questionEn: 'Who among the following is famously referred to as the "Machiavelli of India"?',
    optionsHi: ['चाणक्य (कौटिल्य)', 'कालिदास', 'अश्वघोष', 'बाणभट्ट'],
    optionsEn: ['Chanakya (Kautilya)', 'Kalidasa', 'Ashvaghosha', 'Banabhatta'],
    correctOptionIndex: 0,
    explanationHi: 'कौटिल्य (चाणक्य) ने "अर्थशास्त्र" की रचना की, जो राजनीति विज्ञान और राज्य-शासन का प्रमुख ग्रंथ है।',
    explanationEn: 'Kautilya (Chanakya), author of the Arthashastra on statecraft and administration, is compared to Machiavelli.'
  },
  {
    questionHi: 'राष्ट्रीय विज्ञान दिवस (National Science Day) प्रतिवर्ष किस तिथि को मनाया जाता है?',
    questionEn: 'National Science Day is celebrated across India every year on which date?',
    optionsHi: ['28 फरवरी', '15 जनवरी', '5 सितंबर', '14 नवंबर'],
    optionsEn: ['28 February', '15 January', '5 September', '14 November'],
    correctOptionIndex: 0,
    explanationHi: '28 फरवरी 1928 को सर सी.वी. रमन ने "रमन प्रभाव" (Raman Effect) की खोज की घोषणा की थी, जिसके लिए उन्हें 1930 में नोबेल मिला।',
    explanationEn: 'Observed on 28 February to commemorate Sir C.V. Raman’s discovery of the Raman Effect in 1928.'
  },
  {
    questionHi: 'उत्तर प्रदेश का सबसे बड़ा वन्यजीव अभयारण्य (Wildlife Sanctuary) कौन सा है?',
    questionEn: 'Which is the largest Wildlife Sanctuary in Uttar Pradesh?',
    optionsHi: ['हस्तिनापुर वन्यजीव अभयारण्य', 'चंद्रप्रभा अभयारण्य', 'नवाबगंज पक्षी अभयारण्य', 'किशनपुर अभयारण्य'],
    optionsEn: ['Hastinapur Wildlife Sanctuary', 'Chandra Prabha Sanctuary', 'Nawabganj Bird Sanctuary', 'Kishanpur Sanctuary'],
    correctOptionIndex: 0,
    explanationHi: 'हस्तिनापुर वन्यजीव अभयारण्य (स्थापना 1986) लगभग 2,073 वर्ग किमी में फैला यूपी का सबसे बड़ा अभयारण्य है।',
    explanationEn: 'Hastinapur Wildlife Sanctuary, spread across ~2,073 sq km along the Ganga basin, is the largest in Uttar Pradesh.'
  },
  {
    questionHi: 'नीति आयोग (NITI Aayog) की स्थापना किस वर्ष हुई थी?',
    questionEn: 'In which year was NITI Aayog (National Institution for Transforming India) established?',
    optionsHi: ['1 जनवरी 2015', '15 अगस्त 2014', '26 जनवरी 2016', '2 अक्टूबर 2014'],
    optionsEn: ['1 January 2015', '15 August 2014', '26 January 2016', '2 October 2014'],
    correctOptionIndex: 0,
    explanationHi: 'योजना आयोग के स्थान पर 1 जनवरी 2015 को नीति आयोग का गठन किया गया; इसके पदेन अध्यक्ष भारत के प्रधानमंत्री होते हैं।',
    explanationEn: 'NITI Aayog replaced the Planning Commission on 1 January 2015 with the Prime Minister as ex-officio Chairperson.'
  },
  {
    questionHi: 'भारत में "हरित क्रांति" (Green Revolution) के जनक के रूप में किसे जाना जाता है?',
    questionEn: 'Who is renowned as the Father of the Green Revolution in India?',
    optionsHi: ['डॉ. एम.एस. स्वामीनाथन', 'डॉ. वर्गीज कुरियन', 'डॉ. नॉर्मन बोरलॉग', 'डॉ. होमी भाभा'],
    optionsEn: ['Dr. M.S. Swaminathan', 'Dr. Verghese Kurien', 'Dr. Norman Borlaug', 'Dr. Homi Bhabha'],
    correctOptionIndex: 0,
    explanationHi: 'डॉ. एम.एस. स्वामीनाथन को भारत में हरित क्रांति का जनक माना जाता है, जबकि डॉ. वर्गीज कुरियन श्वेत क्रांति (दुग्ध) के जनक हैं।',
    explanationEn: 'Dr. M.S. Swaminathan led India’s Green Revolution in high-yield wheat and rice cultivation.'
  },
  {
    questionHi: 'उत्तर प्रदेश के किस जिले को "इत्र नगरी" (Perfume Capital of India) कहा जाता है?',
    questionEn: 'Which district of Uttar Pradesh is famous as the "Perfume City" (Itra Nagari) of India?',
    optionsHi: ['कन्नौज', 'अलीगढ़', 'फिरोजाबाद', 'मुरादाबाद'],
    optionsEn: ['Kannauj', 'Aligarh', 'Firozabad', 'Moradabad'],
    correctOptionIndex: 0,
    explanationHi: 'कन्नौज पारंपरिक प्राकृतिक इत्र निर्माण के लिए विश्व प्रसिद्ध है; फिरोजाबाद काँच की चूड़ियों व मुरादाबाद पीतल नगरी के लिए प्रसिद्ध है।',
    explanationEn: 'Kannauj is renowned globally for traditional attar distillation (ODOP product).'
  },
  {
    questionHi: 'विश्व पर्यावरण दिवस (World Environment Day) प्रत्येक वर्ष किस तारीख को मनाया जाता है?',
    questionEn: 'On which date is World Environment Day celebrated globally every year?',
    optionsHi: ['5 जून', '22 अप्रैल', '22 मार्च', '16 सितंबर'],
    optionsEn: ['5 June', '22 April', '22 March', '16 September'],
    correctOptionIndex: 0,
    explanationHi: 'संयुक्त राष्ट्र द्वारा 1972 के स्टॉकहोम सम्मेलन के बाद से 5 जून को विश्व पर्यावरण दिवस मनाया जाता है।',
    explanationEn: 'UNEP designated 5 June as World Environment Day following the 1972 Stockholm Conference.'
  },
  {
    questionHi: 'भारत के प्रथम उपराष्ट्रपति और द्वितीय राष्ट्रपति कौन थे जिनके जन्मदिन पर शिक्षक दिवस मनाया जाता है?',
    questionEn: 'Who was India’s first Vice President and second President, whose birthday is observed as Teachers’ Day?',
    optionsHi: ['डॉ. सर्वपल्ली राधाकृष्णन', 'डॉ. राजेंद्र प्रसाद', 'डॉ. जाकिर हुसैन', 'मौलाना अबुल कलाम आजाद'],
    optionsEn: ['Dr. Sarvepalli Radhakrishnan', 'Dr. Rajendra Prasad', 'Dr. Zakir Hussain', 'Maulana Abul Kalam Azad'],
    correctOptionIndex: 0,
    explanationHi: '5 सितंबर 1888 को जन्मे दार्शनिक व शिक्षाविद डॉ. एस. राधाकृष्णन के सम्मान में राष्ट्रीय शिक्षक दिवस मनाया जाता है।',
    explanationEn: 'Dr. S. Radhakrishnan’s birth anniversary on 5 September is celebrated nationwide as Teachers’ Day.'
  },
  {
    questionHi: 'अंतरराष्ट्रीय महिला दिवस (International Women’s Day) किस दिन मनाया जाता है?',
    questionEn: 'International Women’s Day is observed worldwide on which date?',
    optionsHi: ['8 मार्च', '24 जनवरी', '11 अक्टूबर', '10 दिसंबर'],
    optionsEn: ['8 March', '24 January', '11 October', '10 December'],
    correctOptionIndex: 0,
    explanationHi: '8 मार्च को अंतरराष्ट्रीय महिला दिवस और 24 जनवरी को भारत में राष्ट्रीय बालिका दिवस मनाया जाता है।',
    explanationEn: '8 March marks International Women’s Day; 24 January is National Girl Child Day in India.'
  },
  {
    questionHi: 'ज्ञानपीठ पुरस्कार (Jnanpith Award) किस क्षेत्र में उत्कृष्ट योगदान के लिए प्रदान किया जाता है?',
    questionEn: 'The prestigious Jnanpith Award is conferred for excellence in which field?',
    optionsHi: ['साहित्य (Literature)', 'खेलकूद', 'चिकित्सा विज्ञान', 'अंतरिक्ष अनुसंधान'],
    optionsEn: ['Literature', 'Sports', 'Medical Science', 'Space Research'],
    correctOptionIndex: 0,
    explanationHi: 'ज्ञानपीठ पुरस्कार भारतीय संविधान की 8वीं अनुसूची की भाषाओं व अंग्रेजी में उत्कृष्ट साहित्यिक योगदान के लिए दिया जाने वाला सर्वोच्च पुरस्कार है।',
    explanationEn: 'Jnanpith Award is India’s highest literary honor for contributions in Eighth Schedule languages and English.'
  },
  {
    questionHi: '"निपुण भारत मिशन" (NIPUN Bharat) का मुख्य लक्ष्य किस आयु वर्ग के छात्रों में आधारभूत साक्षरता एवं संख्यात्मकता (FLN) प्राप्त करना है?',
    questionEn: 'NIPUN Bharat Mission aims to ensure Foundational Literacy and Numeracy (FLN) for students up to which grade?',
    optionsHi: ['कक्षा 3 (3 से 9 वर्ष आयु वर्ग)', 'कक्षा 8', 'कक्षा 10', 'कक्षा 12'],
    optionsEn: ['Grade 3 (Ages 3–9)', 'Grade 8', 'Grade 10', 'Grade 12'],
    correctOptionIndex: 0,
    explanationHi: 'शिक्षा मंत्रालय द्वारा 5 जुलाई 2021 को शुरू निपुण भारत मिशन का उद्देश्य कक्षा 3 के अंत तक प्रत्येक बच्चे को पढ़ने, लिखने व बुनियादी गणित में दक्ष बनाना है।',
    explanationEn: 'Launched in July 2021 under NEP 2020, NIPUN Bharat targets universal FLN proficiency by the end of Grade 3.'
  },
  {
    questionHi: 'भारत की सबसे लंबी नदी कौन सी है जो पूरी तरह भारत में बहती है और उत्तर प्रदेश के प्रमुख नगरों से गुजरती है?',
    questionEn: 'Which is the longest river of India flowing through major cities of Uttar Pradesh?',
    optionsHi: ['गंगा नदी (2,525 किमी)', 'गोदावरी नदी', 'नर्मदा नदी', 'कावेरी नदी'],
    optionsEn: ['River Ganga (2,525 km)', 'Godavari River', 'Narmada River', 'Kaveri River'],
    correctOptionIndex: 0,
    explanationHi: 'गंगा नदी की कुल लंबाई 2,525 किमी है; यह यूपी के बिजनौर से प्रवेश कर कानपुर, प्रयागराज, वाराणसी होते हुए बलिया से बाहर निकलती है।',
    explanationEn: 'The Ganga (2,525 km) is India’s longest river, traversing UP from Bijnor through Prayagraj and Varanasi.'
  },
  {
    questionHi: '"पीएम श्री" (PM SHRI) योजना का संबंध किस क्षेत्र से है?',
    questionEn: 'The "PM SHRI" (PM Schools for Rising India) scheme is associated with which sector?',
    optionsHi: ['मॉडल विद्यालयों का उन्नयन एवं NEP 2020 का क्रियान्वयन', 'ग्रामीण सड़क निर्माण', 'रेलवे विद्युतीकरण', 'सौर ऊर्जा कृषि पंप'],
    optionsEn: ['Upgrading exemplar schools as NEP 2020 showcases', 'Rural road construction', 'Railway electrification', 'Solar agri-pumps'],
    correctOptionIndex: 0,
    explanationHi: 'पीएम श्री योजना के अंतर्गत देश भर के 14,500+ विद्यालयों को हरित व स्मार्ट मॉडल स्कूल के रूप में विकसित किया जा रहा है।',
    explanationEn: 'PM SHRI develops over 14,500 existing schools into holistic, green, smart showcases of NEP 2020.'
  },
  {
    questionHi: 'मानव अधिकार दिवस (Human Rights Day) प्रतिवर्ष कब मनाया जाता है?',
    questionEn: 'Human Rights Day is observed internationally every year on which date?',
    optionsHi: ['10 दिसंबर', '2 अक्टूबर', '1 मई', '26 नवंबर'],
    optionsEn: ['10 December', '2 October', '1 May', '26 November'],
    correctOptionIndex: 0,
    explanationHi: '10 दिसंबर 1948 को संयुक्त राष्ट्र महासभा ने मानव अधिकारों की सार्वभौम घोषणा (UDHR) को अपनाया था।',
    explanationEn: '10 December marks the 1948 UN General Assembly adoption of the Universal Declaration of Human Rights.'
  },
  {
    questionHi: 'भारतीय रिजर्व बैंक (RBI) की स्थापना किस आयोग की सिफारिश पर 1 अप्रैल 1935 को हुई थी?',
    questionEn: 'On whose recommendation was the Reserve Bank of India (RBI) established on 1 April 1935?',
    optionsHi: ['हिल्टन यंग कमीशन (Hilton Young Commission)', 'सरकारीया आयोग', 'मंडल आयोग', 'कोठारी आयोग'],
    optionsEn: ['Hilton Young Commission', 'Sarkaria Commission', 'Mandal Commission', 'Kothari Commission'],
    correctOptionIndex: 0,
    explanationHi: 'हिल्टन यंग कमीशन (1926) की अनुशंसा पर RBI अधिनियम 1934 पारित हुआ और 1 अप्रैल 1935 को RBI की स्थापना हुई।',
    explanationEn: 'The Royal Commission on Indian Currency and Finance (Hilton Young Commission) recommended creating RBI.'
  },
  {
    questionHi: 'भारत के किस राज्य में "दुधवा राष्ट्रीय उद्यान" (Dudhwa National Park) स्थित है?',
    questionEn: 'In which Indian state is Dudhwa National Park situated?',
    optionsHi: ['उत्तर प्रदेश (लखीमपुर खीरी)', 'मध्य प्रदेश', 'उत्तराखंड', 'असम'],
    optionsEn: ['Uttar Pradesh (Lakhimpur Kheri)', 'Madhya Pradesh', 'Uttarakhand', 'Assam'],
    correctOptionIndex: 0,
    explanationHi: 'दुधवा राष्ट्रीय उद्यान उत्तर प्रदेश के लखीमपुर खीरी जिले में स्थित राज्य का एकमात्र राष्ट्रीय उद्यान (बाघ व बारहसिंघा संरक्षित क्षेत्र) है।',
    explanationEn: 'Dudhwa National Park in Lakhimpur Kheri is Uttar Pradesh’s flagship tiger and swamp deer reserve.'
  },
  {
    questionHi: 'संविधान के किस संशोधन द्वारा "मौलिक कर्तव्य" (Fundamental Duties) को भाग IV-A में जोड़ा गया था?',
    questionEn: 'Which Constitutional Amendment added Fundamental Duties under Part IV-A (Article 51A)?',
    optionsHi: ['42वां संविधान संशोधन (1976)', '44वां संविधान संशोधन', '73वां संविधान संशोधन', '61वां संविधान संशोधन'],
    optionsEn: ['42nd Amendment Act (1976)', '44th Amendment Act', '73rd Amendment Act', '61st Amendment Act'],
    correctOptionIndex: 0,
    explanationHi: 'सरदार स्वर्ण सिंह समिति की सिफारिश पर 42वें संशोधन 1976 द्वारा अनुच्छेद 51A में मौलिक कर्तव्य जोड़े गए; वर्तमान में इनकी संख्या 11 है।',
    explanationEn: 'Following the Swaran Singh Committee, the 42nd Amendment (1976) inserted Part IV-A; today there are 11 duties.'
  },
  {
    questionHi: 'भारत में पंचायती राज व्यवस्था को संवैधानिक दर्जा किस संशोधन से मिला?',
    questionEn: 'Which Constitutional Amendment accorded constitutional status to Panchayati Raj Institutions?',
    optionsHi: ['73वां संविधान संशोधन (1992)', '74वां संशोधन', '84वां संशोधन', '91वां संशोधन'],
    optionsEn: ['73rd Constitutional Amendment (1992)', '74th Amendment', '84th Amendment', '91st Amendment'],
    correctOptionIndex: 0,
    explanationHi: '73वें संशोधन अधिनियम 1992 (लागू 24 अप्रैल 1993) द्वारा 11वीं अनुसूची और त्रिस्तरीय पंचायती राज व्यवस्था जोड़ी गई।',
    explanationEn: 'The 73rd Amendment inserted Part IX and the 11th Schedule, celebrated annually on 24 April as Panchayati Raj Day.'
  },
  {
    questionHi: 'चंद्रयान-3 मिशन के लैंडर का नाम क्या था जिसने चंद्रमा के दक्षिणी ध्रुव पर सफल सॉफ्ट लैंडिंग की?',
    questionEn: 'What was the name of the Chandrayaan-3 lander that achieved a historic soft landing near the Moon’s south pole?',
    optionsHi: ['विक्रम (Vikram)', 'प्रज्ञान (रॉवर)', 'ध्रुव', 'आर्यभट्ट'],
    optionsEn: ['Vikram', 'Pragyan (Rover)', 'Dhruv', 'Aryabhata'],
    correctOptionIndex: 0,
    explanationHi: '23 अगस्त 2023 को इसरो के चंद्रयान-3 के "विक्रम" लैंडर और "प्रज्ञान" रोवर ने दक्षिणी ध्रुव पर उतरकर इतिहास रचा; 23 अगस्त को राष्ट्रीय अंतरिक्ष दिवस मनाया जाता है।',
    explanationEn: 'Vikram was the lander and Pragyan the rover of ISRO’s Chandrayaan-3 mission; 23 August is National Space Day.'
  },
  {
    questionHi: 'आदित्य-L1 (Aditya-L1) भारत का पहला अंतरिक्ष वेधशाला मिशन किसके अध्ययन के लिए प्रक्षेपित किया गया?',
    questionEn: 'Aditya-L1 is India’s first space-based observatory mission dedicated to studying what?',
    optionsHi: ['सूर्य (Sun) एवं सौर कोरोना', 'मंगल ग्रह', 'शुक्र ग्रह', 'शनि के वलय'],
    optionsEn: ['The Sun and Solar Corona', 'Mars atmosphere', 'Venus surface', 'Saturn rings'],
    correctOptionIndex: 0,
    explanationHi: 'इसरो का आदित्य-L1 मिशन पृथ्वी-सूर्य के लग्रांज बिंदु L1 (15 लाख किमी दूर) से सूर्य की गतिविधियों का सतत अध्ययन करता है।',
    explanationEn: 'Positioned around the Sun-Earth Lagrange point L1, Aditya-L1 continuously observes solar flares and corona.'
  },
  {
    questionHi: '"उत्तर प्रदेश दिवस" (UP Diwas) प्रत्येक वर्ष किस तिथि को मनाया जाता है?',
    questionEn: 'Uttar Pradesh Foundation Day (UP Diwas) is celebrated every year on which date?',
    optionsHi: ['24 जनवरी', '1 नवंबर', '26 जनवरी', '15 अगस्त'],
    optionsEn: ['24 January', '1 November', '26 January', '15 August'],
    correctOptionIndex: 0,
    explanationHi: '24 जनवरी 1950 को यूनाइटेड प्रोविंसेस का नाम बदलकर "उत्तर प्रदेश" रखा गया था।',
    explanationEn: 'On 24 January 1950, the United Provinces was officially renamed Uttar Pradesh.'
  },
  {
    questionHi: 'भारत की पहली बुलेट ट्रेन परियोजना (अहमदाबाद–मुंबई) किस देश के तकनीकी सहयोग से निर्मित की जा रही है?',
    questionEn: 'India’s first high-speed bullet train corridor (Mumbai–Ahmedabad) is being built with technical assistance from which country?',
    optionsHi: ['जापान (Shinkansen तकनीक)', 'फ्रांस', 'जर्मनी', 'रूस'],
    optionsEn: ['Japan (Shinkansen technology)', 'France', 'Germany', 'Russia'],
    correctOptionIndex: 0,
    explanationHi: 'जापान की अंतर्राष्ट्रीय सहयोग एजेंसी (JICA) व शिनकानसेन तकनीक के सहयोग से NHSRCL द्वारा यह परियोजना बनाई जा रही है।',
    explanationEn: 'Japan’s Shinkansen system and JICA funding power the Mumbai–Ahmedabad High-Speed Rail corridor.'
  },
  {
    questionHi: 'केंद्रीय हिंदी संस्थान (Kendriya Hindi Sansthan) का मुख्यालय उत्तर प्रदेश के किस शहर में स्थित है?',
    questionEn: 'In which city of Uttar Pradesh is the headquarters of Kendriya Hindi Sansthan located?',
    optionsHi: ['आगरा', 'वाराणसी', 'प्रयागराज', 'मेरठ'],
    optionsEn: ['Agra', 'Varanasi', 'Prayagraj', 'Meerut'],
    correctOptionIndex: 0,
    explanationHi: 'केंद्रीय हिंदी संस्थान की स्थापना 1961 में हुई थी और इसका मुख्यालय आगरा (उत्तर प्रदेश) में स्थित है।',
    explanationEn: 'Kendriya Hindi Sansthan (Central Institute of Hindi), founded in 1961, is headquartered in Agra.'
  },
  {
    questionHi: 'विश्व स्वास्थ्य संगठन (WHO) का मुख्यालय कहाँ स्थित है?',
    questionEn: 'Where is the headquarters of the World Health Organization (WHO) located?',
    optionsHi: ['जिनेवा (स्विट्जरलैंड)', 'पेरिस (फ्रांस)', 'न्यूयॉर्क (USA)', 'रोम (इटली)'],
    optionsEn: ['Geneva (Switzerland)', 'Paris (France)', 'New York (USA)', 'Rome (Italy)'],
    correctOptionIndex: 0,
    explanationHi: 'WHO की स्थापना 7 अप्रैल 1948 को हुई थी और इसका मुख्यालय जिनेवा में है; 7 अप्रैल को विश्व स्वास्थ्य दिवस मनाया जाता है।',
    explanationEn: 'WHO was founded on 7 April 1948 in Geneva; 7 April is observed as World Health Day.'
  },
  {
    questionHi: 'भारत के वर्तमान संविधान में कितनी आधिकारिक अनुसूचियाँ (Schedules) हैं?',
    questionEn: 'How many Schedules are currently present in the Constitution of India?',
    optionsHi: ['12 अनुसूचियाँ', '8 अनुसूचियाँ', '10 अनुसूचियाँ', '14 अनुसूचियाँ'],
    optionsEn: ['12 Schedules', '8 Schedules', '10 Schedules', '14 Schedules'],
    correctOptionIndex: 0,
    explanationHi: 'मूल संविधान में 8 अनुसूचियाँ थीं; प्रथम, 52वें, 73वें व 74वें संशोधन के बाद अब कुल 12 अनुसूचियाँ हैं।',
    explanationEn: 'Originally 8 Schedules existed in 1950; subsequent amendments expanded the total to 12 Schedules.'
  },
  {
    questionHi: 'उत्तर प्रदेश की पहली महिला राज्यपाल (और भारत के किसी भी राज्य की पहली महिला राज्यपाल) कौन थीं?',
    questionEn: 'Who was the first woman Governor of Uttar Pradesh (and independent India)?',
    optionsHi: ['सरोजिनी नायडू', 'सुचेता कृपलानी', 'विजयलक्ष्मी पंडित', 'आनंदीबेन पटेल'],
    optionsEn: ['Sarojini Naidu', 'Sucheta Kripalani', 'Vijayalakshmi Pandit', 'Anandiben Patel'],
    correctOptionIndex: 0,
    explanationHi: 'सरोजिनी नायडू 1947–49 तक यूपी की पहली महिला राज्यपाल रहीं, जबकि सुचेता कृपलानी देश की पहली महिला मुख्यमंत्री बनीं।',
    explanationEn: 'Sarojini Naidu served as India’s first woman Governor (UP, 1947), and Sucheta Kripalani was India’s first woman CM.'
  },
  {
    questionHi: 'अर्जुन पुरस्कार (Arjuna Award) एवं मेजर ध्यानचंद खेल रत्न पुरस्कार किस क्षेत्र में दिए जाते हैं?',
    questionEn: 'Arjuna Award and Major Dhyan Chand Khel Ratna Award recognize outstanding achievement in which domain?',
    optionsHi: ['खेलकूद (Sports & Games)', 'पत्रकारिता', 'संगीत', 'वास्तुकला'],
    optionsEn: ['Sports & Games', 'Journalism', 'Classical Music', 'Architecture'],
    correctOptionIndex: 0,
    explanationHi: '29 अगस्त को मेजर ध्यानचंद की जयंती पर राष्ट्रीय खेल दिवस मनाया जाता है और खेल पुरस्कार प्रदान किए जाते हैं।',
    explanationEn: 'India’s National Sports Awards are conferred annually around National Sports Day on 29 August.'
  },
  {
    questionHi: '"एक जिला एक उत्पाद" (ODOP) योजना के अंतर्गत उत्तर प्रदेश के किस जिले को "ताला उद्योग" के लिए चुना गया है?',
    questionEn: 'Under UP’s "One District One Product" (ODOP) scheme, which city is famous for locks and hardware?',
    optionsHi: ['अलीगढ़', 'सहारनपुर', 'गोरखपुर', 'मिर्जापुर'],
    optionsEn: ['Aligarh', 'Saharanpur', 'Gorakhpur', 'Mirzapur'],
    correctOptionIndex: 0,
    explanationHi: 'अलीगढ़ के ताले, सहारनपुर की काष्ठ कला (Woodcraft), गोरखपुर का टेराकोटा और भदोही-मिर्जापुर का कालीन उद्योग प्रसिद्ध है।',
    explanationEn: 'Aligarh is globally known for lock manufacturing, while Gorakhpur specializes in terracotta and Mirzapur in carpets.'
  },
  {
    questionHi: 'माउंट एवरेस्ट पर चढ़ने वाली पहली भारतीय महिला और विश्व की पहली दिव्यांग महिला पर्वतारोही क्रमशः कौन हैं?',
    questionEn: 'Who were the first Indian woman and the world’s first female amputee to summit Mount Everest respectively?',
    optionsHi: ['बछेंद्री पाल एवं अरुणिमा सिन्हा', 'संतोष यादव एवं बछेंद्री पाल', 'प्रेमलता अग्रवाल एवं मालावत पूर्णा', 'अरुणिमा सिन्हा एवं संतोष यादव'],
    optionsEn: ['Bachendri Pal & Arunima Sinha', 'Santosh Yadav & Bachendri Pal', 'Premlata Agarwal & Malavath Purna', 'Arunima Sinha & Santosh Yadav'],
    correctOptionIndex: 0,
    explanationHi: 'बछेंद्री पाल ने 1984 में और उत्तर प्रदेश के अंबेडकरनगर की अरुणिमा सिन्हा ने 2013 में एवरेस्ट फतह किया।',
    explanationEn: 'Bachendri Pal summited in 1984; UP-born Arunima Sinha became the first female amputee on Everest in 2013.'
  },
  {
    questionHi: 'विटामिन C का रासायनिक नाम क्या है जिसकी कमी से स्कर्वी रोग होता है?',
    questionEn: 'What is the chemical name of Vitamin C, whose deficiency causes Scurvy?',
    optionsHi: ['एस्कॉर्बिक अम्ल (Ascorbic Acid)', 'रेटिनॉल', 'थायमीन', 'कैल्सिफेरॉल'],
    optionsEn: ['Ascorbic Acid', 'Retinol', 'Thiamine', 'Calciferol'],
    correctOptionIndex: 0,
    explanationHi: 'विटामिन C (एस्कॉर्बिक अम्ल) खट्टे फलों व आंवला में प्रचुर मात्रा में पाया जाता है और मसूड़ों की मजबूती के लिए आवश्यक है।',
    explanationEn: 'Ascorbic Acid (Vitamin C) supports collagen synthesis and immunity; deficiency leads to bleeding gums (Scurvy).'
  },
  {
    questionHi: 'ओजोन परत (Ozone Layer) वायुमंडल की किस परत में पाई जाती है जो पराबैंगनी किरणों को रोकती है?',
    questionEn: 'In which layer of Earth’s atmosphere is the protective Ozone Layer concentrated?',
    optionsHi: ['समताप मंडल (Stratosphere)', 'क्षोभ मंडल', 'मध्य मंडल', 'आयन मंडल'],
    optionsEn: ['Stratosphere', 'Troposphere', 'Mesosphere', 'Ionosphere'],
    correctOptionIndex: 0,
    explanationHi: 'समताप मंडल (लगभग 15–35 किमी ऊँचाई) में ओजोन गैस सूर्य की हानिकारक UV किरणों को अवशोषित करती है; 16 सितंबर को ओजोन दिवस मनाया जाता है।',
    explanationEn: 'The Stratosphere houses the ozone shield blocking UV-B rays; 16 September is World Ozone Day.'
  },
  {
    questionHi: 'भारत में "मध्याह्न भोजन योजना" (Mid-Day Meal Scheme) का नया नाम क्या कर दिया गया है?',
    questionEn: 'What is the revised official name of the Mid-Day Meal Scheme in India?',
    optionsHi: ['पीएम पोषण योजना (PM POSHAN)', 'सर्व शिक्षा आहार योजना', 'बाल अमृत मिशन', 'आंगनवाड़ी पोषण मिशन'],
    optionsEn: ['PM POSHAN (Pradhan Mantri Poshan Shakti Nirman)', 'Sarva Shiksha Meal Scheme', 'Bal Amrit Mission', 'Anganwadi Nutrition Scheme'],
    correctOptionIndex: 0,
    explanationHi: 'सितंबर 2021 में केंद्रीय मंत्रिमंडल ने मिड-डे मील योजना का नाम बदलकर "पीएम पोषण शक्ति निर्माण" (PM POSHAN) किया।',
    explanationEn: 'Launched in 2021 for 2021–26, PM POSHAN provides hot cooked meals to primary and upper primary students.'
  },
  {
    questionHi: 'प्रसिद्ध "सत्यमेव जयते" वाक्य भारत के राष्ट्रीय प्रतीक के नीचे अंकित है, यह किस उपनिषद से लिया गया है?',
    questionEn: 'From which ancient Upanishad is the national motto "Satyameva Jayate" derived?',
    optionsHi: ['मुण्डकोपनिषद (Mundaka Upanishad)', 'कठोपनिषद', 'छांदोग्य उपनिषद', 'बृहदारण्यक उपनिषद'],
    optionsEn: ['Mundaka Upanishad', 'Katha Upanishad', 'Chandogya Upanishad', 'Brihadaranyaka Upanishad'],
    correctOptionIndex: 0,
    explanationHi: 'सारनाथ के अशोक स्तंभ से लिए गए राष्ट्रीय चिह्न के नीचे देवनागरी में "सत्यमेव जयते" मुण्डकोपनिषद से उद्धृत है।',
    explanationEn: '"Truth Alone Triumphs" (Satyameva Jayate) is an excerpt from the Mundaka Upanishad.'
  },
  {
    questionHi: 'उत्तर प्रदेश में "स्कूल चलो अभियान" मुख्य रूप से किस उद्देश्य के लिए चलाया जाता है?',
    questionEn: 'What is the core objective of Uttar Pradesh’s annual "School Chalo Abhiyan"?',
    optionsHi: ['प्राथमिक व उच्च प्राथमिक विद्यालयों में शत-प्रतिशत नामांकन एवं ड्रॉप-आउट रोकना', 'केवल कॉलेज प्रवेश परीक्षा', 'निजी कोचिंग अनुदान', 'ऑनलाइन गेमिंग प्रतियोगिता'],
    optionsEn: ['Achieving 100% school enrollment and zero drop-out in basic schools', 'College entrance prep', 'Coaching subsidies', 'Gaming contests'],
    correctOptionIndex: 0,
    explanationHi: 'यूपी सरकार का स्कूल चलो अभियान 6-14 वर्ष के हर बच्चे का परिषदीय स्कूलों में नामांकन सुनिश्चित करने हेतु चलाया जाता है।',
    explanationEn: 'School Chalo Abhiyan conducts door-to-door drives across UP districts to enroll every child aged 6–14.'
  },
  {
    questionHi: 'अंतर्राष्ट्रीय न्यायालय (International Court of Justice - ICJ) का मुख्यालय किस शहर में स्थित है?',
    questionEn: 'Where is the permanent seat of the International Court of Justice (ICJ) located?',
    optionsHi: ['द हेग (नीदरलैंड)', 'वियना (ऑस्ट्रिया)', 'ब्रुसेल्स (बेल्जियम)', 'लंदन (ब्रिटेन)'],
    optionsEn: ['The Hague (Netherlands)', 'Vienna (Austria)', 'Brussels (Belgium)', 'London (UK)'],
    correctOptionIndex: 0,
    explanationHi: 'संयुक्त राष्ट्र के प्रमुख न्यायिक अंग ICJ का मुख्यालय पीस पैलेस, द हेग (नीदरलैंड) में है, जिसमें 15 न्यायाधीश होते हैं।',
    explanationEn: 'The ICJ sits at the Peace Palace in The Hague, Netherlands, comprising 15 judges elected for 9-year terms.'
  },
  {
    questionHi: 'गौतम बुद्ध ने अपना प्रथम उपदेश (धर्मचक्रप्रवर्तन) उत्तर प्रदेश के किस स्थान पर दिया था?',
    questionEn: 'At which site in Uttar Pradesh did Gautama Buddha deliver his first sermon (Dharmachakrapravartana)?',
    optionsHi: ['सारनाथ (वाराणसी)', 'कुशीनगर', 'कपिलवस्तु', 'श्रावस्ती'],
    optionsEn: ['Sarnath (near Varanasi)', 'Kushinagar', 'Kapilavastu', 'Shravasti'],
    correctOptionIndex: 0,
    explanationHi: 'सारनाथ में बुद्ध ने पांच संन्यासियों को पहला उपदेश दिया, जबकि कुशीनगर में उन्हें महापरिनिर्वाण प्राप्त हुआ।',
    explanationEn: 'Buddha preached his first sermon at Deer Park, Sarnath, and attained Mahaparinirvana at Kushinagar.'
  },
  {
    questionHi: 'भारत में "यूनिफाइड पेमेंट्स इंटरफेस" (UPI) किस संस्था द्वारा विकसित एवं संचालित किया जाता है?',
    questionEn: 'Which organization developed and operates India’s Unified Payments Interface (UPI)?',
    optionsHi: ['NPCI (भारतीय राष्ट्रीय भुगतान निगम)', 'SEBI', 'IRDAI', 'NABARD'],
    optionsEn: ['NPCI (National Payments Corporation of India)', 'SEBI', 'IRDAI', 'NABARD'],
    correctOptionIndex: 0,
    explanationHi: 'NPCI (स्थापना 2008) ने 2016 में UPI लॉन्च किया, जो भारत का विश्व-प्रसिद्ध त्वरित डिजिटल भुगतान नेटवर्क है।',
    explanationEn: 'NPCI launched UPI in 2016 under RBI and IBA guidance to enable instant inter-bank mobile transfers.'
  },
  {
    questionHi: 'संविधान सभा ने राष्ट्रीय ध्वज "तिरंगा" के वर्तमान स्वरूप को कब अपनाया था?',
    questionEn: 'When did the Constituent Assembly adopt the Tricolour as the National Flag of India?',
    optionsHi: ['22 जुलाई 1947', '15 अगस्त 1947', '26 जनवरी 1950', '24 जनवरी 1950'],
    optionsEn: ['22 July 1947', '15 August 1947', '26 January 1950', '24 January 1950'],
    correctOptionIndex: 0,
    explanationHi: 'पिंगली वेंकैया द्वारा डिजाइन किए गए तिरंगे (3:2 अनुपात, 24 तीलियों वाला अशोक चक्र) को 22 जुलाई 1947 को अपनाया गया।',
    explanationEn: 'Designed by Pingali Venkayya, the National Flag (3:2 ratio with 24-spoke Ashoka Chakra) was adopted on 22 July 1947.'
  },
];

export const TEACHING_SKILLS_POOL: Omit<CuratedTemplate, 'subject'>[] = [
  {
    questionHi: 'शिक्षण कौशल के अंतर्गत "सूक्ष्म शिक्षण" (Micro-Teaching) के भारतीय प्रतिमान (NCERT) की कुल अवधि कितनी होती है?',
    questionEn: 'Under the NCERT Indian model of Micro-Teaching, what is the standard total cycle duration?',
    optionsHi: ['36 मिनट (6+6+12+6+6)', '20 मिनट', '45 मिनट', '60 मिनट'],
    optionsEn: ['36 minutes (6+6+12+6+6)', '20 minutes', '45 minutes', '60 minutes'],
    correctOptionIndex: 0,
    explanationHi: 'NCERT मॉडल के 36 मिनट: शिक्षण (6), प्रतिपुष्टि (6), पुनः पाठ योजना (12), पुनः शिक्षण (6), पुनः प्रतिपुष्टि (6) मिनट।',
    explanationEn: 'NCERT’s 36-minute micro-teaching cycle splits into Teach (6), Feedback (6), Re-plan (12), Re-teach (6), Re-feedback (6).'
  },
  {
    questionHi: '"शिक्षण एक त्रिध्रुवी प्रक्रिया है" — जॉन डीवी (John Dewey) के अनुसार इसके तीन ध्रुव कौन से हैं?',
    questionEn: 'According to John Dewey’s "Tri-polar Process" of education, which are the three poles?',
    optionsHi: ['शिक्षक, शिक्षार्थी और पाठ्यक्रम/समाज', 'माता, पिता और प्रधानाचार्य', 'पुस्तक, श्यामपट्ट और परीक्षा', 'सरकार, बोर्ड और विद्यालय'],
    optionsEn: ['Teacher, Learner, and Curriculum / Social Environment', 'Mother, Father, and Principal', 'Textbook, Blackboard, and Exam', 'Government, Board, and School'],
    correctOptionIndex: 0,
    explanationHi: 'एडम्स ने शिक्षा को द्विध्रुवी (शिक्षक-छात्र) माना, जबकि जॉन डीवी ने इसमें पाठ्यक्रम/सामाजिक परिवेश जोड़कर त्रिध्रुवी बताया।',
    explanationEn: 'While Sir John Adams called education bi-polar, John Dewey added curriculum/social context as the third pole.'
  },
  {
    questionHi: '"ब्लूम की टैक्सोनॉमी" (Bloom’s Taxonomy - 1956) के संज्ञानात्मक पक्ष के स्तरों का सही आरोही क्रम क्या है?',
    questionEn: 'What is the correct ascending order of levels in Bloom’s Cognitive Taxonomy (1956)?',
    optionsHi: ['ज्ञान -> बोध -> अनुप्रयोग -> विश्लेषण -> संश्लेषण -> मूल्यांकन', 'मूल्यांकन -> ज्ञान -> बोध -> विश्लेषण', 'अनुप्रयोग -> ज्ञान -> संश्लेषण -> बोध', 'रटना -> लिखना -> पढ़ना -> पास होना'],
    optionsEn: ['Knowledge -> Comprehension -> Application -> Analysis -> Synthesis -> Evaluation', 'Evaluation -> Knowledge -> Analysis', 'Application -> Knowledge -> Synthesis', 'Memorize -> Write -> Read -> Pass'],
    correctOptionIndex: 0,
    explanationHi: 'बेंजामिन ब्लूम ने संज्ञानात्मक उद्देश्यों को निम्न से उच्च चिंतन स्तर के 6 सोपानों में बांटा (2001 में एंडरसन-क्रैथवहोल ने शीर्ष पर Creating रखा)।',
    explanationEn: 'Bloom’s original hierarchy progresses from Knowledge recall up to Synthesis and Evaluation.'
  },
  {
    questionHi: 'जीवन कौशल शिक्षा (Life Skills) के संदर्भ में व्यावसायिक नैतिकता व कर्तव्यनिष्ठा किस श्रेणी में आते हैं?',
    questionEn: 'In the Super TET Life Skills curriculum, professional ethics and accountability fall under which focus area?',
    optionsHi: ['व्यावसायिक आचरण एवं नैतिक मूल्य (Professional Ethics & Constitutional Values)', 'केवल खेल कौशल', 'यांत्रिक कौशल', 'वित्तीय सट्टा'],
    optionsEn: ['Professional Conduct, Role Ethics, and Constitutional Values', 'Pure Athletic Skills', 'Mechanical Repairs', 'Financial Speculation'],
    correctOptionIndex: 0,
    explanationHi: 'शिक्षक का अपने विद्यार्थियों, सहकर्मियों और समाज के प्रति ईमानदारी, निष्पक्षता और संवैधानिक मूल्यों का निर्वाह व्यावसायिक आचरण है।',
    explanationEn: 'Teacher ethics encompass impartiality, empathy, constitutional commitment, and role accountability.'
  },
  {
    questionHi: '"ऑपरेशन ब्लैकबोर्ड" (Operation Blackboard - 1987) का मुख्य उद्देश्य क्या था?',
    questionEn: 'What was the primary objective of the 1987 "Operation Blackboard" programme?',
    optionsHi: ['प्राथमिक विद्यालयों में न्यूनतम आवश्यक भौतिक व शिक्षण सामग्री उपलब्ध कराना', 'काले श्यामपट्ट पर प्रतिबंध लगाना', 'केवल उच्च शिक्षा का निजीकरण', 'कंप्यूटर कोडिंग अनिवार्य करना'],
    optionsEn: ['Providing minimum essential facilities and TLMs to all primary schools', 'Banning chalkboards', 'Privatizing universities', 'Mandating coding'],
    correctOptionIndex: 0,
    explanationHi: 'राष्ट्रीय शिक्षा नीति 1986 की अनुशंसा पर 1987 में शुरू ऑपरेशन ब्लैकबोर्ड के तहत कम से कम 2 कमरे, 2 शिक्षक और आवश्यक TLM सुनिश्चित किए गए।',
    explanationEn: 'Stemming from NPE 1986, Operation Blackboard ensured at least two rooms, two teachers, and core TLMs per primary school.'
  },
  {
    questionHi: 'बाल केंद्रित शिक्षण में "ह्यूरिस्टिक विधि" (Heuristic / खोज विधि) के प्रतिपादक कौन हैं?',
    questionEn: 'Who propounded the "Heuristic Method" (Discovery learning) in pedagogy?',
    optionsHi: ['एच.ई. आर्मस्ट्रांग (H.E. Armstrong)', 'किलपैट्रिक (प्रोजेक्ट विधि)', 'मोंटेसरी', 'फ्रोबेल (किंडरगार्टन)'],
    optionsEn: ['Prof. H.E. Armstrong', 'W.H. Kilpatrick (Project Method)', 'Maria Montessori', 'Friedrich Froebel'],
    correctOptionIndex: 0,
    explanationHi: 'ग्रीक शब्द "Heurisco" (मैं खोजता हूँ) से बने इस सिद्धांत में विद्यार्थी स्वयं अन्वेषक की भूमिका में ज्ञान की खोज करता है।',
    explanationEn: 'Derived from Greek "Heurisco" ("I discover"), Armstrong’s Heuristic method puts learners in the role of investigators.'
  },
  {
    questionHi: 'कक्षा प्रबंधन में पुरस्कार और दंड (Reward & Punishment) को जीवन कौशल में किस श्रेणी का अभिप्रेरक माना जाता है?',
    questionEn: 'In classroom management and life skills, how are Rewards and Punishments categorized as motivators?',
    optionsHi: ['बाह्य अभिप्रेरणा (Extrinsic Motivation)', 'आंतरिक अभिप्रेरणा', 'जन्मजात प्रवृत्ति', 'अचेतन मन'],
    optionsEn: ['Extrinsic Motivation', 'Intrinsic Motivation', 'Innate Instinct', 'Unconscious Drive'],
    correctOptionIndex: 0,
    explanationHi: 'पुरस्कार, प्रशंसा और दंड बाहरी कारक हैं जो व्यवहार को प्रभावित करते हैं; जबकि जिज्ञासा व आत्म-संतुष्टि आंतरिक अभिप्रेरणा हैं।',
    explanationEn: 'Rewards and sanctions act as external incentives, whereas curiosity and mastery enjoyment are intrinsic.'
  },
  {
    questionHi: 'निःशुल्क और अनिवार्य बाल शिक्षा का अधिकार अधिनियम (RTE 2009) के अनुसार प्राथमिक विद्यालय में शिक्षक-छात्र अनुपात (PTR) आदर्श रूप से क्या है?',
    questionEn: 'Under the RTE Act 2009, what is the standard Pupil-Teacher Ratio (PTR) at the primary level (Classes 1–5)?',
    optionsHi: ['30:1 (प्रत्येक 30 छात्रों पर 1 शिक्षक)', '50:1', '60:1', '15:1'],
    optionsEn: ['30:1 (1 teacher per 30 pupils)', '50:1', '60:1', '15:1'],
    correctOptionIndex: 0,
    explanationHi: 'RTE 2009 के अनुसार प्राथमिक स्तर पर 30:1 तथा उच्च प्राथमिक (कक्षा 6-8) स्तर पर 35:1 का अनुपात निर्धारित है।',
    explanationEn: 'RTE Act 2009 prescribes 30:1 for primary (Classes 1–5) and 35:1 for upper primary (Classes 6–8).'
  },
  {
    questionHi: 'संवैधानिक मूल्यों के अंतर्गत प्रस्तावना (Preamble) में उल्लिखित मुख्य मूल्य कौन से हैं जिन्हें विद्यालयों में विकसित किया जाना चाहिए?',
    questionEn: 'Which core constitutional values from the Indian Preamble should be nurtured in school life skills?',
    optionsHi: ['न्याय, स्वतंत्रता, समानता एवं बंधुत्व', 'एकाधिकार और वर्गभेद', 'केवल प्रतियोगिता और दंड', 'क्षेत्रवाद और संकीर्णता'],
    optionsEn: ['Justice, Liberty, Equality, and Fraternity', 'Monopoly and Hierarchy', 'Aggressive Competition', 'Regional Exclusion'],
    correctOptionIndex: 0,
    explanationHi: 'संविधान की उद्देशिका सामाजिक-आर्थिक-राजनीतिक न्याय, विचार-अभिव्यक्ति की स्वतंत्रता, समानता व बंधुत्व के मूल्य सिखाती है।',
    explanationEn: 'Justice, Liberty, Equality, and Fraternity form the bedrock of constitutional citizenship education.'
  },
  {
    questionHi: 'अभिक्रमित अनुदेशन (Programmed Instruction) के मुख्य प्रवर्तक कौन हैं?',
    questionEn: 'Who is considered the pioneer of Linear Programmed Instruction?',
    optionsHi: ['बी.एफ. स्किनर (B.F. Skinner)', 'पावलव', 'थॉर्नडाइक', 'कोहलर'],
    optionsEn: ['B.F. Skinner', 'Ivan Pavlov', 'E.L. Thorndike', 'Wolfgang Kohler'],
    correctOptionIndex: 0,
    explanationHi: 'सक्रिय अनुबंधन सिद्धांत पर आधारित रेखीय अभिक्रमित अनुदेशन स्किनर ने दिया, जबकि शाखीय अनुदेशन नॉर्मन क्राउडर ने दिया।',
    explanationEn: 'B.F. Skinner developed Linear Programmed Instruction based on operant conditioning and immediate reinforcement.'
  },
  {
    questionHi: 'बुनियादी शिक्षा प्रणाली (वर्धा शिक्षा योजना - 1937) किसके द्वारा प्रस्तुत की गई थी?',
    questionEn: 'Who proposed the Basic Education System (Wardha Scheme / Nai Talim - 1937)?',
    optionsHi: ['महात्मा गांधी', 'रवींद्रनाथ टैगोर', 'स्वामी विवेकानंद', 'गोपाल कृष्ण गोखले'],
    optionsEn: ['Mahatma Gandhi', 'Rabindranath Tagore', 'Swami Vivekananda', 'Gopal Krishna Gokhale'],
    correctOptionIndex: 0,
    explanationHi: 'गांधीजी ने 1937 के वर्धा सम्मेलन में हस्तकौशल आधारित, मातृभाषा माध्यम व निःशुल्क 7-14 वर्ष शिक्षा (नई तालीम) का विचार दिया; जाकिर हुसैन समिति ने पाठ्यक्रम बनाया।',
    explanationEn: 'Mahatma Gandhi proposed Nai Talim in 1937 integrating productive craft with holistic 3H (Head, Heart, Hand) learning.'
  },
  {
    questionHi: 'शिक्षण की "ब्रेल लिपि" (Braille Script), जिसका आविष्कार लुई ब्रेल ने किया, कितने बिंदुओं (Dots) पर आधारित है?',
    questionEn: 'How many raised dots form the standard cell of the Braille Script used for visually impaired learners?',
    optionsHi: ['6 बिंदु (6 Dots)', '8 बिंदु', '4 बिंदु', '10 बिंदु'],
    optionsEn: ['6 Dots', '8 Dots', '4 Dots', '10 Dots'],
    correctOptionIndex: 0,
    explanationHi: 'दृष्टिबाधित विद्यार्थियों के पठन-लेखन हेतु लुई ब्रेल द्वारा विकसित लिपि 6 उभरे हुए बिंदुओं के पैटर्न (3×2 ग्रिड) पर आधारित है।',
    explanationEn: 'Standard Braille encodes letters and symbols using a 6-dot tactile matrix (two columns of three dots).'
  },
  {
    questionHi: '"शिक्षक की भूमिका एक सुविधादाता (Facilitator) की है, न कि तानाशाह की" — यह किस दस्तावेज का प्रमुख संदेश है?',
    questionEn: 'Which national policy document emphasizes that a teacher acts as a "Facilitator" in knowledge construction?',
    optionsHi: ['राष्ट्रीय पाठ्यचर्या की रूपरेखा (NCF 2005)', 'मैकाले मिनट 1835', 'वुड का घोषणा पत्र 1854', 'हंटर आयोग 1882'],
    optionsEn: ['National Curriculum Framework (NCF 2005)', 'Macaulay’s Minute 1835', 'Wood’s Despatch 1854', 'Hunter Commission 1882'],
    correctOptionIndex: 0,
    explanationHi: 'NCF 2005 रचनात्मकता और बाल-केंद्रित सीखने पर बल देता है जहाँ शिक्षक ज्ञान थोपने के बजाय सीखने में सुगमकर्ता होता है।',
    explanationEn: 'NCF 2005 embraces constructivism, positioning teachers as co-learners and facilitators rather than transmitters.'
  },
  {
    questionHi: '"निदानात्मक परीक्षण" (Diagnostic Test) करने के तुरंत बाद शिक्षक को क्या करना चाहिए?',
    questionEn: 'What pedagogical step immediately follows a Diagnostic Test in classroom teaching?',
    optionsHi: ['उपचारात्मक शिक्षण (Remedial Teaching)', 'छात्र को विद्यालय से निकालना', 'वार्षिक परीक्षा घोषित करना', 'अभिभावकों को दंडित करना'],
    optionsEn: ['Remedial Teaching', 'Expelling the student', 'Declaring annual promotion', 'Penalizing parents'],
    correctOptionIndex: 0,
    explanationHi: 'निदानात्मक परीक्षण द्वारा छात्र की सीखने संबंधी कठिनाइयों/त्रुटियों का पता लगाया जाता है और फिर उपचारात्मक शिक्षण से उन्हें दूर किया जाता है।',
    explanationEn: 'Diagnosis pinpoints exact learning gaps, allowing targeted Remedial Teaching to close them.'
  },
  {
    questionHi: 'शैक्षिक मूल्यांकन में "रचनात्मक आकलन" (Formative Assessment - FA) कब किया जाता है?',
    questionEn: 'When is Formative Assessment (Assessment FOR Learning) conducted during instruction?',
    optionsHi: ['शिक्षण-अधिगम प्रक्रिया के दौरान निरंतर', 'केवल सत्र के अंत में', 'प्रवेश के पाँच वर्ष बाद', 'विद्यालय छोड़ते समय'],
    optionsEn: ['Continuously during the ongoing teaching-learning process', 'Strictly after final exams', 'Five years after enrollment', 'Only at school leaving'],
    correctOptionIndex: 0,
    explanationHi: 'रचनात्मक आकलन (अधिगम के लिए आकलन) कक्षा के दौरान निरंतर फीडबैक देने व शिक्षण विधि सुधारने हेतु किया जाता है।',
    explanationEn: 'Formative assessment provides real-time feedback during lessons so both teachers and learners can adjust.'
  },
  {
    questionHi: 'भारतीय पुनर्वास परिषद (RCI - Rehabilitation Council of India) किस शिक्षा क्षेत्र का नियमन करती है?',
    questionEn: 'The Rehabilitation Council of India (RCI) regulates teacher training and standards in which domain?',
    optionsHi: ['विशेष एवं समावेशी शिक्षा (दिव्यांग बच्चों की शिक्षा)', 'तकनीकी इंजीनियरिंग शिक्षा', 'चिकित्सा शल्य क्रिया', 'कृषि अनुसंधान'],
    optionsEn: ['Special & Inclusive Education for Children with Disabilities', 'Mechanical Engineering', 'Surgical Medicine', 'Agricultural Research'],
    correctOptionIndex: 0,
    explanationHi: 'RCI अधिनियम 1992 के तहत दिव्यांग बच्चों के विशेष शिक्षकों के प्रशिक्षण व गुणवत्ता का नियमन किया जाता है।',
    explanationEn: 'RCI governs special education diplomas/degrees and certifies professionals working with CWSN.'
  },
  {
    questionHi: 'प्रभावी संप्रेषण (Effective Communication) में निम्नलिखित में से कौन सा प्रमुख अवरोध (Barrier) है?',
    questionEn: 'Which of the following acts as a major barrier to effective classroom communication?',
    optionsHi: ['अस्पष्ट शब्दावली, शोर और पूर्वाग्रह', 'आई कॉन्टैक्ट (आँखों का संपर्क)', 'सरल मातृभाषा का प्रयोग', 'सक्रिय श्रवण'],
    optionsEn: ['Semantic jargon, ambient noise, and preconceived bias', 'Maintaining eye contact', 'Use of clear mother tongue', 'Active listening'],
    correctOptionIndex: 0,
    explanationHi: 'कक्षा में कठिन शब्दावली, भौतिक शोर, थकान और पूर्वाग्रह शिक्षक-छात्र संवाद को बाधित करते हैं।',
    explanationEn: 'Physical noise, jargon overload, and emotional prejudice distort message decoding in classrooms.'
  },
  {
    questionHi: 'कक्षा में "मस्तिष्क उद्वेलन" (Brainstorming) तकनीक का मुख्य लाभ क्या है?',
    questionEn: 'What is the main pedagogical benefit of using "Brainstorming" (Alex Osborn) in class?',
    optionsHi: ['अपसारी चिंतन (Divergent Thinking) व सृजनात्मक विचारों का विकास', 'केवल एक रटा हुआ उत्तर निकलवाना', 'कक्षा को पूर्णतः शांत कराना', 'हस्तलेख सुधारना'],
    optionsEn: ['Stimulating divergent thinking and creative idea generation', 'Enforcing a single memorized answer', 'Silencing discussion', 'Practicing cursive handwriting'],
    correctOptionIndex: 0,
    explanationHi: 'एलेक्स ऑसबॉर्न की ब्रेनस्टॉर्मिंग विधि में बिना आलोचना के छात्र स्वतंत्र रूप से अनेक नवीन विचार प्रस्तुत करते हैं।',
    explanationEn: 'Osborn’s brainstorming encourages non-judgmental, rapid generation of diverse creative ideas.'
  },
  {
    questionHi: 'NEP 2020 के अंतर्गत नई विद्यालयी पाठ्यक्रम संरचना "5 + 3 + 3 + 4" में प्रथम 5 वर्षों (Foundational Stage) में क्या शामिल है?',
    questionEn: 'In NEP 2020’s "5+3+3+4" curricular structure, what does the initial 5-year Foundational Stage comprise?',
    optionsHi: ['3 वर्ष आंगनवाड़ी/प्री-स्कूल + कक्षा 1 और 2', 'कक्षा 1 से 5 तक', 'कक्षा 3 से 7 तक', 'केवल कक्षा 5 से पहले की परीक्षा'],
    optionsEn: ['3 years of Anganwadi/Pre-school + Grades 1 and 2', 'Grades 1 to 5 only', 'Grades 3 to 7', 'Pre-board exams'],
    correctOptionIndex: 0,
    explanationHi: 'Foundational Stage (आयु 3-8 वर्ष) में 3 वर्ष बालवाटिका/प्री-स्कूल और कक्षा 1 व 2 शामिल हैं जहाँ खेल-आधारित शिक्षा दी जाती है।',
    explanationEn: 'Covering ages 3–8, the Foundational Stage combines 3 years of Balvatika/Preschool with Grades 1 and 2.'
  },
  {
    questionHi: 'तनाव प्रबंधन (Stress Management) और संवेगात्मक बुद्धि (Emotional Intelligence) के विचार को लोकप्रिय किसने बनाया?',
    questionEn: 'Who popularized the concept of Emotional Intelligence (EQ) critical to teacher life skills and stress management?',
    optionsHi: ['डेनियल गोलमैन (Daniel Goleman)', 'अल्फ्रेड बिने', 'स्पीयरमैन', 'थर्स्टन'],
    optionsEn: ['Daniel Goleman', 'Alfred Binet', 'Charles Spearman', 'L.L. Thurstone'],
    correctOptionIndex: 0,
    explanationHi: 'डेनियल गोलमैन (1995) ने बताया कि स्व-जागरूकता, स्व-नियमन, अभिप्रेरणा, सहानुभूति व सामाजिक कौशल जीवन सफलता में IQ से भी महत्वपूर्ण हैं।',
    explanationEn: 'Daniel Goleman highlighted self-awareness, self-regulation, empathy, and social skills as core EQ pillars.'
  },
  {
    questionHi: 'नेड फ्लैंडर्स (Ned Flanders) की अंतःक्रिया विश्लेषण प्रणाली (FIACS) में कक्षा संवाद को कितने वर्गों में बाँटा गया है?',
    questionEn: 'How many interaction categories are included in Ned Flanders’ Interaction Analysis Category System (FIACS)?',
    optionsHi: ['10 वर्ग (7 शिक्षक कथन, 2 छात्र कथन, 1 मौन/भ्रम)', '5 वर्ग', '12 वर्ग', '8 वर्ग'],
    optionsEn: ['10 Categories (7 Teacher talk, 2 Pupil talk, 1 Silence/Confusion)', '5 Categories', '12 Categories', '8 Categories'],
    correctOptionIndex: 0,
    explanationHi: 'फ्लैंडर्स के 10×10 मैट्रिक्स अवलोकन प्रणाली में 1–7 शिक्षक वार्ता (अप्रत्यक्ष/प्रत्यक्ष), 8–9 छात्र वार्ता और 10 मौन/अव्यवस्था को दर्शाते हैं।',
    explanationEn: 'FIACS encodes classroom verbal behavior every 3 seconds across 10 standardized categories.'
  },
  {
    questionHi: 'हरबर्ट की पंचपदीय पाठ योजना प्रणाली (Herbartian Five Steps of Lesson Planning) का सही क्रम क्या है?',
    questionEn: 'What is the accurate sequence of Herbart’s Five-Step Lesson Planning approach?',
    optionsHi: ['प्रस्तावना/तैयारी -> प्रस्तुतीकरण -> तुलना/संबंध -> सामान्यीकरण -> प्रयोग', 'प्रयोग -> प्रस्तुतीकरण -> प्रस्तावना -> मूल्यांकन', 'परीक्षा -> दंड -> अभ्यास -> पुनरावृत्ति', 'परिभाषा -> रटना -> लिखना -> छोड़ना'],
    optionsEn: ['Preparation -> Presentation -> Association/Comparison -> Generalization -> Application', 'Application -> Presentation -> Preparation -> Review', 'Testing -> Penalty -> Drill -> Repeat', 'Definition -> Memorize -> Write -> Finish'],
    correctOptionIndex: 0,
    explanationHi: 'जे.एफ. हरबर्ट के अनुयायियों द्वारा प्रचलित पंचपदी सोपान: तैयारी (प्रस्तावना), प्रस्तुतीकरण, तुलना/संबद्धता, सामान्यीकरण और अनुप्रयोग हैं।',
    explanationEn: 'Herbartian pedagogy proceeds from Preparation and Presentation through Comparison and Generalization to Application.'
  },
  {
    questionHi: 'एडगर डेल के "अनुभव शंकु" (Edgar Dale’s Cone of Experience) के अनुसार सबसे अधिक स्थायी व प्रभावी अधिगम किससे होता है?',
    questionEn: 'According to Edgar Dale’s Cone of Experience, which learning experiences produce the highest retention?',
    optionsHi: ['प्रत्यक्ष उद्देश्यपूर्ण अनुभव एवं स्वयं करके सीखना (Direct Purposeful Experiences)', 'केवल शाब्दिक प्रतीक पढ़ना', 'केवल एक व्याख्यान सुनना', 'केवल ब्लैकबोर्ड चार्ट देखना'],
    optionsEn: ['Direct, Purposeful Experiences (Learning by Doing / Simulations)', 'Reading isolated verbal text', 'Passive lecture listening', 'Viewing still charts alone'],
    correctOptionIndex: 0,
    explanationHi: 'डेल के शंकु के आधार में प्रत्यक्ष हस्तगत अनुभव (Doing the real thing) सबसे मूर्त व प्रभावी होते हैं, जबकि शीर्ष पर शाब्दिक प्रतीक सबसे अमूर्त हैं।',
    explanationEn: 'Dale placed direct purposeful doing at the broad base (most concrete/effective) and abstract text symbols at the apex.'
  },
  {
    questionHi: 'रचनावादी शिक्षण का प्रसिद्ध "5E मॉडल" (Bybee) किन पाँच चरणों का अनुसरण करता है?',
    questionEn: 'Which five instructional phases make up the Constructivist 5E Learning Model (BSCS)?',
    optionsHi: ['Engage -> Explore -> Explain -> Elaborate -> Evaluate', 'Enter -> Memorize -> Write -> Exam -> Exit', 'Explain -> Dictate -> Test -> Grade -> Promote', 'Enroll -> Read -> Copy -> Submit -> Grade'],
    optionsEn: ['Engage -> Explore -> Explain -> Elaborate -> Evaluate', 'Enter -> Memorize -> Write -> Exam -> Exit', 'Explain -> Dictate -> Test -> Grade -> Promote', 'Enroll -> Read -> Copy -> Submit -> Grade'],
    correctOptionIndex: 0,
    explanationHi: '5E रचनावादी पाठ योजना छात्र की जिज्ञासा जगाने (Engage), खोज (Explore), व्याख्या (Explain), विस्तार (Elaborate) व मूल्यांकन (Evaluate) पर आधारित है।',
    explanationEn: 'The 5E model guides learners from Engagement and hands-on Exploration to Explanation, Elaboration, and Evaluation.'
  },
  {
    questionHi: 'शिक्षक द्वारा अपनी ही कक्षा की तात्कालिक व्यावहारिक समस्या का समाधान खोजने हेतु किया जाने वाला शोध क्या कहलाता है?',
    questionEn: 'What type of practitioner research do teachers conduct to solve immediate, everyday classroom challenges?',
    optionsHi: ['क्रियात्मक अनुसंधान (Action Research)', 'मौलिक/शुद्ध सैद्धांतिक शोध (Fundamental Research)', 'ऐतिहासिक अभिलेख शोध', 'जनगणना सर्वेक्षण'],
    optionsEn: ['Action Research', 'Fundamental / Pure Research', 'Archival Historical Research', 'National Census'],
    correctOptionIndex: 0,
    explanationHi: 'स्टीफन एम. कोरे द्वारा शिक्षा में लोकप्रिय Action Research शिक्षक द्वारा स्थानीय कक्षा/विद्यालय सुधार हेतु तुरंत लागू किया जाता है।',
    explanationEn: 'Popularized in education by Stephen Corey, Action Research solves localized classroom problems iteratively.'
  },
  {
    questionHi: 'शिक्षण सूत्र "मूर्त से अमूर्त की ओर" (Concrete to Abstract) किस आयु वर्ग के छात्रों के लिए सर्वाधिक उपयोगी है?',
    questionEn: 'The teaching maxim "Concrete to Abstract" is most critical when teaching?',
    optionsHi: ['प्राथमिक व प्रारंभिक स्तर के विद्यार्थियों को (ठोस वस्तुओं से सिद्धांत की ओर)', 'पीएच.डी. शोधार्थियों को', 'केवल विश्वविद्यालय के व्याख्याताओं को', 'सैन्य प्रशिक्षकों को'],
    optionsEn: ['Primary & elementary students transitioning from tangible objects to mental concepts', 'Doctoral mathematicians', 'University postdocs', 'Corporate auditors'],
    correctOptionIndex: 0,
    explanationHi: 'पियाजे के अनुसार प्राथमिक आयु में मूर्त संक्रियात्मक चिंतन प्रधान होता है, इसलिए कंकड़, ब्लॉक, मॉडल दिखाकर अमूर्त नियम सिखाए जाते हैं।',
    explanationEn: 'Elementary learners reason concretely first; manipulatives bridge physical reality to abstract concepts.'
  },
  {
    questionHi: 'सतत एवं व्यापक मूल्यांकन (CCE) में "व्यापक" (Comprehensive) शब्द का सही आशय क्या है?',
    questionEn: 'In Continuous and Comprehensive Evaluation (CCE), what does the term "Comprehensive" signify?',
    optionsHi: ['शैक्षिक (Scholastic) तथा सह-शैक्षिक (Co-Scholastic — मूल्य, कला, खेल, कौशल) दोनों पक्षों का आकलन', 'केवल वार्षिक लिखित परीक्षा के बड़े प्रश्नपत्र', 'केवल गणित व विज्ञान के अंक', 'केवल उपस्थिति पंजिका'],
    optionsEn: ['Holistic assessment of both Scholastic academics and Co-Scholastic life skills, attitudes, and arts', 'Lengthy annual written exams only', 'Only Maths and Science marks', 'Attendance register totals'],
    correctOptionIndex: 0,
    explanationHi: 'CCE का "सतत" हिस्सा नियमित व निदानात्मक आकलन दर्शाता है, जबकि "व्यापक" भाग बालक के संज्ञानात्मक, भावात्मक व क्रियात्मक तीनों पक्षों को समाहित करता है।',
    explanationEn: 'Comprehensive evaluation covers cognitive academic subjects as well as co-curricular habits, attitudes, and life skills.'
  },
  {
    questionHi: 'विशेष आवश्यकता वाले बच्चों (CWSN) के लिए तैयार की जाने वाली व्यक्तिगत शैक्षणिक योजना का संक्षिप्त रूप क्या है?',
    questionEn: 'What does "IEP" stand for when tailoring instruction for a student with special learning needs?',
    optionsHi: ['Individualized Education Program / Plan', 'Indian Examination Protocol', 'Integrated Enrollment Portal', 'Institutional Evaluation Policy'],
    optionsEn: ['Individualized Education Program (IEP)', 'Indian Examination Protocol', 'Integrated Enrollment Portal', 'Institutional Evaluation Policy'],
    correctOptionIndex: 0,
    explanationHi: 'IEP प्रत्येक दिव्यांग या विशिष्ट आवश्यकता वाले छात्र की वर्तमान क्षमता, लक्ष्यों व सहायक तकनीकों का लिखित रोडमैप होता है।',
    explanationEn: 'An IEP defines personalized goals, accommodations, and support services tailored to a CWSN learner.'
  },
  {
    questionHi: 'प्रभावी पाठ अध्ययन विधि "SQ3R" (रॉबिन्सन) के पाँच सोपानों का सही पूर्ण रूप क्या है?',
    questionEn: 'In Francis Robinson’s classic SQ3R study strategy, what do the five letters stand for?',
    optionsHi: ['Survey, Question, Read, Recite, Review', 'Study, Quiz, Repeat, Recall, Rank', 'Search, Quote, Record, Revise, Rate', 'Scan, Question, Relax, Rest, Read'],
    optionsEn: ['Survey, Question, Read, Recite, Review', 'Study, Quiz, Repeat, Recall, Rank', 'Search, Quote, Record, Revise, Rate', 'Scan, Question, Relax, Rest, Read'],
    correctOptionIndex: 0,
    explanationHi: 'SQ3R (Survey -> Question -> Read -> Recite -> Review) छात्रों की स्वाध्याय व पठन बोध क्षमता बढ़ाने की प्रमाणित तकनीक है।',
    explanationEn: 'SQ3R guides active reading through Survey, Question, Read, Recite, and Review.'
  },
  {
    questionHi: 'कक्षा में प्रश्न पूछने के कौशल (Skill of Probing Questions) का मुख्य उद्देश्य क्या होता है?',
    questionEn: 'What is the primary goal of "Probing Questions" in classroom teaching skills?',
    optionsHi: ['छात्र को उत्तर खोजने, तर्क गहरा करने और स्वयं विश्लेषण करने के लिए संकेत (Prompt) देना', 'गलत उत्तर पर छात्र का उपहास उड़ाना', 'सीधे बिना विचार किए उत्तर बता देना', 'कक्षा में मौन बनाए रखना'],
    optionsEn: ['Prompting learners to think deeper, justify reasoning, and arrive at accurate concepts themselves', 'Embarrassing students after mistakes', 'Giving away answers immediately', 'Enforcing rigid silence'],
    correctOptionIndex: 0,
    explanationHi: 'खोजपूर्ण प्रश्न (Probing) में संकेत देना (Prompting), अधिक सूचना मांगना व पुनः केंद्रीकरण द्वारा उच्च स्तरीय चिंतन जगाया जाता है।',
    explanationEn: 'Probing techniques—prompting, seeking clarification, and refocusing—scaffold deeper critical thought.'
  },
  {
    questionHi: 'विवेचनात्मक चिंतन (Critical Thinking) और समस्या समाधान कौशल विकसित करने के लिए शिक्षक को कक्षा में किसे प्रोत्साहित करना चाहिए?',
    questionEn: 'To nurture Critical Thinking in students, which type of classroom questions should teachers emphasize?',
    optionsHi: ['मुक्त-अंत वाले (Open-ended) व अपसारी प्रश्न ("क्यों" और "कैसे")', 'केवल हाँ/नहीं वाले बंद प्रश्न', 'एक शब्द रटने वाले प्रश्न', 'बिना तर्क वाले आदेश'],
    optionsEn: ['Open-ended and divergent questions asking "Why?" and "What if?"', 'Binary Yes/No recall drills', 'Single-word rote prompts', 'Unquestioned commands'],
    correctOptionIndex: 0,
    explanationHi: 'अपसारी व खुले प्रश्न विद्यार्थियों को बहु-दृष्टिकोण से सोचने, तुलना करने व साक्ष्य आधारित तर्क रखने का अवसर देते हैं।',
    explanationEn: 'Open-ended prompts invite multiple perspectives, evidence evaluation, and independent synthesis.'
  },
  {
    questionHi: 'WHO द्वारा अनुशंसित 10 प्रमुख जीवन कौशलों (Life Skills) में निम्नलिखित में से कौन सा प्रमुख युग्म शामिल है?',
    questionEn: 'Which pair belongs to the WHO’s ten core Life Skills framework taught in teacher training?',
    optionsHi: ['समानुभूति (Empathy) तथा प्रभावी संप्रेषण (Effective Communication)', 'अंधाधुंध रटना तथा अलगाव', 'क्रोध दमन तथा निष्क्रियता', 'केवल यांत्रिक टाइपिंग'],
    optionsEn: ['Empathy and Effective Communication', 'Rote isolation', 'Passive compliance', 'Mechanical typing'],
    correctOptionIndex: 0,
    explanationHi: 'WHO के 10 जीवन कौशल: आत्म-जागरूकता, समानुभूति, विवेचनात्मक चिंतन, सृजनात्मक चिंतन, निर्णय लेना, समस्या समाधान, संप्रेषण, अंतरवैयक्तिक संबंध, भावना व तनाव प्रबंधन।',
    explanationEn: 'WHO’s 10 core life skills unite Empathy, Communication, Critical/Creative thinking, Coping, and Decision-making.'
  },
];

export const COMPUTER_IT_POOL: Omit<CuratedTemplate, 'subject'>[] = [
  {
    questionHi: 'कंप्यूटर में "CPU" का पूर्ण रूप क्या होता है जिसे कंप्यूटर का मस्तिष्क कहा जाता है?',
    questionEn: 'What is the full form of "CPU", often called the brain of the computer?',
    optionsHi: ['Central Processing Unit', 'Computer Personal Unit', 'Control Program Utility', 'Central Power Unit'],
    optionsEn: ['Central Processing Unit', 'Computer Personal Unit', 'Control Program Utility', 'Central Power Unit'],
    correctOptionIndex: 0,
    explanationHi: 'CPU (Central Processing Unit) के तीन मुख्य भाग ALU, Control Unit (CU) और Registers होते हैं।',
    explanationEn: 'CPU executes instructions via the Arithmetic Logic Unit (ALU), Control Unit (CU), and fast registers.'
  },
  {
    questionHi: 'निम्नलिखित में से कौन सी मेमोरी "अस्थायी" (Volatile Memory) है, जो बिजली बंद होने पर डेटा खो देती है?',
    questionEn: 'Which of the following is Volatile Memory whose stored data vanishes when power is switched off?',
    optionsHi: ['RAM (Random Access Memory)', 'ROM (Read Only Memory)', 'Hard Disk (HDD)', 'SSD / Pen Drive'],
    optionsEn: ['RAM (Random Access Memory)', 'ROM (Read Only Memory)', 'Hard Disk Drive', 'SSD / USB Drive'],
    correctOptionIndex: 0,
    explanationHi: 'RAM एक अस्थायी (Volatile) प्राइमरी मेमोरी है, जबकि ROM और SSD स्थायी (Non-volatile) मेमोरी हैं।',
    explanationEn: 'RAM loses its contents on power-off, whereas ROM and secondary drives retain data.'
  },
  {
    questionHi: 'भारत सरकार के शिक्षा मंत्रालय द्वारा शिक्षकों व छात्रों के लिए लॉन्च किया गया "DIKSHA" पोर्टल का पूर्ण रूप क्या है?',
    questionEn: 'What does "DIKSHA" stand for in India’s national digital education infrastructure?',
    optionsHi: ['Digital Infrastructure for Knowledge Sharing', 'Direct Internet Knowledge School Hub', 'District Institute of Knowledge & Science', 'Data Integration for Kids Homework'],
    optionsEn: ['Digital Infrastructure for Knowledge Sharing', 'Direct Internet Knowledge School Hub', 'District Institute of Knowledge & Science', 'Data Integration for Kids'],
    correctOptionIndex: 0,
    explanationHi: 'DIKSHA (NCERT/MoE) शिक्षकों व कक्षा 1-12 विद्यार्थियों के लिए QR-कोड आधारित ई-पुस्तकें, वीडियो व प्रशिक्षण पाठ्यक्रम प्रदान करता है।',
    explanationEn: 'DIKSHA provides multilingual e-content, QR-linked textbooks, and NISHTHA teacher training across India.'
  },
  {
    questionHi: 'इंटरनेट पर किसी वेबसाइट का पता पहचानने के लिए प्रयुक्त "URL" का पूर्ण रूप क्या है?',
    questionEn: 'What is the full form of "URL" used to locate web pages on the Internet?',
    optionsHi: ['Uniform Resource Locator', 'Universal Reference Link', 'Unified Routing Language', 'User Registered Location'],
    optionsEn: ['Uniform Resource Locator', 'Universal Reference Link', 'Unified Routing Language', 'User Registered Location'],
    correctOptionIndex: 0,
    explanationHi: 'URL (Uniform Resource Locator) किसी इंटरनेट संसाधन का विशिष्ट वेब पता होता है (जैसे https://example.com)।',
    explanationEn: 'A URL uniquely identifies the protocol, domain host, and path of a web resource.'
  },
  {
    questionHi: '1 बाइट (1 Byte) में कितने बिट्स (Bits) होते हैं?',
    questionEn: 'How many bits make 1 Byte in digital computing?',
    optionsHi: ['8 Bits', '4 Bits (1 Nibble)', '16 Bits', '1024 Bits'],
    optionsEn: ['8 Bits', '4 Bits (1 Nibble)', '16 Bits', '1024 Bits'],
    correctOptionIndex: 0,
    explanationHi: '1 निबल = 4 बिट्स, 1 बाइट = 8 बिट्स, और 1 किलोबाइट (KB) = 1024 बाइट्स होते हैं।',
    explanationEn: '4 bits equal 1 Nibble, 8 bits equal 1 Byte, and 1024 Bytes form 1 Kilobyte.'
  },
  {
    questionHi: 'शिक्षा मंत्रालय का "SWAYAM" प्लेटफॉर्म किस प्रकार के शिक्षण से जुड़ा है?',
    questionEn: 'The Ministry of Education’s "SWAYAM" platform delivers which category of digital courses?',
    optionsHi: ['MOOCs (Massive Open Online Courses)', 'केवल ऑफलाइन मुद्रित पुस्तकें', 'मोबाइल रिचार्ज सेवा', 'बैंक ऋण पोर्टल'],
    optionsEn: ['MOOCs (Massive Open Online Courses)', 'Offline printed books only', 'Mobile recharge service', 'Banking loans'],
    correctOptionIndex: 0,
    explanationHi: 'SWAYAM (Study Webs of Active-Learning for Young Aspiring Minds) कक्षा 9 से स्नातकोत्तर तक निःशुल्क MOOCs प्रदान करता है।',
    explanationEn: 'SWAYAM hosts free interactive MOOC courses from Grade 9 to post-graduation curated by top Indian faculty.'
  },
  {
    questionHi: 'निम्नलिखित में से कौन सा एक इनपुट डिवाइस (Input Device) नहीं है?',
    questionEn: 'Which of the following hardware devices is NOT an Input Device?',
    optionsHi: ['प्लॉटर / प्रिंटर (Plotter / Printer)', 'स्कैनर (Scanner)', 'माउस (Mouse)', 'जॉयस्टिक (Joystick)'],
    optionsEn: ['Plotter / Printer', 'Scanner', 'Mouse', 'Joystick'],
    correctOptionIndex: 0,
    explanationHi: 'प्रिंटर और प्लॉटर आउटपुट डिवाइस हैं जो सॉफ्ट कॉपी को कागज पर हार्ड कॉपी में बदलते हैं।',
    explanationEn: 'Printers and plotters produce physical hard-copy output; scanners, mice, and joysticks capture input.'
  },
  {
    questionHi: 'कंप्यूटर में "Ctrl + C" और "Ctrl + V" शॉर्टकट कुंजियों का उपयोग क्रमशः किस लिए होता है?',
    questionEn: 'What are the functions of the keyboard shortcuts "Ctrl + C" and "Ctrl + V" respectively?',
    optionsHi: ['कॉपी करना और पेस्ट करना (Copy & Paste)', 'कट करना और सेव करना', 'प्रिंट करना और बंद करना', 'बोल्ड और इटैलिक करना'],
    optionsEn: ['Copy and Paste', 'Cut and Save', 'Print and Close', 'Bold and Italic'],
    correctOptionIndex: 0,
    explanationHi: 'Ctrl+C से चयनित सामग्री क्लिपबोर्ड पर कॉपी होती है और Ctrl+V से उसे वांछित स्थान पर पेस्ट किया जाता है।',
    explanationEn: 'Ctrl+C copies selected data to the clipboard and Ctrl+V pastes it at the cursor.'
  },
  {
    questionHi: 'मोबाइल व इंटरनेट सुरक्षा में "OTP" और "2FA" का उपयोग किस उद्देश्य से किया जाता है?',
    questionEn: 'What is the security purpose of "OTP" and "2FA" in online portals and apps?',
    optionsHi: ['दो-स्तरीय पहचान सत्यापन द्वारा अनधिकृत लॉगिन रोकना', 'इंटरनेट की गति कम करना', 'फ़ाइल का आकार बढ़ाना', 'प्रिंटर से जुड़ना'],
    optionsEn: ['Two-factor identity verification to prevent unauthorized account access', 'Slowing internet speed', 'Enlarging file size', 'Connecting printers'],
    correctOptionIndex: 0,
    explanationHi: 'Two-Factor Authentication (2FA) में पासवर्ड के साथ एक बार प्रयुक्त होने वाला OTP खाते को साइबर हमले से सुरक्षित रखता है।',
    explanationEn: '2FA combines something you know with a dynamic one-time code to protect accounts from phishing.'
  },
  {
    questionHi: 'कंप्यूटर नेटवर्क में "LAN" का पूर्ण रूप क्या है?',
    questionEn: 'In computer networking, what does "LAN" stand for?',
    optionsHi: ['Local Area Network', 'Large Array Network', 'Long Access Node', 'Logical Application Net'],
    optionsEn: ['Local Area Network', 'Large Array Network', 'Long Access Node', 'Logical Application Net'],
    correctOptionIndex: 0,
    explanationHi: 'LAN एक सीमित क्षेत्र (जैसे विद्यालय प्रयोगशाला या कार्यालय भवन) के भीतर कंप्यूटरों को जोड़ने वाला नेटवर्क है।',
    explanationEn: 'A Local Area Network connects devices within a localized perimeter such as a school or office.'
  },
  {
    questionHi: 'ईमेल भेजते समय "BCC" (Blind Carbon Copy) का प्रयोग किस लिए किया जाता है?',
    questionEn: 'Why is the "BCC" field used when sending an email to multiple recipients?',
    optionsHi: ['प्राप्तकर्ताओं के ईमेल पते एक-दूसरे से गुप्त रखने के लिए', 'ईमेल को बिना इंटरनेट भेजने के लिए', 'फ़ॉन्ट बड़ा करने के लिए', 'ईमेल को स्वतः डिलीट करने के लिए'],
    optionsEn: ['To hide recipient email addresses from one another', 'To send offline without internet', 'To enlarge font size', 'To auto-delete messages'],
    correctOptionIndex: 0,
    explanationHi: 'CC में सभी को अन्य प्राप्तकर्ताओं के पते दिखते हैं, जबकि BCC में अन्य पते गोपनीय रहते हैं।',
    explanationEn: 'Unlike CC, BCC keeps the recipient list confidential from all other recipients on the thread.'
  },
  {
    questionHi: 'शिक्षण में "ICT" (Information & Communication Technology) के एकीकरण का सबसे बड़ा लाभ क्या है?',
    questionEn: 'What is the primary pedagogical benefit of integrating ICT in classroom teaching?',
    optionsHi: ['मल्टीमीडिया दृश्य-श्रव्य अनुभव द्वारा कठिन अवधारणाओं को रोचक व सुलभ बनाना', 'शिक्षक को कक्षा से हटा देना', 'बिना सोचे-समझे स्क्रीन देखना', 'पुस्तकालय बंद करना'],
    optionsEn: ['Making abstract concepts engaging and accessible via audio-visual interactivity', 'Replacing teachers completely', 'Passive screen scrolling', 'Closing school libraries'],
    correctOptionIndex: 0,
    explanationHi: 'स्मार्ट बोर्ड, सिमुलेशन और वीडियो के माध्यम से ICT बहु-इंद्रिय अधिगम (Multi-sensory learning) को सशक्त बनाता है।',
    explanationEn: 'ICT enhances multi-sensory comprehension via simulations, interactive quizzes, and visual demonstrations.'
  },
  {
    questionHi: 'कंप्यूटर में "PDF" फाइल प्रारूप का पूरा नाम क्या है जिसे एडोब द्वारा विकसित किया गया?',
    questionEn: 'What does the document format "PDF" stand for?',
    optionsHi: ['Portable Document Format', 'Personal Data File', 'Printed Digital Form', 'Public Disk Folder'],
    optionsEn: ['Portable Document Format', 'Personal Data File', 'Printed Digital Form', 'Public Disk Folder'],
    correctOptionIndex: 0,
    explanationHi: 'PDF (Portable Document Format) हर डिवाइस और ऑपरेटिंग सिस्टम पर समान लेआउट सुरक्षित रखता है।',
    explanationEn: 'PDF preserves fonts, vector graphics, and page layout consistently across every OS and screen.'
  },
  {
    questionHi: 'निम्नलिखित में से कौन सा एक "ऑपरेटिंग सिस्टम" (Operating System) का उदाहरण नहीं है?',
    questionEn: 'Which of the following is NOT an Operating System?',
    optionsHi: ['Microsoft Excel', 'Linux (Ubuntu)', 'Android', 'Windows 11'],
    optionsEn: ['Microsoft Excel', 'Linux (Ubuntu)', 'Android', 'Windows 11'],
    correctOptionIndex: 0,
    explanationHi: 'Microsoft Excel एक स्प्रेडशीट एप्लिकेशन सॉफ्टवेयर है, जबकि Windows, Linux और Android सिस्टम सॉफ्टवेयर (OS) हैं।',
    explanationEn: 'MS Excel is an application software (spreadsheet), whereas Windows, Linux, and Android are operating systems.'
  },
  {
    questionHi: 'ऑनलाइन शिक्षण के लिए भारत सरकार का "SWAYAM PRABHA" क्या है?',
    questionEn: 'What is India’s "SWAYAM PRABHA" educational initiative?',
    optionsHi: ['DTH चैनल समूह जो 24×7 शैक्षिक कार्यक्रम प्रसारित करता है', 'एक प्रिंटिंग प्रेस', 'एक खेल स्टेडियम', 'स्कूल बस नेटवर्क'],
    optionsEn: ['Free-to-air DTH TV channels broadcasting 24×7 educational content', 'A printing press', 'A sports arena', 'School bus fleet'],
    correctOptionIndex: 0,
    explanationHi: 'GSAT-15 उपग्रह के माध्यम से स्वयं प्रभा DTH चैनलों द्वारा ग्रामीण व दूरस्थ क्षेत्रों तक बिना इंटरनेट के उच्च स्तरीय कक्षाएं पहुंचाई जाती हैं।',
    explanationEn: 'Using GSAT-15, SWAYAM PRABHA beams educational curriculum broadcasts via DTH to reach rural homes.'
  },
  {
    questionHi: 'इंटरनेट ब्राउज़र और सर्वर के बीच सुरक्षित एन्क्रिप्टेड डेटा संचार के लिए किस प्रोटोकॉल का प्रयोग होता है?',
    questionEn: 'Which web protocol ensures encrypted, secure communication between a browser and web server?',
    optionsHi: ['HTTPS (Hypertext Transfer Protocol Secure)', 'HTTP (Unencrypted)', 'FTP (Plain File Transfer)', 'Telnet'],
    optionsEn: ['HTTPS (Hypertext Transfer Protocol Secure)', 'Plain HTTP', 'Unencrypted FTP', 'Telnet'],
    correctOptionIndex: 0,
    explanationHi: 'HTTPS (TLS/SSL एन्क्रिप्शन के साथ) वेबसाइट और उपयोगकर्ता के बीच डेटा व लॉगिन पासवर्ड को सुरक्षित रखता है।',
    explanationEn: 'HTTPS wraps HTTP over TLS/SSL encryption to protect credentials and browsing integrity.'
  },
  {
    questionHi: 'MS Excel स्प्रेडशीट में प्रत्येक फ़ॉर्मूला (Formula) किस चिह्न से प्रारंभ होना अनिवार्य है?',
    questionEn: 'Every formula in Microsoft Excel or Google Sheets must begin with which symbol?',
    optionsHi: ['= (बराबर का चिह्न)', '# (हैश)', '@ (एट)', '& (एम्परसेंड)'],
    optionsEn: ['= (Equals sign)', '# (Hash)', '@ (At)', '& (Ampersand)'],
    correctOptionIndex: 0,
    explanationHi: 'स्प्रेडशीट में गणना सूत्र जैसे =SUM(A1:A10) या =AVERAGE(B1:B5) हमेशा "=" चिह्न से शुरू होते हैं।',
    explanationEn: 'Prefixing an expression with "=" instructs the spreadsheet engine to evaluate it as a formula.'
  },
  {
    questionHi: 'धोखाधड़ी वाले ईमेल या नकली वेबसाइट लिंक भेजकर किसी का पासवर्ड या बैंक ओटीपी चुराने का साइबर अपराध क्या कहलाता है?',
    questionEn: 'What is the cyberattack technique of masquerading as a trusted entity via fake emails or links to steal passwords or OTPs?',
    optionsHi: ['फ़िशिंग (Phishing)', 'डिफ्रैगमेंटेशन', 'कम्पाइलिंग', 'बूटिंग'],
    optionsEn: ['Phishing', 'Defragmentation', 'Compiling', 'Cold Booting'],
    correctOptionIndex: 0,
    explanationHi: 'फ़िशिंग (Phishing) में हमलावर बैंक/सरकारी पोर्टल का नकली रूप दिखाकर संवेदनशील जानकारी (OTP/Password) चुराने की कोशिश करते हैं।',
    explanationEn: 'Phishing uses deceptive messages or spoofed sites to trick users into revealing sensitive credentials.'
  },
  {
    questionHi: 'निम्नलिखित में से कौन सा एक लोकप्रिय ओपन-सोर्स लर्निंग मैनेजमेंट सिस्टम (LMS) है जिसका उपयोग ऑनलाइन कक्षा व क्विज़ के लिए होता है?',
    questionEn: 'Which of the following is a widely used Open-Source Learning Management System (LMS) for schools and universities?',
    optionsHi: ['Moodle', 'Photoshop', 'WinRAR', 'VLC Media Player'],
    optionsEn: ['Moodle', 'Adobe Photoshop', 'WinRAR', 'VLC Media Player'],
    correctOptionIndex: 0,
    explanationHi: 'Moodle (Modular Object-Oriented Dynamic Learning Environment) निःशुल्क एवं ओपन-सोर्स LMS प्लेटफॉर्म है।',
    explanationEn: 'Moodle is an open-source LMS supporting digital assignments, grading rubrics, and online quizzes.'
  },
  {
    questionHi: 'बाइनरी संख्या प्रणाली (Binary Number System) में आधार (Base/Radix) क्या होता है और कौन से अंक उपयोग होते हैं?',
    questionEn: 'What is the Base (Radix) and digit set of the Binary Number System used by digital computers?',
    optionsHi: ['आधार 2 (अंक 0 और 1)', 'आधार 10 (0 से 9)', 'आधार 8 (0 से 7)', 'आधार 16 (0-9 व A-F)'],
    optionsEn: ['Base 2 (digits 0 and 1)', 'Base 10 (Decimal)', 'Base 8 (Octal)', 'Base 16 (Hexadecimal)'],
    correctOptionIndex: 0,
    explanationHi: 'डिजिटल कंप्यूटर 0 (OFF) और 1 (ON) की बाइनरी (आधार 2) प्रणाली पर कार्य करते हैं।',
    explanationEn: 'Binary uses Base 2 with strictly two states—0 and 1—matching digital logic gates.'
  },
  {
    questionHi: 'नेटवर्क सुरक्षा में "फ़ायरवॉल" (Firewall) का मुख्य कार्य क्या होता है?',
    questionEn: 'What is the primary role of a Firewall in computer network security?',
    optionsHi: ['अनधिकृत बाहरी नेटवर्क ट्रैफ़िक की निगरानी व रोकथाम करना', 'सीपीयू की घड़ी की गति बढ़ाना', 'प्रिंटर की स्याही जांचना', 'स्क्रीन की चमक कम करना'],
    optionsEn: ['Monitoring and filtering incoming/outgoing network traffic to block unauthorized access', 'Overclocking CPU speed', 'Checking printer ink levels', 'Dimming display brightness'],
    correctOptionIndex: 0,
    explanationHi: 'फ़ायरवॉल सुरक्षा नियमों के आधार पर सुरक्षित और संदिग्ध डेटा पैकेट्स के बीच सुरक्षा दीवार की तरह कार्य करता है।',
    explanationEn: 'A firewall inspects traffic against security rules, allowing trusted requests and blocking threats.'
  },
  {
    questionHi: '1 किलोबाइट (KB), 1 मेगाबाइट (MB) और 1 गीगाबाइट (GB) के बढ़ते क्रम में 1 GB कितने MB के बराबर होता है?',
    questionEn: 'In binary digital storage hierarchy, 1 Gigabyte (1 GB) equals how many Megabytes (MB)?',
    optionsHi: ['1,024 MB', '100 MB', '512 MB', '2,048 MB'],
    optionsEn: ['1,024 MB', '100 MB', '512 MB', '2,048 MB'],
    correctOptionIndex: 0,
    explanationHi: 'कंप्यूटर मेमोरी में 1 KB = 1024 Bytes, 1 MB = 1024 KB, 1 GB = 1024 MB तथा 1 TB = 1024 GB होता है।',
    explanationEn: 'Under binary IEC/traditional sizing, each higher tier multiplies by 2¹⁰ = 1,024 (1 GB = 1,024 MB).'
  },
  {
    questionHi: 'क्लाउड स्टोरेज (Cloud Storage — जैसे Google Drive / DigiLocker) की मुख्य विशेषता क्या है?',
    questionEn: 'What is the defining advantage of Cloud Storage platforms such as DigiLocker or Google Drive?',
    optionsHi: ['रिमोट सर्वर पर सुरक्षित डेटा संग्रहण जिसे इंटरनेट के माध्यम से किसी भी डिवाइस से एक्सेस किया जा सके', 'डेटा केवल फ्लॉपी डिस्क में रखना', 'बिना इंटरनेट के प्रिंटिंग', 'कंप्यूटर को बिना बिजली के चलाना'],
    optionsEn: ['Storing files securely on remote servers accessible anywhere across devices via Internet', 'Keeping data strictly on floppy disks', 'Printing without ink', 'Running PCs without electricity'],
    correctOptionIndex: 0,
    explanationHi: 'DigiLocker जैसे क्लाउड प्लेटफॉर्म नागरिकों व छात्रों के प्रमाणपत्र डिजिटल रूप से सुरक्षित रखते हैं जिन्हें कहीं भी सत्यापित किया जा सकता है।',
    explanationEn: 'Cloud storage hosts encrypted files on remote servers, allowing instant cross-device retrieval and verification.'
  },
  {
    questionHi: 'शैक्षिक डिजिटल संसाधनों में "OER" (Open Educational Resources) से क्या तात्पर्य है?',
    questionEn: 'In educational technology, what does "OER" stand for?',
    optionsHi: ['Open Educational Resources (मुक्त शैक्षिक संसाधन जिन्हें निःशुल्क उपयोग व साझा किया जा सके)', 'Online Examination Registry', 'Offline Electronic Reader', 'Official Education Report'],
    optionsEn: ['Open Educational Resources (openly licensed teaching & learning materials)', 'Online Examination Registry', 'Offline Electronic Reader', 'Official Education Report'],
    correctOptionIndex: 0,
    explanationHi: 'UNESCO द्वारा समर्थित OER ऐसे निःशुल्क पाठ्यक्रम, पाठ्यपुस्तक व वीडियो हैं जिनका उपयोग व अनुकूलन बिना रॉयल्टी शुल्क किया जा सकता है।',
    explanationEn: 'OER (e.g., Creative Commons licensed courses and e-texts) can be freely accessed, adapted, and shared.'
  },
  {
    questionHi: 'कंप्यूटर में "RAM" और "ROM" के बीच मुख्य अंतर क्या है?',
    questionEn: 'What is the fundamental difference between RAM and ROM in a computer?',
    optionsHi: ['RAM अस्थायी (Volatile) मेमोरी है जबकि ROM स्थायी (Non-volatile) है', 'RAM केवल प्रिंटर में होती है', 'ROM बिजली जाते ही खाली हो जाती है', 'दोनों समान रूप से बाहरी हार्ड डिस्क हैं'],
    optionsEn: ['RAM is volatile temporary working memory, whereas ROM is non-volatile permanent memory', 'RAM resides only inside printers', 'ROM loses contents on power-off', 'Both are external USB drives'],
    correctOptionIndex: 0,
    explanationHi: 'बिजली बंद होने पर RAM का डेटा मिट जाता है (Volatile), जबकि ROM में बूटिंग निर्देश (BIOS/UEFI) स्थायी रहते हैं।',
    explanationEn: 'RAM clears when power cuts off; ROM retains critical boot firmware permanently.'
  },
  {
    questionHi: 'इंटरनेट पर किसी वेब पेज के विशिष्ट पते (जैसे https://ncert.nic.in) को किस संक्षिप्त नाम से जाना जाता है?',
    questionEn: 'What does the acronym "URL" stand for as the unique address of a webpage on the Internet?',
    optionsHi: ['Uniform Resource Locator', 'Universal Routing Link', 'Unified Retrieval Language', 'User Registered Location'],
    optionsEn: ['Uniform Resource Locator', 'Universal Routing Link', 'Unified Retrieval Language', 'User Registered Location'],
    correctOptionIndex: 0,
    explanationHi: 'URL (Uniform Resource Locator) किसी इंटरनेट संसाधन का पूर्ण पता बताता है।',
    explanationEn: 'A URL specifies the exact protocol, domain host, and path to retrieve a web resource.'
  },
  {
    questionHi: 'ऑनलाइन शिक्षण के दौरान "MOOC" (Massive Open Online Course — जैसे SWAYAM) की मुख्य विशेषता क्या है?',
    questionEn: 'What characterizes a "MOOC" platform such as India’s SWAYAM or NPTEL?',
    optionsHi: ['इंटरनेट के माध्यम से असीमित शिक्षार्थियों को निःशुल्क/सुलभ ऑनलाइन पाठ्यक्रम उपलब्ध कराना', 'केवल ऑफ़लाइन पुस्तकालय कार्ड जारी करना', 'एक कक्षा में अधिकतम 5 छात्रों को पढ़ाना', 'बिना कंप्यूटर के रेडियो मरम्मत सिखाना'],
    optionsEn: ['Open-access online courses enabling scalable participation across learners anywhere via the web', 'Issuing offline library tokens', 'Capping enrollment at five learners', 'Repairing analog radios'],
    correctOptionIndex: 0,
    explanationHi: 'SWAYAM (Study Webs of Active-Learning for Young Aspiring Minds) भारत सरकार का प्रमुख MOOC पोर्टल है।',
    explanationEn: 'MOOCs (like SWAYAM) deliver video lectures, e-content, self-assessments, and certification at scale.'
  },
  {
    questionHi: 'कीबोर्ड शॉर्टकट "Ctrl + Z" और "Ctrl + C" क्रमशः किस कार्य के लिए प्रयुक्त होते हैं?',
    questionEn: 'In standard desktop applications, what do the keyboard shortcuts "Ctrl + Z" and "Ctrl + C" execute respectively?',
    optionsHi: ['अंतिम क्रिया पूर्ववत करना (Undo) और चयनित सामग्री प्रतिलिपि (Copy) करना', 'फाइल हटाना और प्रिंट करना', 'फ़ॉन्ट बोल्ड करना और सेव करना', 'विंडो बंद करना और खोजना'],
    optionsEn: ['Undo the last action and Copy selected content', 'Delete and Print', 'Bold text and Save file', 'Close tab and Find text'],
    correctOptionIndex: 0,
    explanationHi: 'Ctrl+Z (Undo), Ctrl+Y (Redo), Ctrl+C (Copy), Ctrl+X (Cut) और Ctrl+V (Paste) मानक उत्पादकता शॉर्टकट हैं।',
    explanationEn: 'Ctrl+Z reverts the latest edit (Undo) and Ctrl+C copies the selection to the clipboard.'
  },
  {
    questionHi: 'कंप्यूटर नेटवर्क में "LAN" और "WAN" का पूर्ण रूप क्या है?',
    questionEn: 'What do the networking acronyms "LAN" and "WAN" stand for?',
    optionsHi: ['Local Area Network तथा Wide Area Network', 'Large Access Node तथा Wireless Area Node', 'Logical Array Name तथा Web Application Net', 'Linked Active Network तथा Wired Access Network'],
    optionsEn: ['Local Area Network and Wide Area Network', 'Large Access Node and Wireless Area Node', 'Logical Array Name and Web Application Net', 'Linked Active Network and Wired Access Network'],
    correctOptionIndex: 0,
    explanationHi: 'LAN एक विद्यालय/भवन तक सीमित नेटवर्क है, जबकि WAN (जैसे इंटरनेट) शहरों, देशों व महाद्वीपों को जोड़ता है।',
    explanationEn: 'LAN spans a localized premises (school/office), whereas a WAN spans broad geographical regions.'
  },
  {
    questionHi: 'PDF फाइल प्रारूप (Portable Document Format) का प्रमुख लाभ क्या है?',
    questionEn: 'What is the primary benefit of distributing exam admit cards or study notes in "PDF" format?',
    optionsHi: ['किसी भी डिवाइस या OS पर दस्तावेज़ की फ़ॉर्मेटिंग, फ़ॉन्ट व लेआउट बिल्कुल एक समान दिखना', 'फाइल को केवल संगीत प्लेयर में चलाना', 'डेटा को स्वतः डिलीट करना', 'केवल एक पंक्ति का पाठ लिखना'],
    optionsEn: ['Preserving exact page layout, fonts, and formatting uniformly across all devices and operating systems', 'Playing audio files', 'Auto-deleting documents', 'Limiting text to one line'],
    correctOptionIndex: 0,
    explanationHi: 'PDF दस्तावेज़ मोबाइल, विंडोज, लिनक्स व प्रिंटर हर जगह अपनी मूल बनावट बनाए रखते हैं।',
    explanationEn: 'PDFs lock typography and layout consistently across phones, desktops, and printers.'
  },
];

export const REASONING_CURATED_POOL: Omit<CuratedTemplate, 'subject'>[] = [
  {
    questionHi: 'यदि किसी कूट भाषा में SCHOOL को TDJPP M (अर्थात प्रत्येक अक्षर +1) लिखा जाता है, तो उसी कूट में TEACHER का पहला और अंतिम अक्षर क्या होगा?',
    questionEn: 'In a certain code, every letter is shifted forward by +1 (A->B, B->C...). How will "TEACHER" be coded?',
    optionsHi: ['UFBDI FS -> UFBDIFS', 'UFBCHFS', 'SDZBG DQ', 'UFBDIET'],
    optionsEn: ['UFBDIFS', 'UFBCHFS', 'SDZBGDQ', 'UFBDIET'],
    correctOptionIndex: 0,
    explanationHi: 'T+1=U, E+1=F, A+1=B, C+1=D, H+1=I, E+1=F, R+1=S => UFBDIFS।',
    explanationEn: 'Shifting each letter forward by 1 yields T->U, E->F, A->B, C->D, H->I, E->F, R->S = UFBDIFS.'
  },
  {
    questionHi: 'विषम शब्द का चयन कीजिए (Odd One Out):',
    questionEn: 'Identify the Odd One Out among the following options:',
    optionsHi: ['शेर (Lion) — अन्य सभी शाकाहारी/पक्षियों से भिन्न या: पुस्तक, कलम, पेंसिल, कार', 'कार (Car)', 'कलम (Pen)', 'पेंसिल (Pencil)'],
    optionsEn: ['Car', 'Book', 'Pen', 'Pencil'],
    correctOptionIndex: 1,
    explanationHi: 'पुस्तक, कलम और पेंसिल लेखन-पठन सामग्री (Stationery/Study items) हैं, जबकि कार एक वाहन है।',
    explanationEn: 'Book, Pen, and Pencil belong to stationery/study items, whereas Car is a vehicle.'
  },
  {
    questionHi: 'साहिल अपने घर से उत्तर की ओर 8 किमी चलता है, फिर दाएँ मुड़कर 6 किमी चलता है। वह अपने प्रारंभिक बिंदु से सीधी दूरी (न्यूनतम दूरी) पर कितनी दूर है?',
    questionEn: 'Sahil walks 8 km North from his home, then turns right and walks 6 km East. What is the shortest distance from his starting point?',
    optionsHi: ['10 किमी', '14 किमी', '12 किमी', '7 किमी'],
    optionsEn: ['10 km', '14 km', '12 km', '7 km'],
    correctOptionIndex: 0,
    explanationHi: 'पाइथागोरस प्रमेय से: दूरी = √(8² + 6²) = √(64 + 36) = √100 = 10 किमी।',
    explanationEn: 'By Pythagoras theorem: shortest distance = √(8² + 6²) = √100 = 10 km.'
  },
  {
    questionHi: 'एक पंक्ति में राम का स्थान बाएँ से 12वाँ और दाएँ से 19वाँ है। पंक्ति में कुल कितने छात्र हैं?',
    questionEn: 'In a row of students, Ram ranks 12th from the left and 19th from the right. How many total students are in the row?',
    optionsHi: ['30 छात्र', '31 छात्र', '32 छात्र', '29 छात्र'],
    optionsEn: ['30 students', '31 students', '32 students', '29 students'],
    correctOptionIndex: 0,
    explanationHi: 'कुल संख्या = (बाएँ से स्थान + दाएँ से स्थान) - 1 = (12 + 19) - 1 = 30।',
    explanationEn: 'Total = Left rank + Right rank - 1 = 12 + 19 - 1 = 30.'
  },
  {
    questionHi: 'एक तस्वीर की ओर इशारा करते हुए मीना ने कहा, "वह मेरे पिता के इकलौते पुत्र का पुत्र है।" वह लड़का मीना से किस प्रकार संबंधित है?',
    questionEn: 'Pointing to a photograph, Meena said, "He is the son of the only son of my father." How is the boy related to Meena?',
    optionsHi: ['भतीजा (Nephew)', 'भाई', 'चाचा', 'दादा'],
    optionsEn: ['Nephew (Brother’s son)', 'Brother', 'Uncle', 'Grandfather'],
    correctOptionIndex: 0,
    explanationHi: 'मीना के पिता का इकलौता पुत्र = मीना का भाई। अतः उसके भाई का पुत्र मीना का भतीजा (Nephew) होगा।',
    explanationEn: 'Only son of Meena’s father is Meena’s brother; therefore his son is Meena’s nephew.'
  },
  {
    questionHi: 'यदि "चिकित्सक : अस्पताल" है, तो "शिक्षक : ?" (सादृश्यता पूर्ण करें):',
    questionEn: 'Complete the analogy: Doctor : Hospital :: Teacher : ?',
    optionsHi: ['विद्यालय (School)', 'अदालत', 'प्रयोगशाला', 'कारखाना'],
    optionsEn: ['School', 'Court', 'Pharmacy', 'Factory'],
    correctOptionIndex: 0,
    explanationHi: 'जिस प्रकार चिकित्सक का कार्यस्थल अस्पताल होता है, उसी प्रकार शिक्षक का मुख्य कार्यस्थल विद्यालय है।',
    explanationEn: 'A doctor practices at a hospital; similarly a teacher teaches at a school.'
  },
  {
    questionHi: 'यदि किसी घड़ी में 4:00 बजे हैं, तो घंटे और मिनट की सुइयों के बीच कितने डिग्री का न्यून कोण बनेगा?',
    questionEn: 'At exactly 4:00 PM on an analog clock, what is the acute angle between the hour and minute hands?',
    optionsHi: ['120°', '90°', '150°', '60°'],
    optionsEn: ['120°', '90°', '150°', '60°'],
    correctOptionIndex: 0,
    explanationHi: 'प्रत्येक घंटे पर सुइयाँ 30° का अंतर बनाती हैं। 4 बजे = 4 × 30° = 120°।',
    explanationEn: 'Each hour mark represents 360°/12 = 30°. At 4:00, the angle is 4 × 30° = 120°.'
  },
  {
    questionHi: 'कथन: सभी पुस्तकें पृष्ठ हैं। कुछ पृष्ठ सफेद हैं। निष्कर्ष I: कुछ पुस्तकें सफेद हैं। II: कुछ पृष्ठ पुस्तकें हैं। कौन सा अनुसरण करता है?',
    questionEn: 'Statements: All books are pages. Some pages are white. Conclusions: I. Some books are white. II. Some pages are books.',
    optionsHi: ['केवल निष्कर्ष II अनुसरण करता है', 'केवल निष्कर्ष I', 'दोनों I व II', 'न तो I न II'],
    optionsEn: ['Only Conclusion II follows', 'Only Conclusion I', 'Both I and II', 'Neither I nor II'],
    correctOptionIndex: 0,
    explanationHi: '"सभी A, B हैं" से "कुछ B, A हैं" सदैव सत्य होता है (निष्कर्ष II सत्य), परंतु I निश्चित नहीं है।',
    explanationEn: '"All books are pages" guarantees "Some pages are books" (II), whereas "white" need not overlap "books".'
  },
  {
    questionHi: 'यदि 15 अगस्त 2023 को मंगलवार था, तो 15 अगस्त 2024 (लीप वर्ष के बाद) को कौन सा दिन होगा?',
    questionEn: 'If 15 August 2023 fell on a Tuesday, what day of the week was 15 August 2024 (2024 being a leap year)?',
    optionsHi: ['बृहस्पतिवार (Thursday)', 'बुधवार', 'शुक्रवार', 'सोमवार'],
    optionsEn: ['Thursday', 'Wednesday', 'Friday', 'Monday'],
    correctOptionIndex: 0,
    explanationHi: '15 अगस्त 2023 से 15 अगस्त 2024 के बीच 29 फरवरी 2024 शामिल है (366 दिन = 2 विषम दिन)। मंगलवार + 2 = बृहस्पतिवार।',
    explanationEn: '29 Feb 2024 falls between these dates, adding 2 odd days: Tuesday + 2 = Thursday.'
  },
  {
    questionHi: 'निम्नलिखित शब्दों को अंग्रेजी शब्दकोश (Dictionary) के क्रम में रखने पर दूसरा शब्द कौन सा होगा: Train, Track, Trade, Trap?',
    questionEn: 'If arranged in English Dictionary order, which word comes SECOND: Train, Track, Trade, Trap?',
    optionsHi: ['Trade', 'Track', 'Train', 'Trap'],
    optionsEn: ['Trade', 'Track', 'Train', 'Trap'],
    correctOptionIndex: 0,
    explanationHi: 'शब्दकोश क्रम: 1. Track (c), 2. Trade (d), 3. Train (i), 4. Trap (p)। अतः दूसरा शब्द Trade है।',
    explanationEn: 'Dictionary sequence: Track (c) -> Trade (d) -> Train (i) -> Trap (p). Second word is Trade.'
  },
  {
    questionHi: 'एक पासे (Standard Die) की दो विपरीत सतहों का योग हमेशा 7 होता है। यदि ऊपरी सतह पर 2 अंकित है, तो निचली सतह पर क्या होगा?',
    questionEn: 'On a Standard Die, opposite faces always sum to 7. If the top face displays 2, which number lies on the bottom face?',
    optionsHi: ['5', '4', '6', '1'],
    optionsEn: ['5', '4', '6', '1'],
    correctOptionIndex: 0,
    explanationHi: 'मानक पासे में विपरीत फलकों का योग 7 होता है: 7 - 2 = 5।',
    explanationEn: 'Since opposite faces on a standard die total 7, the face opposite 2 must be 7 - 2 = 5.'
  },
  {
    questionHi: 'A, B की बहन है। C, B की माता है। D, C का पिता है। A का D से क्या संबंध है?',
    questionEn: 'A is the sister of B. C is the mother of B. D is the father of C. How is A related to D?',
    optionsHi: ['नातिन / पोती (Granddaughter)', 'पुत्री', 'बहन', 'भतीजी'],
    optionsEn: ['Granddaughter', 'Daughter', 'Sister', 'Niece'],
    correctOptionIndex: 0,
    explanationHi: 'A व B भाई-बहन हैं जिनकी माता C हैं और C के पिता D हैं। अतः A, D के नाना/नाती क्रम में नातिन (Granddaughter) है।',
    explanationEn: 'C is A’s mother and D is C’s father, making D the maternal grandfather and A his granddaughter.'
  },
  {
    questionHi: 'यदि "+" का अर्थ "×", "-" का अर्थ "+", "×" का अर्थ "÷", और "÷" का अर्थ "-" हो, तो समीकरण 12 × 3 + 4 - 5 ÷ 2 का मान क्या होगा?',
    questionEn: 'If "+" means "×", "-" means "+", "×" means "÷", and "÷" means "-", evaluate: 12 × 3 + 4 - 5 ÷ 2',
    optionsHi: ['19', '21', '15', '17'],
    optionsEn: ['19', '21', '15', '17'],
    correctOptionIndex: 0,
    explanationHi: 'चिह्न बदलने पर: 12 ÷ 3 × 4 + 5 - 2 -> BODMAS से: (4 × 4) + 5 - 2 = 16 + 5 - 2 = 19।',
    explanationEn: 'Substituting operators: 12 ÷ 3 × 4 + 5 - 2 = (4 × 4) + 5 - 2 = 16 + 3 = 19.'
  },
  {
    questionHi: 'निम्नलिखित में से कौन सा वेन आरेख (Venn Diagram) "शिक्षक, माता-पिता, स्नातक" के बीच सर्वोत्तम संबंध दर्शाता है?',
    questionEn: 'Which Venn Diagram relationship best represents: "Teachers, Graduates, Parents"?',
    optionsHi: ['तीन परस्पर प्रतिच्छेदी वृत्त (कुछ शिक्षक स्नातक व माता-पिता दोनों हो सकते हैं)', 'तीन पूर्णतः पृथक वृत्त', 'एक वृत्त के भीतर दो वृत्त', 'केवल दो वृत्त'],
    optionsEn: ['Three mutually intersecting circles (partial overlaps among all three)', 'Three completely disjoint circles', 'Two disjoint inside one big circle', 'Concentric nested circles'],
    correctOptionIndex: 0,
    explanationHi: 'कुछ शिक्षक स्नातक व माता-पिता हो सकते हैं और कुछ नहीं भी, अतः तीन आंशिक रूप से कटते वृत्त सबसे सटीक हैं।',
    explanationEn: 'Because members of any one category can partially overlap with either or both others, three intersecting circles apply.'
  },
  {
    questionHi: 'पाँच मित्र P, Q, R, S, T उत्तर की ओर मुख करके एक पंक्ति में बैठे हैं। T एकदम दाएँ है, R के बाएँ Q बैठा है, तथा P एकदम बाएँ है। यदि S, R के दाएँ बैठा है तो ठीक मध्य में कौन है?',
    questionEn: 'Five friends P, Q, R, S, T sit facing North. P sits at the extreme left, T at the extreme right, Q sits immediately left of R, and S sits immediately right of R. Who sits in the middle?',
    optionsHi: ['R', 'Q', 'S', 'T'],
    optionsEn: ['R', 'Q', 'S', 'T'],
    correctOptionIndex: 0,
    explanationHi: 'बाएँ से दाएँ सही क्रम: P - Q - R - S - T। अतः ठीक बीच (तीसरे स्थान) में R बैठा है।',
    explanationEn: 'Left-to-right arrangement is P, Q, R, S, T; therefore R sits at the exact center.'
  },
  {
    questionHi: 'एक पिता की वर्तमान आयु अपने पुत्र की आयु की तीन गुनी है। यदि दोनों की वर्तमान आयु का योग 48 वर्ष है, तो पुत्र की आयु कितनी है?',
    questionEn: 'A father is presently 3 times as old as his son. If the sum of their present ages is 48 years, what is the son’s age?',
    optionsHi: ['12 वर्ष', '16 वर्ष', '14 वर्ष', '10 वर्ष'],
    optionsEn: ['12 years', '16 years', '14 years', '10 years'],
    correctOptionIndex: 0,
    explanationHi: 'माना पुत्र = x, पिता = 3x। अतः x + 3x = 48 => 4x = 48 => x = 12 वर्ष।',
    explanationEn: 'Let son = x and father = 3x. Then 4x = 48, giving x = 12 years.'
  },
  {
    questionHi: 'अक्षर श्रृंखला (Letter Series) पूर्ण करें: AZ, CX, EV, GT, ?',
    questionEn: 'Complete the alphabetical pair series: AZ, CX, EV, GT, ?',
    optionsHi: ['IR', 'HS', 'JQ', 'KP'],
    optionsEn: ['IR', 'HS', 'JQ', 'KP'],
    correctOptionIndex: 0,
    explanationHi: 'पहला अक्षर +2 बढ़ता है (A, C, E, G -> I) और दूसरा विपरीत युग्म -2 घटता है (Z, X, V, T -> R) => IR।',
    explanationEn: 'First letters advance by +2 (A, C, E, G -> I) and second letters step back by -2 (Z, X, V, T -> R) -> IR.'
  },
  {
    questionHi: 'यदि दर्पण को किसी घड़ी के ठीक दाईं ओर रखा जाए और वास्तविक समय 3:20 हो रहा हो, तो दर्पण प्रतिबिंब (Mirror Image) में क्या समय दिखेगा?',
    questionEn: 'If a clock shows 3:20, what time appears in its vertical Mirror Image?',
    optionsHi: ['8:40', '9:40', '8:20', '7:40'],
    optionsEn: ['8:40', '9:40', '8:20', '7:40'],
    correctOptionIndex: 0,
    explanationHi: 'दर्पण प्रतिबिंब समय निकालने के लिए 11:60 में से वास्तविक समय घटाते हैं: 11:60 - 3:20 = 8:40।',
    explanationEn: 'Subtracting 3:20 from 11:60 gives the mirror reflection time: 8:40.'
  },
  {
    questionHi: '3 सेमी भुजा वाले एक बड़े घन (Cube) की सभी सतहों को लाल रंग से रंगकर 1 सेमी के छोटे घनों में काटा गया। ऐसे कितने छोटे घन होंगे जिनकी ठीक 3 सतहें रंगी हों?',
    questionEn: 'A 3×3×3 cube painted red on all six outer faces is sliced into 27 unit cubes (1×1×1). How many small cubes have exactly 3 painted faces?',
    optionsHi: ['8 घन (सभी 8 कोनों पर)', '12 घन', '6 घन', '1 घन'],
    optionsEn: ['8 cubes (at the 8 corners)', '12 cubes', '6 cubes', '1 cube'],
    correctOptionIndex: 0,
    explanationHi: 'किसी भी बड़े घन को काटने पर ठीक 3 सतहें रंगी वाले घन सदैव उसके 8 शीर्षों (Corners) पर होते हैं, अर्थात हमेशा 8।',
    explanationEn: 'Three-face painted unit cubes reside strictly at the 8 outer corners of any painted cube.'
  },
  {
    questionHi: 'सादृश्यता पूर्ण करें: "थर्मामीटर : तापमान :: हाइग्रोमीटर : ?"',
    questionEn: 'Complete the scientific analogy: "Thermometer : Temperature :: Hygrometer : ?"',
    optionsHi: ['आर्द्रता (Humidity)', 'वायुदाब (बैरोमीटर)', 'विद्युत धारा (अमीटर)', 'भूकंप (सिस्मोग्राफ)'],
    optionsEn: ['Humidity', 'Atmospheric Pressure', 'Electric Current', 'Earthquake Magnitude'],
    correctOptionIndex: 0,
    explanationHi: 'थर्मामीटर तापमान मापता है, उसी प्रकार हाइग्रोमीटर वायुमंडल की सापेक्ष आर्द्रता (नमी) मापता है।',
    explanationEn: 'Just as a thermometer measures temperature, a hygrometer measures atmospheric humidity.'
  },
];

/**
 * Ensures 4 completely distinct options in both Hindi and English before rotation.
 */
function ensureUniqueReasoningOptions(
  ansHi: string,
  ansEn: string,
  candidatesHi: string[],
  candidatesEn: string[],
  fallbackStep = 1,
  unitHi = '',
  unitEn = ''
): { distHi: string[]; distEn: string[] } {
  const seenEn = new Set<string>([ansEn.trim().toLowerCase()]);
  const seenHi = new Set<string>([ansHi.trim().toLowerCase()]);
  const distHi: string[] = [];
  const distEn: string[] = [];

  for (let i = 0; i < candidatesEn.length && distEn.length < 3; i++) {
    const cEn = candidatesEn[i].trim();
    const cHi = (candidatesHi[i] ?? candidatesEn[i]).trim();
    if (!seenEn.has(cEn.toLowerCase()) && !seenHi.has(cHi.toLowerCase())) {
      seenEn.add(cEn.toLowerCase());
      seenHi.add(cHi.toLowerCase());
      distEn.push(cEn);
      distHi.push(cHi);
    }
  }

  let pad = 1;
  while (distEn.length < 3) {
    const baseNum = parseInt(ansEn, 10);
    let cEn = '';
    let cHi = '';
    if (!isNaN(baseNum) && /^\d+$/.test(ansEn.trim())) {
      const val = baseNum + pad * fallbackStep + 7;
      cEn = `${val}${unitEn}`;
      cHi = `${val}${unitHi}`;
    } else {
      cEn = `${ansEn} (Var-${pad})`;
      cHi = `${ansHi} (विकल्प-${pad})`;
    }
    pad++;
    if (!seenEn.has(cEn.toLowerCase()) && !seenHi.has(cHi.toLowerCase())) {
      seenEn.add(cEn.toLowerCase());
      seenHi.add(cHi.toLowerCase());
      distEn.push(cEn);
      distHi.push(cHi);
    }
  }

  return { distHi, distEn };
}

/**
 * Deterministic generator producing solved unique Reasoning problems across 8 categories
 * with guaranteed 4 distinct options and zero stem/option collisions.
 */
export function generateReasoningQuestion(
  year: number,
  qIndex: number,
  exam: ExamType,
  paper: PaperType,
  seedOffset: number
): Question {
  const rng = mulberry32(year * 1301 + qIndex * 197 + seedOffset * 41);
  const mode = qIndex % 8;

  let qHi = '';
  let qEn = '';
  let ansHi = '';
  let ansEn = '';
  let distHi: string[] = [];
  let distEn: string[] = [];
  let expHi = '';
  let expEn = '';

  switch (mode) {
    case 0: {
      // Arithmetic / Square-difference Number Series
      const a0 = 3 + Math.floor(rng() * 14);
      const d = 2 + Math.floor(rng() * 6);
      const step = 2 + (Math.floor(rng() * 3) === 2 ? 5 : Math.floor(rng() * 2) + 2);
      const s = [a0];
      for (let i = 0; i < 4; i++) {
        s.push(s[s.length - 1] + d + i * step);
      }
      const nextVal = s[4] + d + 4 * step;
      qHi = `दी गई संख्या श्रृंखला में प्रश्नवाचक चिह्न (?) के स्थान पर क्या आएगा: ${s.join(', ')}, ?`;
      qEn = `Find the missing number in the series: ${s.join(', ')}, ?`;
      ansHi = `${nextVal}`;
      ansEn = `${nextVal}`;
      const uniq = ensureUniqueReasoningOptions(
        ansHi,
        ansEn,
        [`${nextVal + step}`, `${Math.max(1, nextVal - step)}`, `${nextVal + step * 2}`, `${nextVal + 3}`],
        [`${nextVal + step}`, `${Math.max(1, nextVal - step)}`, `${nextVal + step * 2}`, `${nextVal + 3}`],
        3
      );
      distHi = uniq.distHi;
      distEn = uniq.distEn;
      const diffs = [d, d + step, d + 2 * step, d + 3 * step];
      expHi = `प्रत्येक पद में क्रमशः +${diffs.join(', +')} बढ़ रहा है। अगला अंतर = +${d + 4 * step}, अतः ${s[4]} + ${d + 4 * step} = ${nextVal}।`;
      expEn = `Successive differences increase by +${step} (+${diffs.join(', +')}). Next add +${d + 4 * step}: ${s[4]} + ${d + 4 * step} = ${nextVal}.`;
      break;
    }
    case 1: {
      // Coding-Decoding Letter Shift
      const words = [
        'GANGA', 'BHARAT', 'SHIKSHA', 'KAUTILYA', 'PRAYAG', 'LUCKNOW', 'VIDYA', 'GYAN',
        'KASHIRAM', 'SARASWATI', 'VARANASI', 'AYODHYA', 'NALANDA', 'TAKSHILA', 'PRAGATI', 'NAITIK'
      ];
      const word = words[(year + qIndex) % words.length];
      const shift = 1 + (Math.floor(rng() * 4));
      const encoded = word
        .split('')
        .map((ch) => String.fromCharCode(((ch.charCodeAt(0) - 65 + shift) % 26) + 65))
        .join('');
      const wrong1 = word
        .split('')
        .map((ch) => String.fromCharCode(((ch.charCodeAt(0) - 65 + shift + 1) % 26) + 65))
        .join('');
      const wrong2 = encoded.slice(0, -1) + String.fromCharCode(((encoded.charCodeAt(encoded.length - 1) - 65 + 2) % 26) + 65);
      const wrong3 = encoded.slice(0, 1) + String.fromCharCode(((encoded.charCodeAt(1) - 65 + 25) % 26) + 65) + encoded.slice(2);
      qHi = `यदि किसी कूट भाषा में प्रत्येक अक्षर को अंग्रेजी वर्णमाला में +${shift} आगे बढ़ाया जाए, तो "${word}" का कूट रूप क्या होगा?`;
      qEn = `In a code language, each letter is shifted forward by +${shift} positions. How is "${word}" written?`;
      ansHi = encoded;
      ansEn = encoded;
      const uniq = ensureUniqueReasoningOptions(ansHi, ansEn, [wrong1, wrong2, wrong3], [wrong1, wrong2, wrong3]);
      distHi = uniq.distHi;
      distEn = uniq.distEn;
      expHi = `"${word}" के प्रत्येक अक्षर में +${shift} जोड़ने पर "${encoded}" प्राप्त होता है।`;
      expEn = `Advancing every letter of "${word}" by +${shift} gives "${encoded}".`;
      break;
    }
    case 2: {
      // Direction + Pythagorean right-triangle shortest distance
      const triples: [number, number, number][] = [
        [3, 4, 5],
        [6, 8, 10],
        [5, 12, 13],
        [8, 15, 17],
        [9, 12, 15],
        [7, 24, 25],
        [12, 16, 20],
        [10, 24, 26],
      ];
      const [a, b, c] = triples[(year + qIndex) % triples.length];
      qHi = `एक अभ्यर्थी बिंदु A से पूर्व दिशा में ${a} किमी चलता है, फिर बाएँ (उत्तर) मुड़कर ${b} किमी चलता है। प्रारंभिक बिंदु से उसकी सीधी दूरी कितनी है?`;
      qEn = `A candidate walks ${a} km East from point A, then turns left (North) and walks ${b} km. What is the straight-line distance from A?`;
      ansHi = `${c} किमी`;
      ansEn = `${c} km`;
      const uniq = ensureUniqueReasoningOptions(
        ansHi,
        ansEn,
        [`${a + b} किमी`, `${c + 3} किमी`, `${Math.max(2, c - 2)} किमी`, `${c + 5} किमी`],
        [`${a + b} km`, `${c + 3} km`, `${Math.max(2, c - 2)} km`, `${c + 5} km`]
      );
      distHi = uniq.distHi;
      distEn = uniq.distEn;
      expHi = `पाइथागोरस प्रमेय द्वारा सीधी दूरी = √(${a}² + ${b}²) = √(${a * a} + ${b * b}) = √${c * c} = ${c} किमी।`;
      expEn = `Using Pythagoras theorem: √(${a}² + ${b}²) = √${c * c} = ${c} km.`;
      break;
    }
    case 3: {
      // Rank / Row position puzzle (distinct offsets so no collision!)
      const leftRank = 6 + Math.floor(rng() * 16);
      const total = leftRank + 10 + Math.floor(rng() * 28);
      const rightRank = total - leftRank + 1;
      qHi = `${total} विद्यार्थियों की एक कतार में मोहन बाएँ छोर से ${leftRank}वें स्थान पर है। दाएँ छोर से उसका स्थान कौन सा होगा?`;
      qEn = `In a queue of ${total} students, Mohan ranks ${leftRank}th from the left end. What is his rank from the right end?`;
      ansHi = `${rightRank}वाँ स्थान`;
      ansEn = `${rightRank}th`;
      const uniq = ensureUniqueReasoningOptions(
        ansHi,
        ansEn,
        [`${rightRank - 1}वाँ स्थान`, `${rightRank + 1}वाँ स्थान`, `${rightRank + 2}वाँ स्थान`, `${Math.max(2, rightRank - 2)}वाँ स्थान`],
        [`${rightRank - 1}th`, `${rightRank + 1}th`, `${rightRank + 2}th`, `${Math.max(2, rightRank - 2)}th`]
      );
      distHi = uniq.distHi;
      distEn = uniq.distEn;
      expHi = `दाएँ से स्थान = कुल छात्र - बाएँ से स्थान + 1 = ${total} - ${leftRank} + 1 = ${rightRank}वाँ।`;
      expEn = `Rank from right = Total - Left rank + 1 = ${total} - ${leftRank} + 1 = ${rightRank}.`;
      break;
    }
    case 4: {
      // Clock angle at exact hour
      const hr = 1 + (Math.floor(rng() * 5));
      const angle = hr * 30;
      qHi = `एक सही घड़ी में ठीक ${hr}:00 बजे घंटे और मिनट की सुई के बीच कितने डिग्री का कोण बनेगा?`;
      qEn = `What is the smaller angle between the hour hand and minute hand at ${hr}:00?`;
      ansHi = `${angle}°`;
      ansEn = `${angle}°`;
      const uniq = ensureUniqueReasoningOptions(
        ansHi,
        ansEn,
        [`${angle + 15}°`, `${Math.max(15, angle - 15)}°`, `${angle + 30}°`, `${angle + 45}°`],
        [`${angle + 15}°`, `${Math.max(15, angle - 15)}°`, `${angle + 30}°`, `${angle + 45}°`]
      );
      distHi = uniq.distHi;
      distEn = uniq.distEn;
      expHi = `प्रत्येक घंटे पर 30° का कोण बनता है। ${hr}:00 बजे कोण = ${hr} × 30° = ${angle}°।`;
      expEn = `Each hour step equals 30°. At ${hr}:00, angle = ${hr} × 30° = ${angle}°.`;
      break;
    }
    case 5: {
      // Age Ratio / Difference puzzle
      const sonAge = 7 + Math.floor(rng() * 9);
      const mult = 3 + Math.floor(rng() * 3);
      const sumAge = sonAge * (1 + mult);
      qHi = `एक माँ की आयु अपने पुत्र की आयु से ${mult} गुनी है। यदि दोनों की आयु का योग ${sumAge} वर्ष है, तो पुत्र की वर्तमान आयु क्या है?`;
      qEn = `A mother is ${mult} times as old as her son. If the sum of their ages is ${sumAge} years, how old is the son?`;
      ansHi = `${sonAge} वर्ष`;
      ansEn = `${sonAge} years`;
      const uniq = ensureUniqueReasoningOptions(
        ansHi,
        ansEn,
        [`${sonAge + 2} वर्ष`, `${Math.max(3, sonAge - 2)} वर्ष`, `${sonAge + 4} वर्ष`],
        [`${sonAge + 2} years`, `${Math.max(3, sonAge - 2)} years`, `${sonAge + 4} years`]
      );
      distHi = uniq.distHi;
      distEn = uniq.distEn;
      expHi = `पुत्र = x, माँ = ${mult}x => ${mult + 1}x = ${sumAge} => x = ${sonAge} वर्ष।`;
      expEn = `Let son = x, mother = ${mult}x => ${mult + 1}x = ${sumAge} => x = ${sonAge} years.`;
      break;
    }
    case 6: {
      // Mirror image of clock time (exact hour + 10/15/20/25/40 mins)
      const h = 1 + Math.floor(rng() * 9);
      const mOptions = [10, 15, 20, 25, 35, 40, 45];
      const m = mOptions[Math.floor(rng() * mOptions.length)];
      const mirH = 11 - h;
      const mirM = 60 - m;
      const padM = String(mirM).padStart(2, '0');
      const padOrigM = String(m).padStart(2, '0');
      ansHi = `${mirH}:${padM}`;
      ansEn = `${mirH}:${padM}`;
      qHi = `यदि किसी घड़ी में वास्तविक समय ${h}:${padOrigM} हो, तो ऊर्ध्वाधर दर्पण में कितना समय दिखाई देगा?`;
      qEn = `If an analog clock shows ${h}:${padOrigM}, what time will be seen in its vertical mirror reflection?`;
      const uniq = ensureUniqueReasoningOptions(
        ansHi,
        ansEn,
        [`${mirH + 1}:${padM}`, `${Math.max(1, mirH - 1)}:${padM}`, `${mirH}:${String((mirM + 10) % 60).padStart(2, '0')}`],
        [`${mirH + 1}:${padM}`, `${Math.max(1, mirH - 1)}:${padM}`, `${mirH}:${String((mirM + 10) % 60).padStart(2, '0')}`]
      );
      distHi = uniq.distHi;
      distEn = uniq.distEn;
      expHi = `दर्पण प्रतिबिंब समय = 11:60 - ${h}:${padOrigM} = ${mirH}:${padM}।`;
      expEn = `Mirror time = 11:60 - ${h}:${padOrigM} = ${mirH}:${padM}.`;
      break;
    }
    default: {
      // Number Analogy (n : n^2 + n)
      const n1 = 3 + Math.floor(rng() * 8);
      const n2 = n1 + 2 + Math.floor(rng() * 5);
      const r1 = n1 * n1 + n1;
      const r2 = n2 * n2 + n2;
      qHi = `तार्किक सादृश्यता पूर्ण करें: ${n1} : ${r1} :: ${n2} : ?`;
      qEn = `Complete the number analogy: ${n1} : ${r1} :: ${n2} : ?`;
      ansHi = `${r2}`;
      ansEn = `${r2}`;
      const uniq = ensureUniqueReasoningOptions(
        ansHi,
        ansEn,
        [`${n2 * n2}`, `${r2 + n2}`, `${r2 - 2}`, `${r2 + 4}`],
        [`${n2 * n2}`, `${r2 + n2}`, `${r2 - 2}`, `${r2 + 4}`],
        3
      );
      distHi = uniq.distHi;
      distEn = uniq.distEn;
      expHi = `नियम (n² + n): ${n1}² + ${n1} = ${r1}। इसी प्रकार ${n2}² + ${n2} = ${n2 * n2} + ${n2} = ${r2}।`;
      expEn = `Pattern is (n² + n): ${n1}² + ${n1} = ${r1}. Similarly, ${n2}² + ${n2} = ${r2}.`;
      break;
    }
  }

  const rotated = rotateSimpleOptions(
    [ansHi, distHi[0], distHi[1], distHi[2]],
    [ansEn, distEn[0], distEn[1], distEn[2]],
    0,
    year + qIndex
  );

  const difficulty: DifficultyLevel = mode === 0 || mode === 1 ? 'medium' : mode === 2 || mode === 5 ? 'hard' : 'easy';

  return {
    id: `rsn-${exam}-${year}-${paper === 'Paper 1' ? 'p1' : 'p2'}-${String(qIndex + 1).padStart(3, '0')}`,
    exam,
    year,
    paper,
    subject: 'reasoning',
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
