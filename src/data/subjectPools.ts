import { SubjectCode } from '../types';

export type CorePoolSubject = 'cdp' | 'hindi' | 'english' | 'evs' | 'science' | 'social_science' | 'sanskrit';

export interface CuratedTemplate {
  subject: Exclude<SubjectCode, 'maths'>;
  questionHi: string;
  questionEn: string;
  optionsHi: [string, string, string, string];
  optionsEn: [string, string, string, string];
  correctOptionIndex: number;
  explanationHi: string;
  explanationEn: string;
  paperHint?: 'Paper 1' | 'Paper 2' | 'both';
}

export const SUBJECT_POOLS: Record<CorePoolSubject, CuratedTemplate[]> = {
  cdp: [
    {
      subject: 'cdp',
      questionHi: 'बच्चे का विकास किससे प्रभावित होता है?',
      questionEn: 'Child development is primarily influenced by which of the following?',
      optionsHi: ['केवल आनुवंशिकता से', 'केवल पर्यावरण से', 'आनुवंशिकता और पर्यावरण दोनों की अंतःक्रिया से', 'न तो आनुवंशिकता से और न ही पर्यावरण से'],
      optionsEn: ['Only by Heredity', 'Only by Environment', 'Interaction of both Heredity and Environment', 'Neither Heredity nor Environment'],
      correctOptionIndex: 2,
      explanationHi: 'बाल विकास आनुवंशिकता और वातावरण दोनों की जटिल एवं निरंतर अंतःक्रिया का परिणाम है।',
      explanationEn: 'Human development results from the dynamic interaction between biological heredity and environmental experiences.'
    },
    {
      subject: 'cdp',
      questionHi: 'जीन पियाजे के अनुसार, संज्ञानात्मक विकास की किस अवस्था में बच्चा "वस्तु स्थायित्व" (Object Permanence) प्रदर्शित करता है?',
      questionEn: 'According to Jean Piaget, in which stage does a child demonstrate "Object Permanence"?',
      optionsHi: ['संवेदी-गामक अवस्था (0–2 वर्ष)', 'पूर्व-संक्रियात्मक अवस्था (2–7 वर्ष)', 'मूर्त-संक्रियात्मक अवस्था (7–11 वर्ष)', 'औपचारिक-संक्रियात्मक अवस्था (11+ वर्ष)'],
      optionsEn: ['Sensorimotor Stage (0–2 yrs)', 'Pre-operational Stage (2–7 yrs)', 'Concrete Operational Stage (7–11 yrs)', 'Formal Operational Stage (11+ yrs)'],
      correctOptionIndex: 0,
      explanationHi: 'संवेदी-गामक अवस्था (0–2 वर्ष) के अंत तक शिशु समझ लेता है कि वस्तुएं आँखों से ओझल होने पर भी अस्तित्व में रहती हैं।',
      explanationEn: 'During the Sensorimotor stage, infants learn that objects continue to exist even when hidden from immediate view.'
    },
    {
      subject: 'cdp',
      questionHi: 'लेव वायगोत्स्की के अनुसार, बच्चों के सीखने में सबसे महत्वपूर्ण भूमिका किसकी होती है?',
      questionEn: 'According to Lev Vygotsky, what plays the most critical role in children’s cognitive learning?',
      optionsHi: ['सामाजिक अंतःक्रिया और संस्कृति', 'केवल जैविक परिपक्वता', 'कठोर दंड व्यवस्था', 'एकांत में रटना'],
      optionsEn: ['Social Interaction and Culture', 'Pure Biological Maturation', 'Strict Punishment', 'Isolated Rote Drill'],
      correctOptionIndex: 0,
      explanationHi: 'वायगोत्स्की के सामाजिक-सांस्कृतिक सिद्धांत के अनुसार ज्ञान का निर्माण सामाजिक अंतःक्रिया, भाषा और पाड़ (Scaffolding) से होता है।',
      explanationEn: 'Vygotsky’s sociocultural theory emphasizes social interaction, cultural tools, and Scaffolding inside the ZPD.'
    },
    {
      subject: 'cdp',
      questionHi: 'लॉरेंस कोहलबर्ग के नैतिक विकास सिद्धांत में "अच्छा लड़का–अच्छी लड़की" उन्मुखीकरण किस स्तर पर आता है?',
      questionEn: 'In Lawrence Kohlberg’s moral development theory, "Good Boy–Nice Girl" orientation falls under which level?',
      optionsHi: ['पारंपरिक स्तर (Conventional Level)', 'पूर्व-पारंपरिक स्तर', 'उत्तर-पारंपरिक स्तर', 'अनैतिक स्तर'],
      optionsEn: ['Conventional Level', 'Pre-conventional Level', 'Post-conventional Level', 'Amoral Level'],
      correctOptionIndex: 0,
      explanationHi: 'कोहलबर्ग के पारंपरिक स्तर (चरण 3) में बालक दूसरों की प्रशंसा व सामाजिक स्वीकृति पाने हेतु अच्छे कार्य करता है।',
      explanationEn: 'Stage 3 belongs to the Conventional Level where moral decisions aim to win social approval and maintain relationships.'
    },
    {
      subject: 'cdp',
      questionHi: 'राष्ट्रीय शिक्षा नीति (NEP 2020) के अनुसार कम से कम किस कक्षा तक शिक्षण का माध्यम मातृभाषा/घर की भाषा होना चाहिए?',
      questionEn: 'As per NEP 2020, the medium of instruction should be the mother tongue/home language until at least which grade?',
      optionsHi: ['कक्षा 2 तक', 'कक्षा 5 तक (और संभव हो तो कक्षा 8 तक)', 'केवल कक्षा 1 तक', 'केवल उच्च शिक्षा में'],
      optionsEn: ['Up to Grade 2', 'At least Grade 5 (preferably Grade 8)', 'Only Grade 1', 'Only in higher education'],
      correctOptionIndex: 1,
      explanationHi: 'NEP 2020 धारा 4.11 के अनुसार कम से कम कक्षा 5 तक और अधिमानतः कक्षा 8 तक घर की भाषा या स्थानीय भाषा में शिक्षा दी जानी चाहिए।',
      explanationEn: 'NEP 2020 recommends mother-tongue or home-language instruction at least until Grade 5, and preferably Grade 8.'
    },
    {
      subject: 'cdp',
      questionHi: 'हावर्ड गार्डनर के बहुबुद्धि सिद्धांत में दूसरों के भावों व इरादों को समझने की क्षमता क्या कहलाती है?',
      questionEn: 'In Howard Gardner’s Multiple Intelligences theory, understanding others’ moods and intentions is called?',
      optionsHi: ['अंतर-वैयक्तिक बुद्धि (Interpersonal)', 'अंतः-वैयक्तिक बुद्धि (Intrapersonal)', 'स्थानिक बुद्धि', 'संगीत बुद्धि'],
      optionsEn: ['Interpersonal Intelligence', 'Intrapersonal Intelligence', 'Spatial Intelligence', 'Musical Intelligence'],
      correctOptionIndex: 0,
      explanationHi: 'दूसरों की भावनाओं को समझना अंतर-वैयक्तिक (Interpersonal) तथा स्वयं को समझना अंतः-वैयक्तिक (Intrapersonal) बुद्धि है।',
      explanationEn: 'Interpersonal intelligence involves sensitivity to others, whereas Intrapersonal reflects self-awareness.'
    },
    {
      subject: 'cdp',
      questionHi: 'ई. एल. थार्नडाइक द्वारा प्रतिपादित सीखने के तीन मुख्य नियमों में से एक कौन सा है?',
      questionEn: 'Which of the following is one of E. L. Thorndike’s three primary laws of learning?',
      optionsHi: ['तत्परता का नियम (Law of Readiness)', 'पुनर्बलन का नियम', 'सूझ का नियम', 'अनुबंधन का नियम'],
      optionsEn: ['Law of Readiness', 'Law of Insight', 'Law of Vicarious Learning', 'Law of Maturation'],
      correctOptionIndex: 0,
      explanationHi: 'थार्नडाइक के तीन मुख्य नियम हैं: तत्परता का नियम (Readiness), अभ्यास का नियम (Exercise) और प्रभाव का नियम (Effect)।',
      explanationEn: 'Thorndike’s three primary laws are the Law of Readiness, Law of Exercise, and Law of Effect.'
    },
    {
      subject: 'cdp',
      questionHi: 'समावेशी शिक्षा (Inclusive Education) की मुख्य विशेषता क्या है?',
      questionEn: 'What is the defining feature of Inclusive Education?',
      optionsHi: ['विशिष्ट बच्चों के लिए अलग स्कूल', 'सभी बच्चों को विविधता के साथ एक ही नियमित कक्षा में समान अवसर देना', 'केवल मेधावी छात्रों का चयन', 'कठोर मानकीकृत परीक्षा'],
      optionsEn: ['Separate schools for disabled students', 'Welcoming all diverse learners in regular classrooms with support', 'Admitting only gifted children', 'Rigid standardized testing'],
      correctOptionIndex: 1,
      explanationHi: 'समावेशी शिक्षा में शारीरिक, मानसिक, सामाजिक या भाषाई विविधता वाले सभी बच्चे बिना भेदभाव एक साथ पढ़ते हैं।',
      explanationEn: 'Inclusive education integrates every child into mainstream schools while adapting pedagogy to individual needs.'
    },
    {
      subject: 'cdp',
      questionHi: 'डिस्लेक्सिया (Dyslexia) मुख्य रूप से किस अधिगम अक्षमता से संबंधित है?',
      questionEn: 'Dyslexia is primarily associated with difficulty in which learning skill?',
      optionsHi: ['गणितीय गणना', 'पठन विकार (Reading Disorder)', 'शारीरिक संतुलन', 'श्रवण हानि'],
      optionsEn: ['Mathematical calculation', 'Reading and decoding words', 'Motor balance', 'Hearing loss'],
      correctOptionIndex: 1,
      explanationHi: 'डिस्लेक्सिया पठन (Reading) विकार है; डिस्केलकुलिया गणित से और डिस्ग्राफिया लेखन से संबंधित है।',
      explanationEn: 'Dyslexia affects reading/phonological decoding, Dyscalculia affects math, and Dysgraphia affects writing.'
    },
    {
      subject: 'cdp',
      questionHi: 'शिक्षा का अधिकार अधिनियम (RTE Act 2009) भारत में कब से प्रभावी हुआ?',
      questionEn: 'When did the Right to Education (RTE) Act, 2009 come into effect across India?',
      optionsHi: ['1 अप्रैल 2010', '15 अगस्त 2009', '26 जनवरी 2010', '1 जुलाई 2011'],
      optionsEn: ['1 April 2010', '15 August 2009', '26 January 2010', '1 July 2011'],
      correctOptionIndex: 0,
      explanationHi: 'RTE अधिनियम 2009 संसद में अगस्त 2009 में पारित हुआ तथा 1 अप्रैल 2010 से संपूर्ण भारत (तत्कालीन जम्मू-कश्मीर को छोड़कर) में लागू हुआ।',
      explanationEn: 'The RTE Act 2009 came into force on 1 April 2010, guaranteeing free compulsory education for ages 6–14.'
    },
    {
      subject: 'cdp',
      questionHi: 'इवान पावलव का शास्त्रीय अनुबंधन (Classical Conditioning) प्रयोग किस प्राणी पर किया गया था?',
      questionEn: 'Ivan Pavlov conducted his Classical Conditioning experiment on which animal?',
      optionsHi: ['बिल्ली पर', 'कुत्ते पर', 'कबूतर पर', 'चिंपैंजी पर'],
      optionsEn: ['Cat', 'Dog', 'Pigeon', 'Chimpanzee'],
      correctOptionIndex: 1,
      explanationHi: 'रूसी शरीरविज्ञानी इवान पावलव ने कुत्ते की लार ग्रंथि व घंटी की ध्वनि पर शास्त्रीय अनुबंधन का प्रयोग किया।',
      explanationEn: 'Pavlov studied salivation reflexes in dogs by pairing a bell (conditioned stimulus) with food.'
    },
    {
      subject: 'cdp',
      questionHi: 'बी. एफ. स्किनर द्वारा प्रतिपादित अधिगम सिद्धांत को क्या कहा जाता है?',
      questionEn: 'What is B. F. Skinner’s theory of learning called?',
      optionsHi: ['अंतर्दृष्टि अधिगम', 'क्रिया-प्रसूत अनुबंधन (Operant Conditioning)', 'सामाजिक अधिगम', 'प्रयास एवं त्रुटि'],
      optionsEn: ['Insight Learning', 'Operant Conditioning', 'Social Learning', 'Trial and Error'],
      correctOptionIndex: 1,
      explanationHi: 'स्किनर ने चूहों व कबूतरों पर प्रयोग कर क्रिया-प्रसूत अनुबंधन (Operant/Instrumental Conditioning) और पुनर्बलन का सिद्धांत दिया।',
      explanationEn: 'Skinner formulated Operant Conditioning, highlighting how reinforcement and punishment shape voluntary behavior.'
    },
    {
      subject: 'cdp',
      questionHi: 'अल्बर्ट बंडूरा का सामाजिक अधिगम सिद्धांत मुख्यतः किस प्रक्रिया पर बल देता है?',
      questionEn: 'Albert Bandura’s Social Learning Theory primarily emphasizes which mechanism?',
      optionsHi: ['अवलोकन और अनुकरण (Observation & Modeling)', 'अचेतन मन', 'जैविक प्रतिवर्त', 'रटकर याद करना'],
      optionsEn: ['Observation, Imitation, and Modeling', 'Unconscious drives', 'Biological reflexes', 'Rote memorization'],
      correctOptionIndex: 0,
      explanationHi: 'बंडूरा के बोबो डॉल प्रयोग से सिद्ध हुआ कि बच्चे दूसरों के व्यवहार का अवलोकन (Observation) और अनुकरण करके सीखते हैं।',
      explanationEn: 'Bandura’s Bobo Doll experiments showed children acquire behaviors by observing and modeling others.'
    },
    {
      subject: 'cdp',
      questionHi: 'समीपस्थ विकास का क्षेत्र (ZPD) की अवधारणा किस मनोवैज्ञानिक ने दी?',
      questionEn: 'Who introduced the concept of the Zone of Proximal Development (ZPD)?',
      optionsHi: ['जीन पियाजे', 'लेव वायगोत्स्की', 'जेरोम ब्रूनर', 'सिगमंड फ्रायड'],
      optionsEn: ['Jean Piaget', 'Lev Vygotsky', 'Jerome Bruner', 'Sigmund Freud'],
      correctOptionIndex: 1,
      explanationHi: 'ZPD वह अंतर है जो बालक स्वयं कर सकता है और जो वह किसी सक्षम मार्गदर्शक (MKO) की सहायता से कर सकता है।',
      explanationEn: 'Vygotsky defined ZPD as the gap between independent problem-solving and potential with adult/peer guidance.'
    },
    {
      subject: 'cdp',
      questionHi: 'सतत एवं व्यापक मूल्यांकन (CCE) में "व्यापक" शब्द का अर्थ क्या है?',
      questionEn: 'In Continuous and Comprehensive Evaluation (CCE), what does "Comprehensive" signify?',
      optionsHi: ['केवल वार्षिक परीक्षा', 'शैक्षिक और सह-शैक्षिक दोनों क्षेत्रों का आकलन', 'केवल लिखित परीक्षा', 'केवल मौखिक प्रश्न'],
      optionsEn: ['Annual exam only', 'Assessment of both Scholastic and Co-Scholastic domains', 'Written tests only', 'Oral quizzes only'],
      correctOptionIndex: 1,
      explanationHi: 'CCE में व्यापक का अर्थ बच्चे के संज्ञानात्मक, भावात्मक और मनोगत्यात्मक (शैक्षिक व सह-शैक्षिक) समग्र विकास का मूल्यांकन है।',
      explanationEn: 'Comprehensive evaluation covers both academic/scholastic subjects and co-scholastic life skills, attitudes, and arts.'
    },
    {
      subject: 'cdp',
      questionHi: 'गैस्टाल्टवाद के अनुसार "अंतर्दृष्टि सिद्धांत" (Insight Theory) के प्रतिपादक कौन थे?',
      questionEn: 'Who proposed the Gestalt "Insight Theory" of learning?',
      optionsHi: ['वोल्फगैंग कोहलर', 'विलियम वुंट', 'जॉन वॉटसन', 'एडवर्ड टॉलमैन'],
      optionsEn: ['Wolfgang Kohler', 'Wilhelm Wundt', 'John Watson', 'Edward Tolman'],
      correctOptionIndex: 0,
      explanationHi: 'कोहलर ने सुल्तान नामक चिंपैंजी पर प्रयोग करके सिद्ध किया कि सीखना अचानक प्राप्त सूझ (Insight) से होता है।',
      explanationEn: 'Wolfgang Kohler studied Sultan the chimpanzee to show learning happens through sudden perceptual insight.'
    },
    {
      subject: 'cdp',
      questionHi: 'NCF 2005 के अनुसार शिक्षक की भूमिका कक्षा में कैसी होनी चाहिए?',
      questionEn: 'According to NCF 2005, what should be the teacher’s primary role in the classroom?',
      optionsHi: ['तानाशाह की', 'सुगमकर्ता / मार्गदर्शक (Facilitator)', 'केवल व्याख्यानकर्ता की', 'अनुशासन अधिकारी की'],
      optionsEn: ['Authoritarian controller', 'Facilitator of knowledge construction', 'Passive lecturer', 'Disciplinary warden'],
      correctOptionIndex: 1,
      explanationHi: 'राष्ट्रीय पाठ्यचर्या रूपरेखा (NCF 2005) बाल-केंद्रित शिक्षा में शिक्षक को ज्ञान के निर्माण में एक सुगमकर्ता (Facilitator) मानती है।',
      explanationEn: 'NCF 2005 positions the teacher as a facilitator who helps learners actively construct knowledge.'
    },
    {
      subject: 'cdp',
      questionHi: 'बेंजामिन ब्लूम के वर्गीकरण (Bloom’s Taxonomy) में संज्ञानात्मक पक्ष का सर्वोच्च स्तर कौन सा है?',
      questionEn: 'Which is the highest cognitive level in revised Bloom’s Taxonomy (Anderson & Krathwohl)?',
      optionsHi: ['स्मरण (Remembering)', 'विश्लेषण (Analyzing)', 'सृजन (Creating)', 'समझना (Understanding)'],
      optionsEn: ['Remembering', 'Analyzing', 'Creating', 'Understanding'],
      correctOptionIndex: 2,
      explanationHi: 'संशोधित ब्लूम टैक्सोनॉमी के 6 स्तर: स्मरण -> समझ -> अनुप्रयोग -> विश्लेषण -> मूल्यांकन -> सृजन (Creating) सर्वोच्च है।',
      explanationEn: 'Revised Bloom’s Taxonomy ascends from Remembering through Evaluating up to Creating at the apex.'
    },
    {
      subject: 'cdp',
      questionHi: 'बुद्धि लब्धि (IQ) ज्ञात करने का सही सूत्र (स्टर्न और टर्मन के अनुसार) क्या है?',
      questionEn: 'What is the standard formula for calculating Intelligence Quotient (IQ)?',
      optionsHi: ['(CA / MA) × 100', '(MA / CA) × 100', 'MA × CA × 100', '(MA + CA) / 100'],
      optionsEn: ['(CA / MA) × 100', '(MA / CA) × 100', 'MA × CA × 100', '(MA + CA) / 100'],
      correctOptionIndex: 1,
      explanationHi: 'IQ = (मानसिक आयु Mental Age / वास्तविक आयु Chronological Age) × 100। टर्मन ने 1916 में 100 से गुणा जोड़ा।',
      explanationEn: 'IQ equals (Mental Age / Chronological Age) × 100, standardized by Lewis Terman in 1916.'
    },
    {
      subject: 'cdp',
      questionHi: 'मूर्त संक्रियात्मक अवस्था (7–11 वर्ष) की प्रमुख विशेषता क्या है?',
      questionEn: 'Which ability characterizes Piaget’s Concrete Operational Stage (7–11 years)?',
      optionsHi: ['संरक्षण, वर्गीकरण व क्रमबद्धता (Conservation & Reversibility)', 'अमूर्त परिकल्पनात्मक चिंतन', 'अहंकेंद्रिता (Egocentrism)', 'जीववाद (Animism)'],
      optionsEn: ['Conservation, Classification, and Reversibility', 'Abstract hypothetical reasoning', 'Pre-operational Egocentrism', 'Animism'],
      correctOptionIndex: 0,
      explanationHi: '7–11 वर्ष के बालक ठोस वस्तुओं पर संरक्षण (Conservation), प्रतिवर्तिता (Reversibility) और वर्गीकरण कर पाते हैं।',
      explanationEn: 'Concrete operational children grasp conservation of mass/volume, reversibility, and logical classification.'
    },
    {
      subject: 'cdp',
      questionHi: 'रचनात्मक आकलन (Formative Assessment) का मुख्य उद्देश्य क्या होता है?',
      questionEn: 'What is the main purpose of Formative Assessment?',
      optionsHi: ['सत्र के अंत में ग्रेड देना', 'सीखने के दौरान सुधार और प्रतिपुष्टि (Feedback) प्रदान करना', 'छात्रों को अनुत्तीर्ण करना', 'केवल रैंक सूची बनाना'],
      optionsEn: ['Assigning final year grades', 'Providing ongoing feedback to improve learning during instruction', 'Failing weak students', 'Preparing final rank lists'],
      correctOptionIndex: 1,
      explanationHi: 'रचनात्मक आकलन "अधिगम के लिए आकलन" (Assessment FOR Learning) है जो शिक्षण प्रक्रिया में सुधार हेतु निरंतर किया जाता है।',
      explanationEn: 'Formative assessment is Assessment FOR Learning, giving timely feedback to refine teaching and learning.'
    },
    {
      subject: 'cdp',
      questionHi: 'डिस्ग्राफिया (Dysgraphia) किस प्रकार की कठिनाई को दर्शाता है?',
      questionEn: 'Dysgraphia refers to a specific learning difficulty in which area?',
      optionsHi: ['लेखन संबंधी अक्षमता (Writing difficulty)', 'पढ़ने में कठिनाई', 'बोलने में कठिनाई', 'चलने में कठिनाई'],
      optionsEn: ['Handwriting and written expression', 'Reading fluency', 'Oral speech', 'Walking'],
      correctOptionIndex: 0,
      explanationHi: 'डिस्ग्राफिया में बच्चे को अक्षर बनाने, वर्तनी लिखने और विचारों को कागज पर उतारने में कठिनाई होती है।',
      explanationEn: 'Dysgraphia impairs fine-motor writing skills, letter formation, and organizing thoughts on paper.'
    },
    {
      subject: 'cdp',
      questionHi: 'जेंडर (Gender) किस प्रकार की अवधारणा है?',
      questionEn: 'Gender is predominantly understood as what type of construct?',
      optionsHi: ['जैविक अवधारणा', 'सामाजिक-सांस्कृतिक संरचना (Social Construct)', 'आनुवंशिक गुण', 'शारीरिक लक्षण'],
      optionsEn: ['Purely biological trait', 'A Social and Cultural Construct', 'Genetic mutation', 'Anatomical trait'],
      correctOptionIndex: 1,
      explanationHi: 'लिंग (Sex) जैविक है, जबकि जेंडर (Gender) समाज द्वारा निर्धारित भूमिकाओं और अपेक्षाओं की सामाजिक संरचना है।',
      explanationEn: 'Biological sex is anatomical, whereas gender refers to socially constructed roles, behaviors, and norms.'
    },
    {
      subject: 'cdp',
      questionHi: 'सृजनात्मकता (Creativity) मुख्य रूप से किस प्रकार के चिंतन से जुड़ी होती है?',
      questionEn: 'Creativity is most closely associated with which mode of thinking?',
      optionsHi: ['अभिसारी चिंतन (Convergent Thinking)', 'अपसारी चिंतन (Divergent Thinking)', 'रटंत स्मरण', 'यांत्रिक चिंतन'],
      optionsEn: ['Convergent Thinking', 'Divergent Thinking', 'Rote Recall', 'Mechanical Thinking'],
      correctOptionIndex: 1,
      explanationHi: 'गिलफोर्ड के अनुसार अपसारी चिंतन (Divergent Thinking) से एक ही समस्या के अनेक नवीन समाधान निकलते हैं।',
      explanationEn: 'J. P. Guilford linked creativity to Divergent Thinking, generating multiple novel solutions.'
    },
    {
      subject: 'cdp',
      questionHi: 'मास्लो के आवश्यकताओं के पदानुक्रम में सबसे निचला (आधारभूत) स्तर कौन सा है?',
      questionEn: 'Which need forms the base of Abraham Maslow’s Hierarchy of Needs?',
      optionsHi: ['आत्म-सिद्धि', 'शारीरिक आवश्यकताएं (Physiological Needs)', 'सम्मान की आवश्यकता', 'सुरक्षा की आवश्यकता'],
      optionsEn: ['Self-actualization', 'Physiological Needs (food, water, shelter)', 'Esteem Needs', 'Safety Needs'],
      correctOptionIndex: 1,
      explanationHi: 'मास्लो के पिरामिड का क्रम: शारीरिक -> सुरक्षा -> प्रेम/संबंध -> सम्मान -> आत्म-सिद्धि (Self-actualization)।',
      explanationEn: 'Maslow’s hierarchy builds upward from basic Physiological survival needs to Self-actualization.'
    },
    {
      subject: 'cdp',
      questionHi: 'आंतरिक अभिप्रेरणा (Intrinsic Motivation) का सर्वोत्तम उदाहरण कौन सा है?',
      questionEn: 'Which is the best example of Intrinsic Motivation?',
      optionsHi: ['ट्रॉफी जीतने के लिए पढ़ना', 'जिज्ञासा और आनंद के लिए कोई कहानी पढ़ना', 'डांट से बचने के लिए गृहकार्य करना', 'नकद पुरस्कार के लिए परीक्षा देना'],
      optionsEn: ['Studying only for a trophy', 'Reading a book out of pure curiosity and enjoyment', 'Doing homework to avoid scolding', 'Writing an exam solely for cash prize'],
      correctOptionIndex: 1,
      explanationHi: 'जब कार्य किसी बाहरी पुरस्कार या भय के बिना स्वतः की रुचि व संतुष्टि के लिए किया जाए तो वह आंतरिक अभिप्रेरणा है।',
      explanationEn: 'Intrinsic motivation stems from internal curiosity, mastery, and personal enjoyment without external rewards.'
    },
    {
      subject: 'cdp',
      questionHi: 'किंडरगार्टन (Kindergarten) शिक्षण प्रणाली के जनक कौन माने जाते हैं?',
      questionEn: 'Who is the founder of the Kindergarten system of early education?',
      optionsHi: ['फ्रेडरिक फ्रोबेल', 'मारिया मॉन्टेसरी', 'जॉन डीवी', 'रूसो'],
      optionsEn: ['Friedrich Froebel', 'Maria Montessori', 'John Dewey', 'Jean-Jacques Rousseau'],
      correctOptionIndex: 0,
      explanationHi: 'जर्मन शिक्षाविद् फ्रेडरिक फ्रोबेल ने बच्चों के बगीचे (Kindergarten) और खेल-खेल में सीखने (Gifts) की अवधारणा दी।',
      explanationEn: 'Friedrich Froebel coined Kindergarten ("children’s garden"), centering play, songs, and sensory gifts.'
    },
    {
      subject: 'cdp',
      questionHi: 'विकास किस दिशा में अग्रसर होता है जब वह सिर से पैर की ओर बढ़ता है?',
      questionEn: 'Development proceeding from head to toe follows which principle?',
      optionsHi: ['समीपदूराभिमुख (Proximodistal)', 'शीर्षगामी (Cephalocaudal)', 'वर्तुलाकार (Spiral)', 'अनिश्चित क्रम'],
      optionsEn: ['Proximodistal principle', 'Cephalocaudal principle', 'Spiral principle', 'Random sequence'],
      correctOptionIndex: 1,
      explanationHi: 'सिर से पैर की ओर विकास को शीर्षगामी (Cephalocaudal) तथा केंद्र से बाहर की ओर विकास को समीपदूराभिमुख (Proximodistal) कहते हैं।',
      explanationEn: 'Cephalocaudal moves head-to-toe, while Proximodistal radiates outward from the spinal center.'
    },
    {
      subject: 'cdp',
      questionHi: 'RTE अधिनियम 2009 के अनुसार प्राथमिक स्तर (कक्षा 1–5) पर छात्र-शिक्षक अनुपात (PTR) आदर्श रूप से कितना होना चाहिए?',
      questionEn: 'Under the RTE Act 2009, what is the standard Pupil-Teacher Ratio (PTR) at primary level (Grades 1–5)?',
      optionsHi: ['30:1', '40:1', '20:1', '50:1'],
      optionsEn: ['30:1', '40:1', '20:1', '50:1'],
      correctOptionIndex: 0,
      explanationHi: 'RTE 2009 की अनुसूची के अनुसार कक्षा 1 से 5 में 30 छात्रों पर 1 शिक्षक (30:1) तथा कक्षा 6–8 में 35:1 अनुपात निर्धारित है।',
      explanationEn: 'The RTE Act mandates a 30:1 pupil-teacher ratio for Classes 1–5 and 35:1 for Classes 6–8.'
    },
    {
      subject: 'cdp',
      questionHi: 'जेरोम ब्रूनर के संज्ञानात्मक विकास की तीन अवस्थाओं का सही क्रम क्या है?',
      questionEn: 'What is the correct order of Jerome Bruner’s three modes of cognitive representation?',
      optionsHi: ['सक्रिय (Enactive) -> प्रतिबिंबात्मक (Iconic) -> प्रतीकात्मक (Symbolic)', 'प्रतीकात्मक -> सक्रिय -> प्रतिबिंबात्मक', 'प्रतिबिंबात्मक -> प्रतीकात्मक -> सक्रिय', 'मूर्त -> अमूर्त -> संवेदी'],
      optionsEn: ['Enactive -> Iconic -> Symbolic', 'Symbolic -> Enactive -> Iconic', 'Iconic -> Symbolic -> Enactive', 'Concrete -> Abstract -> Sensory'],
      correctOptionIndex: 0,
      explanationHi: 'ब्रूनर के अनुसार बच्चा पहले क्रिया द्वारा (Enactive), फिर चित्र द्वारा (Iconic), और अंत में भाषा/प्रतीकों (Symbolic) द्वारा सीखता है।',
      explanationEn: 'Bruner’s modes progress from action-based Enactive, to image-based Iconic, to language-based Symbolic.'
    },
    {
      subject: 'cdp',
      questionHi: 'एरिक एरिकसन के मनो-सामाजिक विकास सिद्धांत के अनुसार किशोरावस्था (12–18 वर्ष) का मुख्य विकासात्मक संकट क्या है?',
      questionEn: 'According to Erik Erikson’s Psychosocial Theory, which crisis defines adolescence (ages 12–18)?',
      optionsHi: ['पहचान बनाम भूमिका भ्रम (Identity vs. Role Confusion)', 'विश्वास बनाम अविश्वास', 'पहल बनाम अपराधबोध', 'परिश्रम बनाम हीनता'],
      optionsEn: ['Identity vs. Role Confusion', 'Trust vs. Mistrust', 'Initiative vs. Guilt', 'Industry vs. Inferiority'],
      correctOptionIndex: 0,
      explanationHi: 'एरिकसन के 8 चरणों में किशोरावस्था का पाँचवाँ चरण "पहचान बनाम भूमिका भ्रम" है जहाँ किशोर अपनी पहचान व करियर लक्ष्य खोजते हैं।',
      explanationEn: 'Adolescents grapple with forging a coherent personal identity versus experiencing role confusion (Stage 5).'
    },
    {
      subject: 'cdp',
      questionHi: 'थॉर्नडाइक के "तत्परता के नियम" (Law of Readiness) का कक्षा शिक्षण में क्या अर्थ है?',
      questionEn: 'What does Edward Thorndike’s "Law of Readiness" signify in classroom learning?',
      optionsHi: ['सीखने के लिए बालक का मानसिक व शारीरिक रूप से तैयार होना आवश्यक है', 'बिना रुचि के दंड द्वारा सिखाना', 'केवल एक बार रटना पर्याप्त है', 'प्रतिक्रिया के बाद ही प्रश्न पूछना'],
      optionsEn: ['Learning succeeds best when the learner is mentally and physically prepared', 'Forcing study through fear without interest', 'Single rote repetition suffices', 'Ignoring student curiosity'],
      correctOptionIndex: 0,
      explanationHi: 'थॉर्नडाइक के मुख्य तीन नियमों (तत्परता, अभ्यास, प्रभाव) में तत्परता नियम बताता है कि जब विद्यार्थी सीखने को उत्सुक हो तभी अधिगम प्रभावी होता है।',
      explanationEn: 'Thorndike observed that when an organism is ready to act, doing so satisfies learning; forcing unreadiness causes frustration.'
    },
    {
      subject: 'cdp',
      questionHi: 'लिखने में कठिनाई, खराब लिखावट और अक्षरों के आकार में असंतुलन किस अधिगम अक्षमता (Learning Disability) के लक्षण हैं?',
      questionEn: 'Difficulty with handwriting, spacing, and translating thoughts onto paper indicates which learning disability?',
      optionsHi: ['डिसग्राफिया (Dysgraphia)', 'डिस्लेक्सिया (Dyslexia - पठन अक्षमता)', 'डिसकैलकुलिया (गणितीय अक्षमता)', 'अफेज्या (भाषा संप्रेषण विकार)'],
      optionsEn: ['Dysgraphia', 'Dyslexia', 'Dyscalculia', 'Aphasia'],
      correctOptionIndex: 0,
      explanationHi: 'डिसग्राफिया लेखन संबंधी, डिस्लेक्सिया पठन संबंधी, डिसकैलकुलिया गणना संबंधी तथा अफेज्या मौखिक भाषा संप्रेषण संबंधी विकार है।',
      explanationEn: 'Dysgraphia impairs writing/fine motor expression, whereas Dyslexia impacts reading and Dyscalculia affects numeracy.'
    },
    {
      subject: 'cdp',
      questionHi: 'लॉरेंस कोहलबर्ग के नैतिक विकास के किस स्तर में बालक नियमों का पालन केवल दंड से बचने या पुरस्कार पाने के लिए करता है?',
      questionEn: 'At which level of Lawrence Kohlberg’s moral development do children obey rules purely to avoid punishment or gain rewards?',
      optionsHi: ['पूर्व-परंपरागत स्तर (Pre-conventional Level)', 'परंपरागत स्तर (Conventional Level)', 'उत्तर-परंपरागत स्तर (Post-conventional Level)', 'सार्वभौमिक नैतिक स्तर'],
      optionsEn: ['Pre-conventional Level', 'Conventional Level', 'Post-conventional Level', 'Universal Ethical Stage'],
      correctOptionIndex: 0,
      explanationHi: 'पूर्व-परंपरागत स्तर (4–10 वर्ष) में नैतिकता बाहरी परिणामों—दंड से बचाव व स्व-लाभ—द्वारा नियंत्रित होती है।',
      explanationEn: 'Pre-conventional morality evaluates actions solely by external consequences like punishment avoidance or personal reward.'
    },
    {
      subject: 'cdp',
      questionHi: 'संशोधित ब्लूम वर्गीकरण (Revised Bloom’s Taxonomy - एंडरसन व क्रैथवहोल 2001) में संज्ञानात्मक पक्ष का सर्वोच्च स्तर क्या है?',
      questionEn: 'In Anderson & Krathwohl’s Revised Bloom’s Taxonomy (2001), which is the highest cognitive category?',
      optionsHi: ['सृजन करना (Creating)', 'मूल्यांकन करना (Evaluating)', 'विश्लेषण करना (Analyzing)', 'याद करना (Remembering)'],
      optionsEn: ['Creating', 'Evaluating', 'Analyzing', 'Remembering'],
      correctOptionIndex: 0,
      explanationHi: '2001 के संशोधन में शीर्ष दो स्तरों का क्रम बदलकर "Evaluating" से ऊपर "Creating" (सृजन) को सर्वोच्च स्तर बनाया गया।',
      explanationEn: 'The 2001 revision shifted cognitive categories to verbs and placed Creating at the apex above Evaluating.'
    },
    {
      subject: 'cdp',
      questionHi: 'हावर्ड गार्डनर के बहु-बुद्धि सिद्धांत के अनुसार अंतरवैयक्तिक बुद्धि (Interpersonal Intelligence) किन व्यक्तियों में प्रबल होती है?',
      questionEn: 'According to Howard Gardner, which professionals demonstrate high Interpersonal Intelligence?',
      optionsHi: ['परामर्शदाता, शिक्षक व सामाजिक कार्यकर्ता जो दूसरों की भावनाओं को समझते हैं', 'केवल एकाकी वैज्ञानिक', 'केवल मूर्तिकार व वास्तुकार', 'केवल संगीतकार'],
      optionsEn: ['Counselors, teachers, and social leaders sensitive to others’ moods and motives', 'Solitary computer programmers', 'Sculptors and pilots', 'Classical soloists'],
      correctOptionIndex: 0,
      explanationHi: 'Interpersonal बुद्धि दूसरों के भावों, अभिप्रेरणाओं व व्यवहार को समझने की क्षमता है, जबकि Intrapersonal आत्म-बोध से जुड़ी है।',
      explanationEn: 'Interpersonal intelligence reflects empathy and skill in understanding other people, distinct from Intrapersonal self-awareness.'
    },
    {
      subject: 'cdp',
      questionHi: 'रॉबर्ट गैग्ने (Robert Gagné) के अधिगम सोपानिकी (Hierarchy of Learning) में सबसे निम्न तथा सबसे उच्च स्तर क्रमशः कौन से हैं?',
      questionEn: 'In Robert Gagné’s 8-step Hierarchy of Learning, what are the lowest and highest types of learning?',
      optionsHi: ['संकेत अधिगम (सबसे निम्न) तथा समस्या समाधान अधिगम (सबसे उच्च)', 'शाब्दिक साहचर्य तथा उद्दीपक-अनुक्रिया', 'श्रृंखला अधिगम तथा नियम अधिगम', 'विभेदन अधिगम तथा संप्रत्यय अधिगम'],
      optionsEn: ['Signal Learning (lowest) and Problem Solving (highest)', 'Verbal Association and S-R Learning', 'Chaining and Rule Learning', 'Discrimination and Concept Learning'],
      correctOptionIndex: 0,
      explanationHi: 'गैग्ने की 8 सोपानों वाली श्रेणी संकेत अधिगम (Signal) से प्रारंभ होकर क्रमशः उच्च स्तर पर समस्या समाधान (Problem Solving) पर समाप्त होती है।',
      explanationEn: 'Gagné’s cumulative hierarchy climbs from Signal Learning (Level 1) up to Problem Solving (Level 8).'
    },
    {
      subject: 'cdp',
      questionHi: 'समावेशी कक्षा में विविध आवश्यकताओं वाले छात्रों (CWSN) के लिए सर्वोत्तम शिक्षण रणनीति कौन सी है?',
      questionEn: 'Which instructional practice best supports diverse learners and Children With Special Needs (CWSN) in an inclusive classroom?',
      optionsHi: ['विभेदित अनुदेशन (Differentiated Instruction) व यूनिवर्सल डिजाइन फॉर लर्निंग (UDL)', 'सभी छात्रों को एकसमान गति से रटवाना', 'विशेष बच्चों को अलग कमरे में बैठाना', 'केवल लिखित परीक्षा लेना'],
      optionsEn: ['Differentiated Instruction and Universal Design for Learning (UDL)', 'Uniform rote pacing for everyone', 'Segregating CWSN into separate blocks', 'Written-only tests'],
      correctOptionIndex: 0,
      explanationHi: 'UDL व विभेदित शिक्षण सामग्री, प्रक्रिया और अभिव्यक्ति के बहु-विकल्प देकर प्रत्येक शिक्षार्थी की सहभागिता सुनिश्चित करते हैं।',
      explanationEn: 'UDL and differentiated instruction offer multiple pathways for engagement, representation, and expression.'
    },
    {
      subject: 'cdp',
      questionHi: 'RTE अधिनियम 2009 की धारा 21 के अनुसार विद्यालय प्रबंधन समिति (SMC) में कम से कम कितने प्रतिशत सदस्य माता-पिता/अभिभावक होने चाहिए?',
      questionEn: 'Under Section 21 of the RTE Act 2009, at least what proportion of the School Management Committee (SMC) must be parents or guardians?',
      optionsHi: ['75% (तीन-चौथाई सदस्य)', '25% सदस्य', '50% सदस्य', '10% सदस्य'],
      optionsEn: ['75% (three-fourths of total members)', '25%', '50%', '10%'],
      correctOptionIndex: 0,
      explanationHi: 'RTE धारा 21 के तहत SMC में 75% सदस्य विद्यालय में पढ़ने वाले बच्चों के माता-पिता/अभिभावक होते हैं तथा 50% महिला भागीदारी अनिवार्य है।',
      explanationEn: 'Section 21 mandates that three-fourths (75%) of SMC members be parents/guardians, with 50% representation of women.'
    },
    {
      subject: 'cdp',
      questionHi: 'अल्बर्ट बंडुरा के सामाजिक अधिगम सिद्धांत (Social Learning Theory) की चार प्रमुख प्रक्रियाओं का सही क्रम क्या है?',
      questionEn: 'What is the correct sequence of the four observational learning processes in Albert Bandura’s theory?',
      optionsHi: ['अवधान -> धारण -> पुनरुत्पादन -> अभिप्रेरणा', 'धारण -> अवधान -> अभिप्रेरणा -> पुनरुत्पादन', 'अभिप्रेरणा -> अवधान -> धारण -> पुनरुत्पादन', 'पुनरुत्पादन -> धारण -> अवधान -> अभिप्रेरणा'],
      optionsEn: ['Attention -> Retention -> Reproduction -> Motivation', 'Retention -> Attention -> Motivation -> Reproduction', 'Motivation -> Attention -> Retention -> Reproduction', 'Reproduction -> Retention -> Attention -> Motivation'],
      correctOptionIndex: 0,
      explanationHi: 'प्रेक्षणात्मक अधिगम (Modeling) में बालक पहले मॉडल पर ध्यान देता है (Attention), स्मृति में रखता है (Retention), दोहराता है (Reproduction) और पुनर्बलन से प्रेरित होता है (Motivation)।',
      explanationEn: 'Observational learning requires Attention, Retention in memory, Motor Reproduction, and Motivation.'
    },
  ],

  hindi: [
    {
      subject: 'hindi',
      questionHi: '‘पवन’ शब्द का सही संधि विच्छेद क्या होगा?',
      questionEn: 'What is the correct Sandhi Viched of the Hindi word "पवन"?',
      optionsHi: ['पो + अन (अयादि संधि)', 'पौ + अन', 'पव + अन', 'पा + वन'],
      optionsEn: ['पो + अन (Ayadi Sandhi)', 'पौ + अन', 'पव + अन', 'पा + वन'],
      correctOptionIndex: 0,
      explanationHi: '‘पवन’ में अयादि स्वर संधि है: ओ + अ = अव् + अ = पवन। जबकि ‘पावन’ का विच्छेद ‘पौ + अन’ होता है।',
      explanationEn: '"Pawan" splits into पो + अन by Ayadi vowel Sandhi (O + A = Av).'
    },
    {
      subject: 'hindi',
      questionHi: 'नोम चॉम्स्की के अनुसार बच्चों में भाषा अर्जन क्षमता (LAD) कैसी होती है?',
      questionEn: 'According to Noam Chomsky, how does a child possess Language Acquisition Device (LAD)?',
      optionsHi: ['जन्मजात (Innate)', 'केवल अनुकरण से अर्जित', 'स्कूल में रटाई गई', 'अस्थायी'],
      optionsEn: ['Innate / Inborn', 'Solely acquired by imitation', 'Memorized only in school', 'Temporary'],
      correctOptionIndex: 0,
      explanationHi: 'चॉम्स्की का मानना है कि मानव मस्तिष्क में जन्म से ही एक सार्वभौमिक व्याकरण व भाषा अर्जन तंत्र (LAD) मौजूद होता है।',
      explanationEn: 'Noam Chomsky proposed that children have an innate biological capacity (LAD) to acquire language.'
    },
    {
      subject: 'hindi',
      questionHi: '‘यथाशक्ति’ शब्द में कौन सा समास है?',
      questionEn: 'Which Samas (compound) is present in the word "यथाशक्ति"?',
      optionsHi: ['अव्ययीभाव समास', 'तत्पुरुष समास', 'द्वंद्व समास', 'बहुव्रीहि समास'],
      optionsEn: ['Avyayibhav Samas', 'Tatpurush Samas', 'Dvandva Samas', 'Bahuvrihi Samas'],
      correctOptionIndex: 0,
      explanationHi: 'जहाँ पहला पद अव्यय या उपसर्ग (जैसे यथा, प्रति, आ, भर) हो और प्रधान हो, वहाँ अव्ययीभाव समास होता है (शक्ति के अनुसार)।',
      explanationEn: 'With an indeclinable prefix "यथा" as the first dominant member, "यथाशक्ति" is Avyayibhav Samas.'
    },
    {
      subject: 'hindi',
      questionHi: 'भाषा के चार प्रमुख कौशलों (LSRW) का स्वाभाविक क्रम क्या है?',
      questionEn: 'What is the natural sequence of the four primary language skills?',
      optionsHi: ['सुनना, बोलना, पढ़ना, लिखना', 'लिखना, पढ़ना, बोलना, सुनना', 'पढ़ना, लिखना, सुनना, बोलना', 'बोलना, सुनना, लिखना, पढ़ना'],
      optionsEn: ['Listening, Speaking, Reading, Writing', 'Writing, Reading, Speaking, Listening', 'Reading, Writing, Listening, Speaking', 'Speaking, Listening, Writing, Reading'],
      correctOptionIndex: 0,
      explanationHi: 'बच्चा पहले भाषा सुनता है, फिर बोलता है, तत्पश्चात पढ़ना और अंत में लिखना सीखता है (सुबोपलि)।',
      explanationEn: 'Natural language acquisition progresses through Listening -> Speaking -> Reading -> Writing.'
    },
    {
      subject: 'hindi',
      questionHi: 'निम्नलिखित में से ‘क’, ‘ख’, ‘ग’, ‘घ’ का उच्चारण स्थान कौन सा है?',
      questionEn: 'What is the place of articulation for the Hindi consonants क, ख, ग, घ?',
      optionsHi: ['कंठ्य (Velar/Guttural)', 'तालव्य (Palatal)', 'मूर्धन्य (Retroflex)', 'दंत्य (Dental)'],
      optionsEn: ['Velar (कंठ्य)', 'Palatal (तालव्य)', 'Retroflex (मूर्धन्य)', 'Dental (दंत्य)'],
      correctOptionIndex: 0,
      explanationHi: '‘अकुहविसर्जनीयानां कण्ठः’ सूत्र के अनुसार क-वर्ग (क, ख, ग, घ, ङ) का उच्चारण स्थान कंठ है।',
      explanationEn: 'The entire क-group (Velar stops) is articulated from the throat/soft palate (कंठ).'
    },
    {
      subject: 'hindi',
      questionHi: '‘तत्सम’ शब्द किसे कहते हैं?',
      questionEn: 'What are "Tatsam" words in Hindi vocabulary?',
      optionsHi: ['जो संस्कृत से बिना परिवर्तन सीधे हिंदी में आए हों', 'जो ग्रामीण बोलियों से बने हों', 'जो अंग्रेजी से आए हों', 'जो विकृत होकर बदले हों'],
      optionsEn: ['Sanskrit words used unchanged in Hindi', 'Rural dialect words', 'English loanwords', 'Phonologically altered words'],
      correctOptionIndex: 0,
      explanationHi: 'तत् + सम (उसके समान) अर्थात वे संस्कृत शब्द जो बिना किसी रूप परिवर्तन के हिंदी में प्रयुक्त होते हैं (जैसे अग्नि, दुग्ध)।',
      explanationEn: 'Tatsam ("like that") refers to original Sanskrit words adopted directly into Hindi without alteration.'
    },
    {
      subject: 'hindi',
      questionHi: 'उपचारात्मक शिक्षण (Remedial Teaching) का आधार क्या होता है?',
      questionEn: 'What forms the prerequisite basis for Remedial Teaching in Hindi?',
      optionsHi: ['निदानात्मक परीक्षण (Diagnostic Testing)', 'वार्षिक परीक्षा', 'दंड प्रणाली', 'रटंत पाठ'],
      optionsEn: ['Diagnostic Testing', 'Annual final exam', 'Punitive grading', 'Rote drill'],
      correctOptionIndex: 0,
      explanationHi: 'पहले निदानात्मक परीक्षण (Diagnosis) से छात्र की अशुद्धि का कारण खोजा जाता है, फिर उपचारात्मक शिक्षण (Remedy) द्वारा उसे दूर किया जाता है।',
      explanationEn: 'Diagnostic assessment identifies specific learning gaps before Remedial Teaching addresses them.'
    },
    {
      subject: 'hindi',
      questionHi: '‘आँख का तारा होना’ मुहावरे का सही अर्थ क्या है?',
      questionEn: 'What is the correct meaning of the Hindi idiom "आँख का तारा होना"?',
      optionsHi: ['बहुत प्यारा होना', 'आँख में दर्द होना', 'धोखा देना', 'बहुत गुस्सा होना'],
      optionsEn: ['To be extremely dear / beloved', 'To have eye pain', 'To deceive someone', 'To get angry'],
      correctOptionIndex: 0,
      explanationHi: '‘आँख का तारा होना’ का अर्थ है अत्यंत प्रिय या दुलारा होना।',
      explanationEn: 'The idiom translates figuratively to "apple of one’s eye" — someone deeply cherished.'
    },
    {
      subject: 'hindi',
      questionHi: '‘शृंगार रस’ का स्थायी भाव क्या होता है?',
      questionEn: 'What is the Sthayi Bhava (permanent emotion) of Shringar Rasa?',
      optionsHi: ['रति (प्रेम)', 'हास्य', 'शोक', 'क्रोध'],
      optionsEn: ['Rati (Love/Affection)', 'Laughter', 'Grief', 'Anger'],
      correctOptionIndex: 0,
      explanationHi: 'शृंगार रस को रसराज कहा जाता है तथा इसका स्थायी भाव ‘रति’ है। करुण का शोक और रौद्र का क्रोध है।',
      explanationEn: 'Shringar Rasa has Rati (love) as its permanent emotional foundation.'
    },
    {
      subject: 'hindi',
      questionHi: 'हिंदी वर्णमाला में कुल कितने ‘अंतःस्थ व्यंजन’ हैं?',
      questionEn: 'How many Antahstha Vyanjan (approximant consonants) exist in Hindi?',
      optionsHi: ['4 (य, र, ल, व)', '3', '5', '6'],
      optionsEn: ['4 (य, र, ल, व)', '3', '5', '6'],
      correctOptionIndex: 0,
      explanationHi: 'य, र, ल, व चार अंतःस्थ व्यंजन हैं तथा श, ष, स, ह चार ऊष्म व्यंजन हैं।',
      explanationEn: 'There are 4 Antahstha consonants: य, र, ल, व.'
    },
    {
      subject: 'hindi',
      questionHi: '‘चौराहा’ शब्द में कौन सा समास प्रयुक्त है?',
      questionEn: 'Which Samas is exemplified by the word "चौराहा"?',
      optionsHi: ['द्विगु समास', 'कर्मधारय समास', 'द्वंद्व समास', 'अव्ययीभाव समास'],
      optionsEn: ['Dvigu Samas', 'Karmadharaya Samas', 'Dvandva Samas', 'Avyayibhav Samas'],
      correctOptionIndex: 0,
      explanationHi: 'जिस समास का पहला पद संख्यावाचक हो (चार राहों का समूह = चौराहा), वह द्विगु समास कहलाता है।',
      explanationEn: 'When the initial component denotes a numeral ("चार"), the compound is Dvigu Samas.'
    },
    {
      subject: 'hindi',
      questionHi: 'लेखन कौशल का आकलन करने का सबसे प्रभावी तरीका क्या है?',
      questionEn: 'What is the most effective way to assess Writing Skills in primary classes?',
      optionsHi: ['बच्चों को अपने अनुभव मौलिक रूप से लिखने देना', 'सुलेख की नकल करवाना', 'शब्दकोश रटवाना', 'बहुविकल्पीय प्रश्न पूछना'],
      optionsEn: ['Letting students express original experiences in writing', 'Copying handwriting sheets', 'Memorizing dictionary lists', 'Giving MCQs only'],
      correctOptionIndex: 0,
      explanationHi: 'मौलिक अभिव्यक्ति व अनुभवों का लेखन बच्चों की वास्तविक लेखन व विचार संगठन क्षमता को परखता है।',
      explanationEn: 'Authentic expression of personal experiences measures genuine composition and ideation.'
    },
    {
      subject: 'hindi',
      questionHi: '‘कनक-कनक ते सौ गुनी, मादकता अधिकाय’ पंक्ति में कौन सा अलंकार है?',
      questionEn: 'Which Alankar (figure of speech) appears in "कनक-कनक ते सौ गुनी"?',
      optionsHi: ['यमक अलंकार', 'उपमा अलंकार', 'अनुप्रास अलंकार', 'उत्प्रेक्षा अलंकार'],
      optionsEn: ['Yamak Alankar', 'Upama Alankar', 'Anupras Alankar', 'Utpreksha Alankar'],
      correctOptionIndex: 0,
      explanationHi: 'जहाँ एक ही शब्द (कनक) की आवृत्ति एक से अधिक बार हो और हर बार अर्थ भिन्न हो (सोना व धतूरा), वहाँ यमक अलंकार होता है।',
      explanationEn: 'Repeated words carrying distinct meanings each time ("gold" and "datura") exemplify Yamak Alankar.'
    },
    {
      subject: 'hindi',
      questionHi: '‘प्रत्यय’ शब्द में कहाँ जुड़ते हैं?',
      questionEn: 'Where is a suffix (प्रत्यय) attached in a Hindi word?',
      optionsHi: ['मूल शब्द के अंत में', 'मूल शब्द के प्रारंभ में', 'वाक्य के मध्य में', 'अव्यय से पहले'],
      optionsEn: ['At the end of a root word', 'At the beginning of a root word', 'In the middle of a sentence', 'Before a conjunction'],
      correctOptionIndex: 0,
      explanationHi: 'जो शब्दांश शब्द के अंत में लगकर नया अर्थ या रूप बनाते हैं उन्हें प्रत्यय, तथा जो प्रारंभ में जुड़ते हैं उन्हें उपसर्ग कहते हैं।',
      explanationEn: 'Suffixes (प्रत्यय) attach to the end of root words, whereas prefixes (उपसर्ग) attach at the beginning.'
    },
    {
      subject: 'hindi',
      questionHi: 'बहुभाषिक कक्षा (Multilingual Classroom) में शिक्षक को बच्चे की मातृभाषा के प्रति कैसा दृष्टिकोण रखना चाहिए?',
      questionEn: 'In a multilingual classroom, how should a teacher treat a child’s mother tongue?',
      optionsHi: ['एक संसाधन (Resource) के रूप में स्वीकार करना चाहिए', 'कक्षा में बोलने पर रोक लगानी चाहिए', 'बाधा मानना चाहिए', 'अनदेखा करना चाहिए'],
      optionsEn: ['Accept and utilize it as a learning resource', 'Ban its use in class', 'Treat it as a barrier', 'Ignore it completely'],
      correctOptionIndex: 0,
      explanationHi: 'NCF 2005 व NEP 2020 के अनुसार बहुभाषिकता एक संज्ञानात्मक संसाधन है जो नई भाषा सीखने में सेतु का कार्य करती है।',
      explanationEn: 'Multilingualism acts as a cognitive resource and bridge toward mastering additional languages.'
    },
    {
      subject: 'hindi',
      questionHi: '‘कारक’ के हिंदी व्याकरण में कुल कितने भेद माने गए हैं?',
      questionEn: 'How many Karak (grammatical cases) are recognized in Hindi grammar?',
      optionsHi: ['8', '6', '7', '10'],
      optionsEn: ['8', '6', '7', '10'],
      correctOptionIndex: 0,
      explanationHi: 'हिंदी में 8 कारक हैं: कर्ता, कर्म, करण, संप्रदान, अपादान, संबंध, अधिकरण और संबोधन।',
      explanationEn: 'Hindi grammar categorizes 8 Karak cases including Karta, Karma, Karana, Sampradan, Apadan, Sambandh, Adhikaran, Sambodhan.'
    },
    {
      subject: 'hindi',
      questionHi: 'प्राथमिक स्तर पर भाषा शिक्षण में चित्र व कहानी की पुस्तकें क्यों महत्वपूर्ण हैं?',
      questionEn: 'Why are picture storybooks critical in primary language classrooms?',
      optionsHi: ['कल्पनाशीलता, शब्द भंडार व अर्थ ग्रहण को बढ़ावा देने के लिए', 'केवल समय बिताने के लिए', 'रटने की आदत डालने के लिए', 'अलंकार याद कराने के लिए'],
      optionsEn: ['To spark imagination, vocabulary, and contextual comprehension', 'Only to pass time', 'To encourage rote memorization', 'To memorize poetic figures'],
      correctOptionIndex: 0,
      explanationHi: 'सचित्र कहानियाँ बच्चों की जिज्ञासा, पठन रुचि और संदर्भ से अर्थ निकालने की क्षमता को स्वाभाविक रूप से विकसित करती हैं।',
      explanationEn: 'Illustrated stories naturally cultivate reading interest, imagination, and contextual meaning-making.'
    },
    {
      subject: 'hindi',
      questionHi: '‘अमृत’ शब्द का सही पर्यायवाची कौन सा नहीं है?',
      questionEn: 'Which of the following is NOT a synonym for "अमृत" (nectar)?',
      optionsHi: ['पीयूष', 'सुधा', 'अमी', 'गरल'],
      optionsEn: ['पीयूष', 'सुधा', 'अमी', 'गरल'],
      correctOptionIndex: 3,
      explanationHi: 'पीयूष, सुधा, अमी, सोम अमृत के पर्यायवाची हैं; जबकि ‘गरल’ विष (जहर) का पर्यायवाची है।',
      explanationEn: '"गरल" means poison (the antonym of अमृत), whereas पीयूष, सुधा, and अमी mean nectar.'
    },
    {
      subject: 'hindi',
      questionHi: 'मौन पठन (Silent Reading) का मुख्य लाभ क्या होता है?',
      questionEn: 'What is the chief advantage of Silent Reading (मौन पठन)?',
      optionsHi: ['गहन अर्थ ग्रहण और पठन गति में वृद्धि', 'उच्चारण अभ्यास', 'शोर करना', 'लेखन सुधार'],
      optionsEn: ['Deep comprehension and faster reading speed', 'Pronunciation drill', 'Vocal loudness', 'Handwriting neatness'],
      correctOptionIndex: 0,
      explanationHi: 'मौन पठन से पाठक एकाग्र होकर कम समय में अधिक गहन अर्थ ग्रहण कर पाता है।',
      explanationEn: 'Silent reading enhances concentration, reading rate, and deeper semantic comprehension.'
    },
    {
      subject: 'hindi',
      questionHi: '‘हिमालय’ शब्द का सही संधि विच्छेद और प्रकार क्या है?',
      questionEn: 'What is the correct Sandhi split and type of "हिमालय"?',
      optionsHi: ['हिम + आलय (दीर्घ स्वर संधि)', 'हिमा + लय (गुण संधि)', 'हिम् + आलय (व्यंजन संधि)', 'हिम + लय (वृद्धि संधि)'],
      optionsEn: ['हिम + आलय (Dirgha Swar Sandhi)', 'हिमा + लय (Guna Sandhi)', 'हिम् + आलय (Vyanjan Sandhi)', 'हिम + लय (Vriddhi Sandhi)'],
      correctOptionIndex: 0,
      explanationHi: 'अ + आ = आ के नियम से हिम + आलय = हिमालय बनता है, जो दीर्घ स्वर संधि का उदाहरण है।',
      explanationEn: 'Combining अ + आ into आ yields हिमालय via Dirgha (long vowel) Sandhi.'
    },
    {
      subject: 'hindi',
      questionHi: '‘आकाश’ शब्द का सही विलोम शब्द क्या है?',
      questionEn: 'What is the correct antonym of "आकाश" (Sky)?',
      optionsHi: ['पाताल', 'गगन', 'नभ', 'अंबर'],
      optionsEn: ['पाताल (Netherworld)', 'गगन', 'नभ', 'अंबर'],
      correctOptionIndex: 0,
      explanationHi: 'आकाश का विलोम पाताल होता है; गगन, नभ और अंबर आकाश के ही पर्यायवाची हैं।',
      explanationEn: 'पाताल is the antonym of आकाश, whereas गगन, नभ, and अंबर are synonyms.'
    },
    {
      subject: 'hindi',
      questionHi: 'प्राथमिक स्तर पर बच्चे की वर्तनी त्रुटियों को सुधारने का सर्वश्रेष्ठ उपाय क्या है?',
      questionEn: 'What is the best pedagogical approach to correct spelling errors at the primary stage?',
      optionsHi: ['त्रुटियों के कारण समझकर प्रिंट-समृद्ध परिवेश में सकारात्मक अभ्यास कराना', 'गलत लिखने पर दंड देना', 'एक शब्द 100 बार लिखवाना', 'त्रुटि पर अंक काट लेना'],
      optionsEn: ['Analyzing error patterns and offering print-rich contextual practice', 'Corporal punishment', 'Making children copy words 100 times', 'Deducting marks harshly'],
      correctOptionIndex: 0,
      explanationHi: 'त्रुटियाँ सीखने की प्रक्रिया का स्वाभाविक हिस्सा हैं; शिक्षक को रचनात्मक अभ्यास और समृद्ध पठन वातावरण देना चाहिए।',
      explanationEn: 'Errors reflect developing hypotheses; supportive print-rich exposure resolves spelling gaps effectively.'
    },
    {
      subject: 'hindi',
      questionHi: '‘र’ व्यंजन का सही वर्गीकरण क्या है?',
      questionEn: 'How is the Hindi consonant "र" phonetically classified?',
      optionsHi: ['लुंठित / प्रकंपित व्यंजन', 'पार्श्विक व्यंजन', 'नासिक्य व्यंजन', 'उत्क्षिप्त व्यंजन'],
      optionsEn: ['Trilled / Lunthit consonant', 'Lateral (ल)', 'Nasal consonant', 'Flapped (ड़, ढ़)'],
      correctOptionIndex: 0,
      explanationHi: '‘र’ के उच्चारण में जीभ की नोक में कंपन होता है इसलिए इसे लुंठित/प्रकंपित कहते हैं, जबकि ‘ल’ पार्श्विक व्यंजन है।',
      explanationEn: '"र" involves tongue-tip vibration (trilled/लुंठित), whereas "ल" is lateral (पार्श्विक).'
    },
    {
      subject: 'hindi',
      questionHi: '‘जिसकी कोई संतान न हो’ वाक्यांश के लिए एक उपयुक्त शब्द क्या है?',
      questionEn: 'Choose the single-word Hindi substitute for "जिसकी कोई संतान न हो":',
      optionsHi: ['निःसंतान', 'अनाथ', 'सनाथ', 'विपन्न'],
      optionsEn: ['निःसंतान', 'अनाथ', 'सनाथ', 'विपन्न'],
      correctOptionIndex: 0,
      explanationHi: 'जिसकी संतान न हो उसे निःसंतान तथा जिसके माता-पिता न हों उसे अनाथ कहा जाता है।',
      explanationEn: 'निःसंतान denotes childless; अनाथ denotes an orphan without parents.'
    },
    {
      subject: 'hindi',
      questionHi: '‘सदैव’ शब्द में कौन सी स्वर संधि है?',
      questionEn: 'Which type of vowel Sandhi occurs in "सदैव"?',
      optionsHi: ['वृद्धि संधि (सदा + एव)', 'गुण संधि', 'यण संधि', 'दीर्घ संधि'],
      optionsEn: ['Vriddhi Sandhi (सदा + एव)', 'Guna Sandhi', 'Yan Sandhi', 'Dirgha Sandhi'],
      correctOptionIndex: 0,
      explanationHi: 'सदा + एव (आ + ए = ऐ) से सदैव बनता है। जहाँ ऐ या औ की मात्रा बने वहाँ वृद्धि स्वर संधि होती है।',
      explanationEn: 'आ + ए merges into ऐ (सदा + एव = सदैव), defining Vriddhi Swar Sandhi.'
    },
    {
      subject: 'hindi',
      questionHi: '‘कमल’ का सही पर्यायवाची शब्द समूह कौन सा है?',
      questionEn: 'Which group consists entirely of synonyms for the Hindi word "कमल" (Lotus)?',
      optionsHi: ['पंकज, नीरज, सरोज, अरविंद', 'पयोद, वारिद, जलद, नीरद', 'नभ, अंबर, गगन, व्योम', 'सलिल, नीर, तोय, अंबु'],
      optionsEn: ['पंकज, नीरज, सरोज, अरविंद', 'पयोद, वारिद, जलद, नीरद (बादल)', 'नभ, अंबर, गगन, व्योम (आकाश)', 'सलिल, नीर, तोय, अंबु (जल)'],
      correctOptionIndex: 0,
      explanationHi: 'जल के पर्यायवाची में "ज" जोड़ने पर कमल (नीरज, जलज) तथा "द" जोड़ने पर बादल (नीरद, जलद) बनता है।',
      explanationEn: 'Adding -ज to water words denotes lotus (नीरज), whereas adding -द denotes cloud (नीरद).'
    },
    {
      subject: 'hindi',
      questionHi: '‘स्थावर’ शब्द का उपयुक्त विलोम (विपरीतार्थक) शब्द क्या है?',
      questionEn: 'What is the exact Hindi antonym of "स्थावर" (Immovable)?',
      optionsHi: ['जंगम', 'चंचल', 'चेतन', 'सजल'],
      optionsEn: ['जंगम (Jangam)', 'चंचल', 'चेतन', 'सजल'],
      correctOptionIndex: 0,
      explanationHi: 'स्थावर (एक स्थान पर स्थिर) का मानक विलोम "जंगम" (चलने योग्य) होता है, जबकि जड़ का विलोम चेतन है।',
      explanationEn: 'स्थावर (stationary) pairs oppositely with जंगम (mobile/movable).'
    },
    {
      subject: 'hindi',
      questionHi: 'निम्नलिखित में से शुद्ध वर्तनी वाला शब्द कौन सा है?',
      questionEn: 'Identify the correctly spelled Hindi word among the options:',
      optionsHi: ['कवयित्री', 'कवियत्री', 'कविइत्री', 'कवयीत्री'],
      optionsEn: ['कवयित्री', 'कवियत्री', 'कविइत्री', 'कवयीत्री'],
      correctOptionIndex: 0,
      explanationHi: 'UPTET/CTET में सर्वाधिक पूछा जाने वाला शुद्ध वर्तनी शब्द "कवयित्री" है (कवि का स्त्रीलिंग रूप)।',
      explanationEn: '"कवयित्री" (feminine form of कवि) is the standard correct orthography.'
    },
    {
      subject: 'hindi',
      questionHi: '‘कनक कनक ते सौ गुनी, मादकता अधिकाय’ — इस दोहे में कौन सा अलंकार है?',
      questionEn: 'Which Alankar is illustrated in "कनक कनक ते सौ गुनी, मादकता अधिकाय"?',
      optionsHi: ['यमक अलंकार', 'श्लेष अलंकार', 'उपमा अलंकार', 'उत्प्रेक्षा अलंकार'],
      optionsEn: ['यमक अलंकार (Yamak Alankar)', 'श्लेष अलंकार', 'उपमा अलंकार', 'उत्प्रेक्षा अलंकार'],
      correctOptionIndex: 0,
      explanationHi: 'जहाँ एक ही शब्द की आवृत्ति भिन्न-भिन्न अर्थों में हो वहाँ यमक अलंकार होता है; यहाँ पहले कनक का अर्थ धतूरा और दूसरे का सोना है।',
      explanationEn: 'The word कनक repeats twice with two distinct meanings (datura and gold), defining Yamak Alankar.'
    },
    {
      subject: 'hindi',
      questionHi: '‘प्रत्येक’ शब्द का सही संधि विच्छेद और संधि भेद क्या है?',
      questionEn: 'What is the Sandhi Viched and type of Sandhi in "प्रत्येक"?',
      optionsHi: ['प्रति + एक (यण स्वर संधि)', 'प्र + त्येक (दीर्घ संधि)', 'प्रति + ऐक (वृद्धि संधि)', 'प्रत्य + एक (अयादि संधि)'],
      optionsEn: ['प्रति + एक (Yan Swar Sandhi)', 'प्र + त्येक (Dirgha)', 'प्रति + ऐक (Vriddhi)', 'प्रत्य + एक (Ayadi)'],
      correctOptionIndex: 0,
      explanationHi: 'इ + ए = य + ए (प्रति + एक = प्रत्येक)। जहाँ इ/ई के बाद असमान स्वर आने पर "य्" बने वहाँ यण संधि होती है।',
      explanationEn: 'इ + ए transforms into ये in प्रति + एक -> प्रत्येक, illustrating Yan Swar Sandhi.'
    },
    {
      subject: 'hindi',
      questionHi: '‘दोहा’ छंद के प्रत्येक चरण में क्रमशः कितनी-कितनी मात्राएँ होती हैं?',
      questionEn: 'How many Matras (syllabic instants) are there in the odd and even quarters of a "Doha" meter?',
      optionsHi: ['विषम चरणों में 13 तथा सम चरणों में 11 मात्राएँ', 'विषम में 11 तथा सम में 13 मात्राएँ (सोरठा)', 'प्रत्येक चरण में 16 मात्राएँ (चौपाई)', 'प्रत्येक चरण में 24 मात्राएँ (रोला)'],
      optionsEn: ['13 matras in 1st & 3rd quarters; 11 matras in 2nd & 4th quarters', '11 in odd; 13 in even (Sortha)', '16 in every quarter (Chaupai)', '24 in every quarter (Rola)'],
      correctOptionIndex: 0,
      explanationHi: 'दोहा अर्धसम मात्रिक छंद है जिसके 1 व 3 चरण में 13-13 और 2 व 4 चरण में 11-11 मात्राएँ होती हैं (सोरठा इसका उल्टा होता है)।',
      explanationEn: 'A Doha follows the 13–11–13–11 matra pattern, whereas Sortha reverses it to 11–13–11–13.'
    },
    {
      subject: 'hindi',
      questionHi: '‘संसार’ शब्द में कौन सा उपसर्ग प्रयुक्त हुआ है?',
      questionEn: 'Which Upasarga (prefix) is used in the word "संसार"?',
      optionsHi: ['सम्', 'सन', 'स', 'सा'],
      optionsEn: ['सम्', 'सन', 'स', 'सा'],
      correctOptionIndex: 0,
      explanationHi: 'सम् + सार = संसार (अनुस्वार व्यंजन संधि नियम से म् का अनुस्वार हो जाता है)।',
      explanationEn: 'The Sanskrit prefix सम् combines with सार to form संसार.'
    },
    {
      subject: 'hindi',
      questionHi: '‘अर्धविराम’ (Semicolon) को पहचानने वाला सही विराम चिह्न कौन सा है?',
      questionEn: 'Which punctuation mark correctly represents the Hindi "अर्धविराम" (Semicolon)?',
      optionsHi: ['( ; )', '( , ) अल्पविराम', '( : ) उपविराम', '( — ) योजक/निर्देशक'],
      optionsEn: ['( ; )', '( , ) Comma', '( : ) Colon', '( — ) Dash'],
      correctOptionIndex: 0,
      explanationHi: 'अल्पविराम (,), अर्धविराम (;), पूर्णविराम (।) तथा उपविराम (:) हिंदी लेखन में विराम अवधियों को दर्शाते हैं।',
      explanationEn: '( ; ) marks Ardha-Viram (pause longer than a comma but shorter than Purna-Viram).'
    },
    {
      subject: 'hindi',
      questionHi: '‘कर्मवाच्य’ (Passive Voice) में क्रिया का लिंग और वचन किसके अनुसार निर्धारित होता है?',
      questionEn: 'In Hindi Karma-Vachya (Passive Voice), with what does the verb agree in gender and number?',
      optionsHi: ['कर्म के अनुसार', 'कर्ता के अनुसार (कर्तृवाच्य)', 'भाव के अनुसार (भाववाच्य)', 'विराम चिह्न के अनुसार'],
      optionsEn: ['The Object (कर्म)', 'The Subject (कर्ता)', 'Impersonal mood', 'Punctuation'],
      correctOptionIndex: 0,
      explanationHi: 'कर्मवाच्य में मुख्य क्रिया कर्म के लिंग-वचन का अनुसरण करती है (जैसे "मीरा द्वारा पुस्तक पढ़ी गई")।',
      explanationEn: 'In Karma-Vachya ("पुस्तक पढ़ी गई"), the verb agrees directly with the grammatical object.'
    },
    {
      subject: 'hindi',
      questionHi: '‘मुझसे अब चला नहीं जाता’ — इस वाक्य में कौन सा वाच्य है?',
      questionEn: 'Identify the Vachya (Voice) in "मुझसे अब चला नहीं जाता":',
      optionsHi: ['भाववाच्य (Impersonal Voice)', 'कर्तृवाच्य', 'कर्मवाच्य', 'मिश्र वाक्य'],
      optionsEn: ['भाववाच्य (Bhava-Vachya)', 'कर्तृवाच्य (Active)', 'कर्मवाच्य (Passive)', 'Complex Sentence'],
      correctOptionIndex: 0,
      explanationHi: 'असमर्थता प्रकट करने वाली अकर्मक क्रिया ("चला नहीं जाता") सदैव अन्य पुरुष पुल्लिंग एकवचन में हो तो वह भाववाच्य होता है।',
      explanationEn: 'Intransitive constructions expressing inability in 3rd-person masculine singular define Bhava-Vachya.'
    },
    {
      subject: 'hindi',
      questionHi: 'प्राथमिक स्तर पर हिंदी शिक्षण में "मौन पठन" (Silent Reading) का मुख्य उद्देश्य क्या होता है?',
      questionEn: 'What is the primary pedagogical aim of "Silent Reading" (मौन पठन) in language classes?',
      optionsHi: ['गहन अर्थग्रहण की क्षमता और स्वाध्याय की आदत विकसित करना', 'उच्चारण दोष सुधारना (सस्वर पठन)', 'सुलेख लिखवाना', 'कविता की लय गाना'],
      optionsEn: ['Developing deep comprehension speed and independent reading habits', 'Correcting oral pronunciation (Loud reading)', 'Practicing calligraphy', 'Chanting poem rhythm'],
      correctOptionIndex: 0,
      explanationHi: 'सस्वर पठन उच्चारण व लय सुधारता है, जबकि मौन पठन तीव्र गति से अर्थ बोध व एकाग्रता बढ़ाता है।',
      explanationEn: 'While loud reading builds articulation, silent reading cultivates rapid comprehension and focus.'
    },
    {
      subject: 'hindi',
      questionHi: '‘घोड़ा’ का सही तत्सम रूप क्या होगा?',
      questionEn: 'What is the original Sanskrit Tatsam word corresponding to the Tadbhav word "घोड़ा"?',
      optionsHi: ['घोटक', 'अश्ववर', 'तुरंगम', 'हय'],
      optionsEn: ['घोटक (Ghotak)', 'अश्ववर', 'तुरंगम', 'हय'],
      correctOptionIndex: 0,
      explanationHi: 'तद्भव शब्द "घोड़ा" संस्कृत के तत्सम शब्द "घोटक" से विकसित हुआ है (बाकी अश्व, तुरंग, हय पर्यायवाची हैं)।',
      explanationEn: 'The Tadbhav word घोड़ा derives historically from the Tatsam root घोटक.'
    },
    {
      subject: 'hindi',
      questionHi: 'हिंदी वर्णमाला में संयुक्त व्यंजनों की संख्या कितनी है और वे कौन से हैं?',
      questionEn: 'How many Samyukta Vyanjan (conjunct consonants) are standard in Hindi Varnamala?',
      optionsHi: ['4 (क्ष, त्र, ज्ञ, श्र)', '3 (श, ष, स)', '2 (ड़, ढ़)', '5 (ङ, ञ, ण, न, म)'],
      optionsEn: ['4 (क्ष, त्र, ज्ञ, श्र)', '3 (श, ष, स)', '2 (ड़, ढ़)', '5 (ङ, ञ, ण, न, म)'],
      correctOptionIndex: 0,
      explanationHi: 'क्ष (क्+ष), त्र (त्+र), ज्ञ (ज्+ञ) तथा श्र (श्+र) चार संयुक्त व्यंजन हैं।',
      explanationEn: 'Hindi recognizes four conjunct consonants: क्ष, त्र, ज्ञ, and श्र.'
    },
    {
      subject: 'hindi',
      questionHi: '‘अधजल गगरी छलकत जाए’ लोकोक्ति का सटीक भावार्थ क्या है?',
      questionEn: 'What is the accurate meaning of the Hindi proverb "अधजल गगरी छलकत जाए"?',
      optionsHi: ['अल्प ज्ञान या गुण वाला व्यक्ति अधिक दिखावा करता है', 'भरा घड़ा जल्दी टूटता है', 'जल संरक्षण आवश्यक है', 'परिश्रम से सफलता मिलती है'],
      optionsEn: ['An empty or half-learned vessel makes the loudest noise (ostentatious shallow knowledge)', 'A full pot breaks early', 'Water conservation is vital', 'Hard work pays off'],
      correctOptionIndex: 0,
      explanationHi: 'थोड़ा ज्ञान या कम योग्यता रखने वाला व्यक्ति प्रायः बढ़-चढ़कर अपनी डींग हाँकता है।',
      explanationEn: 'It equates shallow knowledge with boasting ("A little learning is a loud thing").'
    },
    {
      subject: 'hindi',
      questionHi: '‘राजा ने भिखारी को कंबल दिया’ — इस वाक्य में ‘भिखारी को’ में कौन सा कारक है?',
      questionEn: 'Which Karak (grammatical case) applies to "भिखारी को" in "राजा ने भिखारी को कंबल दिया"?',
      optionsHi: ['संप्रदान कारक (देने के अर्थ में)', 'कर्म कारक', 'करण कारक', 'अपादान कारक'],
      optionsEn: ['Sampradan Karak (Dative — act of giving)', 'Karma Karak', 'Karana Karak', 'Apadan Karak'],
      correctOptionIndex: 0,
      explanationHi: 'जहाँ किसी को कोई वस्तु सदैव के लिए दान या दी जाती है (भेंट), वहाँ संप्रदान कारक (चतुर्थी विभक्ति) होता है।',
      explanationEn: 'Any permanent act of giving/charity uses Sampradan Karak rather than Karma Karak.'
    },
  ],

  english: [
    {
      subject: 'english',
      questionHi: 'अंग्रेजी भाषा शिक्षण के चार मूलभूत कौशलों (LSRW) का सही क्रम क्या है?',
      questionEn: 'What is the natural sequence of the four basic language skills (LSRW) in English?',
      optionsHi: ['Listening, Speaking, Reading, Writing', 'Writing, Reading, Speaking, Listening', 'Speaking, Listening, Writing, Reading', 'Reading, Writing, Listening, Speaking'],
      optionsEn: ['Listening, Speaking, Reading, Writing', 'Writing, Reading, Speaking, Listening', 'Speaking, Listening, Writing, Reading', 'Reading, Writing, Listening, Speaking'],
      correctOptionIndex: 0,
      explanationHi: 'LSRW का क्रम Listening (सुनना), Speaking (बोलना), Reading (पढ़ना), Writing (लिखना) है।',
      explanationEn: 'Language learning naturally flows from Listening and Speaking to Reading and Writing.'
    },
    {
      subject: 'english',
      questionHi: 'सही Preposition चुनें: "He has been living in Lucknow _____ 2019."',
      questionEn: 'Choose the correct preposition: "He has been living in Lucknow _____ 2019."',
      optionsHi: ['since', 'for', 'from', 'during'],
      optionsEn: ['since', 'for', 'from', 'during'],
      correctOptionIndex: 0,
      explanationHi: 'निश्चित प्रारंभिक समय (Point of Time जैसे 2019) के लिए Present Perfect Continuous में "since" का प्रयोग होता है।',
      explanationEn: '"Since" marks a specific starting point in time (2019), whereas "for" denotes a duration.'
    },
    {
      subject: 'english',
      questionHi: 'किसी शब्द में अर्थ की सबसे छोटी इकाई (Smallest meaningful unit) क्या कहलाती है?',
      questionEn: 'What is the smallest meaningful unit in language called?',
      optionsHi: ['Morpheme (रूपिम)', 'Phoneme (स्वनिम)', 'Grapheme', 'Syllable'],
      optionsEn: ['Morpheme', 'Phoneme', 'Grapheme', 'Syllable'],
      correctOptionIndex: 0,
      explanationHi: 'Phoneme ध्वनि की सबसे छोटी इकाई है, जबकि Morpheme अर्थ की सबसे छोटी सार्थक इकाई है (जैसे un- + happy)।',
      explanationEn: 'A phoneme is the smallest sound unit, while a morpheme is the smallest unit carrying meaning.'
    },
    {
      subject: 'english',
      questionHi: 'त्वरित पठन में पाठ का मुख्य विचार (Gist) जानने की तकनीक क्या कहलाती है?',
      questionEn: 'Reading a passage rapidly to grasp its overall central idea or gist is known as?',
      optionsHi: ['Skimming', 'Scanning', 'Intensive Reading', 'Proofreading'],
      optionsEn: ['Skimming', 'Scanning', 'Intensive Reading', 'Proofreading'],
      correctOptionIndex: 0,
      explanationHi: 'मुख्य सार जानने के लिए पढ़ना Skimming है, तथा किसी विशेष तिथि, नाम या तथ्य को खोजना Scanning कहलाता है।',
      explanationEn: 'Skimming captures the general gist, whereas Scanning locates a specific fact, number, or keyword.'
    },
    {
      subject: 'english',
      questionHi: 'स्टीफन क्रैशन की "Comprehensible Input (i+1)" अवधारणा क्या बताती है?',
      questionEn: 'What does Stephen Krashen’s "Comprehensible Input (i+1)" hypothesis emphasize?',
      optionsHi: ['छात्र के वर्तमान स्तर से एक कदम ऊपर का बोधगम्य भाषाई परिवेश', 'केवल कठिन व्याकरण नियम रटना', 'मातृभाषा का बहिष्कार', 'मौन कक्षा'],
      optionsEn: ['Providing language input slightly above the learner’s current level', 'Memorizing obscure grammar drills', 'Banning home language', 'Silent isolation'],
      correctOptionIndex: 0,
      explanationHi: 'क्रैशन के अनुसार भाषा अर्जन तब श्रेष्ठ होता है जब शिक्षार्थी को अपने स्तर (i) से थोड़ा उन्नत (+1) अर्थपूर्ण इनपुट मिले।',
      explanationEn: 'Acquisition flourishes when learners receive meaningful input just one step beyond current competence (i+1).'
    },
    {
      subject: 'english',
      questionHi: '"The classroom is a beehive of activity." इस वाक्य में कौन सा Figure of Speech है?',
      questionEn: 'Identify the figure of speech in: "The classroom is a beehive of activity."',
      optionsHi: ['Metaphor (रूपक)', 'Simile (उपमा)', 'Oxymoron', 'Alliteration'],
      optionsEn: ['Metaphor', 'Simile', 'Oxymoron', 'Alliteration'],
      correctOptionIndex: 0,
      explanationHi: '"like" या "as" के बिना दो भिन्न वस्तुओं (कक्षा व मधुमक्खी का छत्ता) की सीधी तुलना Metaphor कहलाती है।',
      explanationEn: 'A direct comparison equating two unlike things without "like" or "as" is a Metaphor.'
    },
    {
      subject: 'english',
      questionHi: 'निम्नलिखित में से Passive Voice का सही रूप चुनें: "She writes a letter."',
      questionEn: 'Choose the correct Passive Voice for: "She writes a letter."',
      optionsHi: ['A letter is written by her.', 'A letter was written by her.', 'A letter is being written by her.', 'A letter has written by her.'],
      optionsEn: ['A letter is written by her.', 'A letter was written by her.', 'A letter is being written by her.', 'A letter has written by her.'],
      correctOptionIndex: 0,
      explanationHi: 'Simple Present Tense (writes) का Passive रूप "is/am/are + V3" (is written) होता है।',
      explanationEn: 'Simple Present active verbs transform into "is/are + past participle (written)" in passive voice.'
    },
    {
      subject: 'english',
      questionHi: 'Grammar-Translation Method की सबसे बड़ी कमी क्या मानी जाती है?',
      questionEn: 'What is considered the major limitation of the Grammar-Translation Method?',
      optionsHi: ['यह बोलने और सुनने (Communication) की उपेक्षा करता है', 'यह पढ़ने पर जोर देता है', 'यह शब्दकोश बढ़ाता है', 'यह अनुवाद सिखाता है'],
      optionsEn: ['It neglects oral fluency and communicative speaking/listening', 'It uses reading passages', 'It teaches vocabulary', 'It uses bilingual comparison'],
      correctOptionIndex: 0,
      explanationHi: 'व्याकरण-अनुवाद विधि में नियम और अनुवाद पर बल रहता है, जिससे मौखिक संप्रेषण कौशल कमजोर रह जाता है।',
      explanationEn: 'Grammar-Translation focuses on written translation rules while neglecting real-life speaking fluency.'
    },
    {
      subject: 'english',
      questionHi: 'निम्नलिखित में से कौन से "Productive Skills" (उत्पादक कौशल) कहलाते हैं?',
      questionEn: 'Which pair of language skills is categorized as "Productive / Expressive Skills"?',
      optionsHi: ['Speaking and Writing', 'Listening and Reading', 'Listening and Speaking', 'Reading and Writing'],
      optionsEn: ['Speaking and Writing', 'Listening and Reading', 'Listening and Speaking', 'Reading and Writing'],
      correctOptionIndex: 0,
      explanationHi: 'Listening और Reading ग्रहणशील (Receptive) कौशल हैं, जबकि Speaking और Writing उत्पादक (Productive) कौशल हैं।',
      explanationEn: 'Speaking and Writing require producing output, while Listening and Reading are Receptive skills.'
    },
    {
      subject: 'english',
      questionHi: 'सही Collective Noun चुनें: "A _____ of wolves attacked the herd."',
      questionEn: 'Select the correct collective noun: "A _____ of wolves was spotted in the forest."',
      optionsHi: ['pack', 'flock', 'swarm', 'shoal'],
      optionsEn: ['pack', 'flock', 'swarm', 'shoal'],
      correctOptionIndex: 0,
      explanationHi: 'भेड़ियों या कुत्तों के समूह के लिए "pack", पक्षियों/भेड़ों के लिए "flock", और मछलियों के लिए "shoal" प्रयुक्त होता है।',
      explanationEn: 'A group of wolves is a "pack" (flock for birds/sheep, swarm for bees, shoal for fish).'
    },
    {
      subject: 'english',
      questionHi: 'सही Conditional वाक्य पूरा करें: "If it rains tomorrow, we _____ stay indoors."',
      questionEn: 'Complete the First Conditional sentence: "If it rains tomorrow, we _____ stay indoors."',
      optionsHi: ['will', 'would have', 'had', 'were'],
      optionsEn: ['will', 'would have', 'had', 'were'],
      correctOptionIndex: 0,
      explanationHi: 'First Conditional (संभावित भविष्य) का सूत्र: If + Present Simple, Subject + will + V1।',
      explanationEn: 'Type-1 conditionals pair a simple present "if" clause with "will + base verb" in the main clause.'
    },
    {
      subject: 'english',
      questionHi: '"Syntax" भाषा विज्ञान की किस शाखा का अध्ययन करता है?',
      questionEn: 'Which aspect of linguistics does "Syntax" govern?',
      optionsHi: ['वाक्य में शब्दों की क्रम व्यवस्था (Sentence structure)', 'शब्दों के अर्थ (Semantics)', 'ध्वनि विज्ञान (Phonology)', 'हस्तलेखन'],
      optionsEn: ['Arrangement of words to form grammatical sentences', 'Meaning of words', 'Speech sounds', 'Handwriting'],
      correctOptionIndex: 0,
      explanationHi: 'Syntax वाक्य निर्माण व शब्द क्रम के नियमों को बताता है, जबकि Semantics शब्दार्थ का अध्ययन करता है।',
      explanationEn: 'Syntax governs sentence structure and word order, while Semantics deals with meaning.'
    },
    {
      subject: 'english',
      questionHi: 'सही Verb चुनें: "Neither of the two candidates _____ selected yet."',
      questionEn: 'Choose the grammatically correct verb: "Neither of the two candidates _____ arrived yet."',
      optionsHi: ['has', 'have', 'are', 'were'],
      optionsEn: ['has', 'have', 'are', 'were'],
      correctOptionIndex: 0,
      explanationHi: '"Neither of", "Each of", "Either of" के साथ सदैव एकवचन (Singular) क्रिया "has" का प्रयोग होता है।',
      explanationEn: '"Neither of + plural noun" takes a singular verb ("has") in formal English grammar.'
    },
    {
      subject: 'english',
      questionHi: 'Total Physical Response (TPR) शिक्षण विधि किस सिद्धांत पर आधारित है?',
      questionEn: 'The Total Physical Response (TPR) approach developed by James Asher links language learning with?',
      optionsHi: ['शारीरिक क्रियाओं और मौखिक निर्देशों का समन्वय', 'कठोर व्याकरण परीक्षा', 'केवल अनुवाद', 'ध्वनि रहित पठन'],
      optionsEn: ['Coordinating verbal commands with physical motor actions', 'Written grammar drills', 'Word-for-word translation', 'Silent worksheets'],
      correctOptionIndex: 0,
      explanationHi: 'TPR में बच्चे शिक्षक के निर्देशों ("Stand up", "Clap") पर शारीरिक प्रतिक्रिया देकर स्वाभाविक रूप से शब्दावली सीखते हैं।',
      explanationEn: 'TPR reinforces vocabulary and comprehension by pairing spoken commands with immediate physical movement.'
    },
    {
      subject: 'english',
      questionHi: 'सही Antonym (विलोम) चुनें — "Benevolent" (दयालु):',
      questionEn: 'Choose the most accurate antonym for the word "Benevolent":',
      optionsHi: ['Malevolent (दुर्भावनापूर्ण)', 'Generous', 'Kind', 'Compassionate'],
      optionsEn: ['Malevolent', 'Generous', 'Kind', 'Compassionate'],
      correctOptionIndex: 0,
      explanationHi: 'Benevolent का अर्थ परोपकारी/दयालु है; इसका विपरीतार्थी Malevolent (द्वेषपूर्ण) होता है।',
      explanationEn: '"Benevolent" means well-meaning and kindly; its opposite is "Malevolent" (wishing harm).'
    },
    {
      subject: 'english',
      questionHi: 'Direct Approach (प्रत्यक्ष विधि) में किस भाषा के प्रयोग से बचा जाता है?',
      questionEn: 'In the Direct Method of teaching English, which practice is strictly avoided?',
      optionsHi: ['मातृभाषा में अनुवाद करना', 'दृश्य सामग्री दिखाना', 'मौखिक वार्तालाप', 'सही उच्चारण अभ्यास'],
      optionsEn: ['Translation into the learner’s mother tongue', 'Using visual realia', 'Oral conversation', 'Pronunciation modeling'],
      correctOptionIndex: 0,
      explanationHi: 'Direct Method में बिना मातृभाषा में अनुवाद किए सीधे लक्षित भाषा (English) में ही सोचने व बोलने का अभ्यास कराया जाता है।',
      explanationEn: 'The Direct Method avoids mother-tongue translation so learners associate concepts directly in English.'
    },
    {
      subject: 'english',
      questionHi: 'सही Question Tag चुनें: "Let us start the revision, _____?"',
      questionEn: 'Pick the correct question tag: "Let us start our TET revision, _____?"',
      optionsHi: ['shall we', 'will we', 'don’t we', 'aren’t we'],
      optionsEn: ['shall we', 'will we', 'don’t we', 'aren’t we'],
      correctOptionIndex: 0,
      explanationHi: '"Let us / Let’s" से प्रारंभ होने वाले प्रस्ताव वाक्यों का मानक Question Tag सदैव "shall we?" होता है।',
      explanationEn: 'Imperative proposals starting with "Let us / Let’s" always take the tag "shall we?".'
    },
    {
      subject: 'english',
      questionHi: 'अंग्रेजी में "Diphthong" (संयुक्त स्वर) किसे कहते हैं?',
      questionEn: 'In English phonetics, what is a "Diphthong"?',
      optionsHi: ['एक ही अक्षर में दो स्वर ध्वनियों का संयोजन (Gliding vowel)', 'दो व्यंजनों का मेल', 'मूक अक्षर', 'विराम चिह्न'],
      optionsEn: ['A gliding combination of two vowel sounds in one syllable', 'A consonant cluster', 'A silent letter', 'A punctuation mark'],
      correctOptionIndex: 0,
      explanationHi: 'जब एक ही सिलेबल में स्वर ध्वनि एक बिंदु से दूसरे की ओर फिसलती है (जैसे /aɪ/ in "time", /ɔɪ/ in "boy"), वह Diphthong है।',
      explanationEn: 'A diphthong is a compound vowel sound gliding from one vowel target to another within a single syllable.'
    },
    {
      subject: 'english',
      questionHi: 'Diagnostic Test के पश्चात छात्रों की व्यक्तिगत कठिनाइयों को दूर करने के लिए क्या किया जाता है?',
      questionEn: 'Following a diagnostic test in English, what instructional step helps struggling learners?',
      optionsHi: ['Remedial Teaching (उपचारात्मक शिक्षण)', 'Summative Ranking', 'Detention', 'Skipping topics'],
      optionsEn: ['Remedial Teaching', 'Summative Ranking', 'Punitive detention', 'Skipping weak chapters'],
      correctOptionIndex: 0,
      explanationHi: 'निदानात्मक परीक्षण कमियाँ पहचानता है और Remedial Teaching उन विशेष कमजोरियों का समाधान करती है।',
      explanationEn: 'Remedial teaching delivers targeted re-teaching tailored to errors exposed by diagnostic tests.'
    },
    {
      subject: 'english',
      questionHi: '"A stitch in time saves nine" लोकोक्ति का सही आशय क्या है?',
      questionEn: 'What does the proverb "A stitch in time saves nine" mean?',
      optionsHi: ['समय पर किया गया छोटा प्रयास बड़ी परेशानी से बचाता है', 'सिलाई करना कठिन कार्य है', 'नौ बार कोशिश करना', 'देरी से काम लाभदायक है'],
      optionsEn: ['Timely action prevents a small problem from worsening', 'Tailoring takes time', 'Repeat work nine times', 'Delay solves issues'],
      correctOptionIndex: 0,
      explanationHi: 'इस कहावत का आशय है कि समस्या के प्रारंभ में ही उसका समाधान कर लेने से भविष्य की बड़ी मुसीबत टल जाती है।',
      explanationEn: 'Addressing a minor issue promptly prevents it from escalating into major extra work later.'
    },
    {
      subject: 'english',
      questionHi: 'Choose the correct Passive Voice for: "The teacher praised the diligent students."',
      questionEn: 'Convert to Passive Voice: "The teacher praised the diligent students."',
      optionsHi: ['The diligent students were praised by the teacher.', 'The diligent students are praised by the teacher.', 'The diligent students had praised the teacher.', 'The diligent students was praised by the teacher.'],
      optionsEn: ['The diligent students were praised by the teacher.', 'The diligent students are praised by the teacher.', 'The diligent students had praised the teacher.', 'The diligent students was praised by the teacher.'],
      correctOptionIndex: 0,
      explanationHi: 'Simple Past Active (V2: praised) को Passive में बदलते समय बहुवचन कर्ता के साथ "were + V3 (praised)" प्रयुक्त होता है।',
      explanationEn: 'Simple Past Active ("praised") with a plural object converts to "were + past participle".'
    },
    {
      subject: 'english',
      questionHi: 'Identify the correct Indirect Speech: She said to me, "Do you read the newspaper daily?"',
      questionEn: 'Convert into Indirect Speech: She said to me, "Do you read the newspaper daily?"',
      optionsHi: ['She asked me if I read the newspaper daily.', 'She asked me that I read the newspaper daily.', 'She told me whether I am reading the newspaper.', 'She asked me did I read the newspaper daily.'],
      optionsEn: ['She asked me if I read the newspaper daily.', 'She asked me that I read the newspaper daily.', 'She told me whether I am reading the newspaper.', 'She asked me did I read the newspaper daily.'],
      correctOptionIndex: 0,
      explanationHi: 'Yes/No प्रश्नवाचक वाक्य में "asked" के बाद "if/whether" लगाकर वाक्य को Simple Past ("read") के साधारण कथन में बदलते हैं।',
      explanationEn: 'Yes/No questions convert "said to" into "asked + if/whether" and turn interrogative order into declarative past tense.'
    },
    {
      subject: 'english',
      questionHi: 'Fill in the blank with the right phrasal verb: "Please _____ the lights before leaving the classroom."',
      questionEn: 'Choose the right phrasal verb: "The school decided to _____ the annual sports meet due to heavy rain."',
      optionsHi: ['put off (postpone)', 'put out (extinguish)', 'put up with (tolerate)', 'put on (wear)'],
      optionsEn: ['put off (postpone)', 'put out (extinguish)', 'put up with (tolerate)', 'put on (wear)'],
      correctOptionIndex: 0,
      explanationHi: '"Put off" का अर्थ स्थगित करना (postpone) होता है, जबकि "call off" का अर्थ रद्द करना तथा "put out" का अर्थ आग बुझाना होता है।',
      explanationEn: '"Put off" means postpone, "put out" means extinguish, and "put up with" means endure.'
    },
    {
      subject: 'english',
      questionHi: 'Communicative Language Teaching (CLT) में भाषा दक्षता का मुख्य केंद्र बिंदु क्या होता है?',
      questionEn: 'In Communicative Language Teaching (CLT), what is the primary goal of classroom instruction?',
      optionsHi: ['वास्तविक जीवन में सार्थक संवाद व संप्रेषणीय दक्षता (Communicative Competence)', 'व्याकरणिक नियमों का अलगाव में रटना', 'केवल अनुवाद परीक्षण', 'मूक सुलेख'],
      optionsEn: ['Meaningful interaction and Communicative Competence in real contexts', 'Isolated memorization of grammar rules', 'Word-to-word translation exams', 'Silent handwriting'],
      correctOptionIndex: 0,
      explanationHi: 'डेल हाइम्स द्वारा प्रतिपादित Communicative Competence भाषा के सामाजिक संदर्भ में प्रवाह और सटीकता दोनों के प्रयोग पर बल देता है।',
      explanationEn: 'CLT prioritizes authentic communication, fluency, and sociolinguistic appropriateness over mechanical drills.'
    },
    {
      subject: 'english',
      questionHi: 'Choose the correct Article: "Honesty is _____ best policy, and he is _____ honest officer."',
      questionEn: 'Select the correct pair of articles: "He is _____ honest officer working at _____ university in Prayagraj."',
      optionsHi: ['an, a', 'a, an', 'an, an', 'the, an'],
      optionsEn: ['an, a', 'a, an', 'an, an', 'the, an'],
      correctOptionIndex: 0,
      explanationHi: '"Honest" में "ऑ" (स्वर ध्वनि) से प्रारंभ होने के कारण "an", जबकि "University" में "य" (व्यंजन ध्वनि /j/) से प्रारंभ होने के कारण "a" लगेगा।',
      explanationEn: 'Article choice depends on pronunciation: "honest" starts with a vowel sound (/ɒ/ -> an), while "university" starts with /j/ (-> a).'
    },
    {
      subject: 'english',
      questionHi: 'भाषा शिक्षण में "Bottom-Up Listening Process" का क्या अर्थ है?',
      questionEn: 'In language pedagogy, what characterizes a "Bottom-Up" approach to listening and reading?',
      optionsHi: ['ध्वनि व अक्षर से शब्द, वाक्यांश और फिर संपूर्ण वाक्य का अर्थ बनाना', 'केवल शीर्षक देखकर पूर्व ज्ञान से अनुमान लगाना (Top-Down)', 'पाठ का केवल सारांश याद करना', 'शब्दकोश बंद रखना'],
      optionsEn: ['Decoding sounds/letters into words, clauses, and larger meaning sequentially', 'Predicting meaning solely from background schema (Top-Down)', 'Memorizing summaries only', 'Guessing without text'],
      correctOptionIndex: 0,
      explanationHi: 'Bottom-up छोटे घटकों (ध्वनि/शब्द) से बड़े अर्थ की ओर बढ़ता है, जबकि Top-down संदर्भ व पूर्व-ज्ञान का उपयोग करता है।',
      explanationEn: 'Bottom-up constructs meaning from small linguistic units upward; Top-down leverages prior schema and context.'
    },
    {
      subject: 'english',
      questionHi: 'Select the correct One-Word Substitution: "A person who knows and speaks many languages fluently"',
      questionEn: 'Choose the exact one-word substitute for: "A person who speaks many languages fluently"',
      optionsHi: ['Polyglot', 'Monoglot', 'Pedagogue', 'Bibliophile'],
      optionsEn: ['Polyglot', 'Monoglot', 'Pedagogue', 'Bibliophile'],
      correctOptionIndex: 0,
      explanationHi: 'Polyglot = बहुभाषी, Bibliophile = पुस्तक प्रेमी, Pedagogue = शिक्षक, Monoglot = एकभाषी।',
      explanationEn: 'A polyglot masters multiple languages; a bibliophile loves books.'
    },
    {
      subject: 'english',
      questionHi: 'Identify the correct Figure of Speech in: "The leaves danced joyfully in the autumn breeze."',
      questionEn: 'Identify the Figure of Speech used in: "The leaves danced joyfully in the autumn breeze."',
      optionsHi: ['Personification (मानवीकरण)', 'Simile', 'Onomatopoeia', 'Oxymoron'],
      optionsEn: ['Personification', 'Simile', 'Onomatopoeia', 'Oxymoron'],
      correctOptionIndex: 0,
      explanationHi: 'निर्जीव पत्तियों में मानव गुण ("नाचना व प्रसन्न होना") आरोपित करना Personification अलंकार है।',
      explanationEn: 'Attributing human actions ("danced joyfully") to inanimate leaves exemplifies Personification.'
    },
    {
      subject: 'english',
      questionHi: 'Choose the correctly punctuated sentence using an Apostrophe of possession:',
      questionEn: 'Which sentence uses the possessive apostrophe correctly for plural nouns?',
      optionsHi: ['The teachers’ staffroom is on the first floor.', 'The teacher’s staffroom for thirty staffs is closed.', 'The teachers’s staffroom is open.', 'The childrens’ toys were scattered.'],
      optionsEn: ['The teachers’ staffroom is on the first floor.', 'The teachers’s staffroom is on the first floor.', 'The childrens’ toys were packed.', 'The boys’s hostel is near.'],
      correctOptionIndex: 0,
      explanationHi: '"-s" पर समाप्त होने वाले बहुवचन संज्ञा शब्दों के बाद केवल ( ’ ) लगता है (teachers’), जबकि "children" में "children’s" होता है।',
      explanationEn: 'Regular plurals ending in -s take only an apostrophe after -s (teachers’), whereas irregular plurals take -’s (children’s).'
    },
    {
      subject: 'english',
      questionHi: 'Identify the Subordinating Conjunction in the sentence: "Although it rained heavily, the assembly continued."',
      questionEn: 'Which word acts as a Subordinating Conjunction in: "Although it rained heavily, the quiz continued"?',
      optionsHi: ['Although', 'heavily', 'continued', 'the'],
      optionsEn: ['Although', 'heavily', 'continued', 'the'],
      correctOptionIndex: 0,
      explanationHi: '"Although" आश्रित उपवाक्य (Subordinate clause) को मुख्य उपवाक्य से जोड़ने वाला Subordinating Conjunction है।',
      explanationEn: '"Although" introduces a dependent adverbial clause of concession, linking it to the main clause.'
    },
    {
      subject: 'english',
      questionHi: 'In English Phonology, how many distinct vowel sounds (Pure vowels + Diphthongs) exist in Received Pronunciation (RP)?',
      questionEn: 'In standard English Phonology (RP), how many total phoneme sounds (Consonants + Vowels) are classified?',
      optionsHi: ['44 phonemes (24 consonants + 20 vowels)', '26 phonemes', '36 phonemes', '52 phonemes'],
      optionsEn: ['44 phonemes (24 consonants + 20 vowel sounds)', '26 phonemes', '36 phonemes', '52 phonemes'],
      correctOptionIndex: 0,
      explanationHi: 'अंग्रेजी वर्णमाला में 26 अक्षर हैं, किंतु उच्चारण ध्वनियों (Phonemes) की कुल संख्या 44 है (24 व्यंजन + 12 शुद्ध स्वर + 8 संयुक्त स्वर)।',
      explanationEn: 'Although English has 26 letters, RP comprises 44 phonemes: 24 consonants, 12 monophthongs, and 8 diphthongs.'
    },
    {
      subject: 'english',
      questionHi: 'Choose the right Preposition: "The Headmaster congratulated the winner _____ her remarkable essay."',
      questionEn: 'Fill in the blank: "The Principal congratulated the student _____ her brilliant achievement."',
      optionsHi: ['on', 'for', 'at', 'with'],
      optionsEn: ['on', 'for', 'at', 'with'],
      correctOptionIndex: 0,
      explanationHi: '"Congratulate someone on (something)" मानक अंग्रेजी Collocation है ("for" नहीं लगाया जाता)।',
      explanationEn: 'Standard English idiom always pairs "congratulate" with the preposition "on" (not "for").'
    },
  ],

  evs: [
    {
      subject: 'evs',
      questionHi: 'मधुमक्खियों के छत्ते के बारे में कौन सा कथन सत्य है?',
      questionEn: 'Which statement about honeybee colonies is scientifically accurate?',
      optionsHi: ['प्रत्येक छत्ते में एक रानी मक्खी होती है जो अंडे देती है', 'केवल नर मक्खियां शहद इकट्ठा करती हैं', 'रानी मक्खी छत्ते से बाहर रस लाने जाती है', 'छत्ते में सभी मक्खियां नर होती हैं'],
      optionsEn: ['Every hive has one Queen bee that lays eggs', 'Only drone male bees collect nectar', 'The Queen bee forages for nectar outside', 'All bees in the hive are drones'],
      correctOptionIndex: 0,
      explanationHi: 'छत्ते में एक रानी मक्खी अंडे देती है, कुछ नर (ड्रोन) होते हैं और सर्वाधिक संख्या मादा श्रमिक मक्खियों की होती है जो शहद बनाती हैं।',
      explanationEn: 'A colony relies on one egg-laying Queen, numerous sterile female Worker bees that forage, and a few drones.'
    },
    {
      subject: 'evs',
      questionHi: 'पारिस्थितिक तंत्र (Ecosystem) में ऊर्जा का प्राथमिक और अंतिम स्रोत क्या है?',
      questionEn: 'What is the primary ultimate source of energy in terrestrial ecosystems?',
      optionsHi: ['सूर्य का प्रकाश (Sunlight)', 'एटीपी (ATP)', 'ऑक्सीजन गैस', 'भू-तापीय जल'],
      optionsEn: ['Sunlight / Solar radiation', 'ATP molecules', 'Atmospheric oxygen', 'Geothermal heat'],
      correctOptionIndex: 0,
      explanationHi: 'सूर्य से प्राप्त सौर ऊर्जा को उत्पादक (हरे पौधे) प्रकाश संश्लेषण द्वारा भोजन में बदलते हैं और यही पोषी स्तरों में प्रवाहित होती है।',
      explanationEn: 'Green plants capture solar radiation via photosynthesis, supplying chemical energy to all trophic levels.'
    },
    {
      subject: 'evs',
      questionHi: 'घटपर्णी (Nepenthes / Pitcher Plant) के संबंध में सही तथ्य चुनें:',
      questionEn: 'Select the accurate fact regarding the Pitcher Plant (Nepenthes):',
      optionsHi: ['यह भारत के मेघालय में पाया जाता है और नाइट्रोजन के लिए कीट पकड़ता है', 'यह केवल मरुस्थल में बिना पत्तियों के उगता है', 'यह प्रकाश संश्लेषण नहीं करता', 'यह एक जलीय शैवाल है'],
      optionsEn: ['Found in Meghalaya (India), it traps insects to meet nitrogen needs', 'Grows only in arid deserts without leaves', 'Cannot photosynthesize at all', 'It is a marine alga'],
      correctOptionIndex: 0,
      explanationHi: 'नेपेंथीस मेघालय, इंडोनेशिया व ऑस्ट्रेलिया में मिलता है। यह कीड़ों को फंसाकर नाइट्रोजन की कमी पूरी करता है।',
      explanationEn: 'Nepenthes thrives in nitrogen-poor soil (such as Meghalaya) and digests insects for nitrogen.'
    },
    {
      subject: 'evs',
      questionHi: 'वायुमंडल की किस परत में सुरक्षात्मक ओजोन परत (Ozone Layer) स्थित होती है?',
      questionEn: 'In which atmospheric layer is the protective Ozone Layer concentrated?',
      optionsHi: ['समताप मंडल (Stratosphere)', 'क्षोभ मंडल (Troposphere)', 'मध्य मंडल (Mesosphere)', 'बहिर्मंडल (Exosphere)'],
      optionsEn: ['Stratosphere', 'Troposphere', 'Mesosphere', 'Exosphere'],
      correctOptionIndex: 0,
      explanationHi: 'समताप मंडल के निचले भाग में स्थित ओजोन परत सूर्य की हानिकारक पराबैंगनी (UV) किरणों को पृथ्वी पर आने से रोकती है।',
      explanationEn: 'The stratospheric ozone layer absorbs harmful UV-B solar radiation before it reaches Earth’s surface.'
    },
    {
      subject: 'evs',
      questionHi: 'राजस्थान में खेजड़ी वृक्ष के संदर्भ में कौन सा कथन सही है?',
      questionEn: 'Which statement accurately describes the Khejadi tree of Rajasthan?',
      optionsHi: ['इसकी छाल से दवा बनती है, लकड़ी को कीड़ा नहीं लगता और फलियों की सब्जी बनती है', 'इसे अत्यधिक पानी की जरूरत होती है', 'यह केवल हिमालय की चोटियों पर उगता है', 'इसकी पत्तियाँ जहरीली होती हैं'],
      optionsEn: ['Its bark yields medicine, insect-resistant wood, and edible pods (Sangri)', 'Requires heavy daily rainfall', 'Grows strictly in snowy Himalayan peaks', 'Its leaves are toxic to animals'],
      correctOptionIndex: 0,
      explanationHi: 'कम पानी में उगने वाला खेजड़ी रेगिस्तान का कल्पवृक्ष है; इसकी छाल औषधीय, पत्तियाँ चारा व फलियां (सांगरी) सब्जी के काम आती हैं।',
      explanationEn: 'Drought-hardy Khejadi trees yield medicinal bark, fodder leaves, insect-proof timber, and edible Sangri pods.'
    },
    {
      subject: 'evs',
      questionHi: 'अंतरराष्ट्रीय योग दिवस और विश्व पर्यावरण दिवस किस तिथि को मनाए जाते हैं?',
      questionEn: 'On which dates are World Environment Day and International Yoga Day observed respectively?',
      optionsHi: ['5 जून और 21 जून', '22 अप्रैल और 5 जून', '16 सितंबर और 21 जून', '5 जून और 11 जुलाई'],
      optionsEn: ['5 June and 21 June', '22 April and 5 June', '16 September and 21 June', '5 June and 11 July'],
      correctOptionIndex: 0,
      explanationHi: 'विश्व पर्यावरण दिवस 5 जून (1972 स्टॉकहोम सम्मेलन की स्मृति में) तथा अंतरराष्ट्रीय योग दिवस 21 जून को मनाया जाता है।',
      explanationEn: 'World Environment Day falls on June 5, and International Yoga Day is celebrated on June 21.'
    },
    {
      subject: 'evs',
      questionHi: 'विटामिन C की कमी से कौन सा रोग होता है तथा इसका प्रमुख स्रोत क्या है?',
      questionEn: 'Which deficiency disease is caused by lack of Vitamin C (Ascorbic Acid)?',
      optionsHi: ['स्कर्वी (मसूड़ों से खून आना) — आंवला/नींबू', 'रतौंधी — गाजर', 'रिकेट्स — सूर्य का प्रकाश', 'बेरी-बेरी — चावल की भूसी'],
      optionsEn: ['Scurvy (bleeding gums) — prevented by Amla/Citrus fruits', 'Night blindness', 'Rickets', 'Beriberi'],
      correctOptionIndex: 0,
      explanationHi: 'विटामिन C की कमी से स्कर्वी (मसूड़ों में सूजन व रक्तस्राव) होता है; आंवला, नींबू, संतरा इसके श्रेष्ठ स्रोत हैं।',
      explanationEn: 'Vitamin C deficiency leads to Scurvy; citrus fruits and Indian gooseberry (Amla) are rich sources.'
    },
    {
      subject: 'evs',
      questionHi: 'स्लॉथ (Sloth) नामक प्राणी के विषय में NCERT EVS का सही तथ्य क्या है?',
      questionEn: 'Which NCERT EVS fact accurately describes the Sloth?',
      optionsHi: ['यह भालू जैसा दिखता है, पेड़ पर उल्टा लटककर दिन में ~17 घंटे सोता है', 'यह चीते से तेज दौड़ता है', 'यह केवल मांस खाता है', 'यह पानी के अंदर रहता है'],
      optionsEn: ['Looks like a bear and sleeps upside-down on trees for ~17 hours a day', 'Runs faster than a cheetah', 'Strictly carnivorous predator', 'Lives completely underwater'],
      correctOptionIndex: 0,
      explanationHi: 'स्लॉथ लगभग 40 वर्ष जीता है, सप्ताह में एक बार शौच के लिए पेड़ से उतरता है और जिस पेड़ पर रहता है उसी की पत्तियाँ खाता है।',
      explanationEn: 'Sloths spend ~17 hours sleeping hanging upside down, live ~40 years, and eat leaves of their host tree.'
    },
    {
      subject: 'evs',
      questionHi: 'मिनीमाता (Minamata) रोग जल में किस भारी धातु के प्रदूषण से होता है?',
      questionEn: 'Minamata disease is caused by water contamination from which toxic heavy metal?',
      optionsHi: ['पारा (Mercury / Hg)', 'सीसा (Lead)', 'कैडमियम (इटाई-इटाई)', 'आर्सेनिक'],
      optionsEn: ['Mercury (Hg)', 'Lead (Pb)', 'Cadmium (causes Itai-Itai)', 'Arsenic'],
      correctOptionIndex: 0,
      explanationHi: 'पारा (Mercury) प्रदूषण से मिनीमाता रोग तथा कैडमियम (Cadmium) प्रदूषण से इटाई-इटाई रोग होता है।',
      explanationEn: 'Mercury bioaccumulation causes Minamata disease, whereas Cadmium causes Itai-Itai disease.'
    },
    {
      subject: 'evs',
      questionHi: 'प्राथमिक स्तर पर पर्यावरण अध्ययन (EVS) शिक्षण में "क्षेत्रीय भ्रमण" (Field Trip) क्यों सबसे उपयोगी है?',
      questionEn: 'Why are Field Trips highly recommended in primary EVS pedagogy?',
      optionsHi: ['प्रत्यक्ष अनुभव, अवलोकन व वास्तविक परिवेश से जुड़ाव के लिए', 'पिकनिक मनाने के लिए', 'शिक्षक के आराम के लिए', 'किताबें न पढ़ने के लिए'],
      optionsEn: ['They offer firsthand sensory observation and real-world connection', 'Just for picnic recreation', 'To give teachers a break', 'To replace all books'],
      correctOptionIndex: 0,
      explanationHi: 'NCERT NCF 2005 EVS को बच्चे के वास्तविक परिवेश से जोड़ने पर बल देता है, जो प्रत्यक्ष अवलोकन से सार्थक होता है।',
      explanationEn: 'Field visits bridge classroom concepts with tangible real-world inquiry and direct observation.'
    },
    {
      subject: 'evs',
      questionHi: 'भारत का प्रथम राष्ट्रीय उद्यान (National Park) कौन सा है?',
      questionEn: 'Which is India’s first established National Park?',
      optionsHi: ['जिम कॉर्बेट राष्ट्रीय उद्यान (उत्तराखंड)', 'काजीरंगा राष्ट्रीय उद्यान', 'गिर राष्ट्रीय उद्यान', 'सुंदरबन राष्ट्रीय उद्यान'],
      optionsEn: ['Jim Corbett National Park (Uttarakhand)', 'Kaziranga National Park', 'Gir National Park', 'Sundarbans National Park'],
      correctOptionIndex: 0,
      explanationHi: '1936 में हैली नेशनल पार्क के रूप में स्थापित जिम कॉर्बेट (उत्तराखंड) भारत का पहला राष्ट्रीय उद्यान है।',
      explanationEn: 'Established in 1936 as Hailey National Park in Uttarakhand, Jim Corbett is India’s oldest national park.'
    },
    {
      subject: 'evs',
      questionHi: '‘तरुण भारत संघ’ (Tarun Bharat Sangh) नामक संस्था किस कार्य के लिए प्रसिद्ध है?',
      questionEn: 'Which environmental work is the organization "Tarun Bharat Sangh" (Rajendra Singh) famous for?',
      optionsHi: ['जल संरक्षण व पारंपरिक जोहड़/तालाबों का पुनर्जीवन', 'बाघ संरक्षण', 'प्लास्टिक निर्माण', 'सड़क निर्माण'],
      optionsEn: ['Water conservation and revival of traditional ponds (Johads) in Rajasthan', 'Tiger breeding', 'Plastics manufacturing', 'Highway engineering'],
      correctOptionIndex: 0,
      explanationHi: '‘जल पुरुष’ राजेंद्र सिंह के नेतृत्व में तरुण भारत संघ ने राजस्थान के सूखे क्षेत्रों में पुराने तालाब और जोहड़ पुनर्जीवित किए।',
      explanationEn: 'Led by "Waterman of India" Rajendra Singh, Tarun Bharat Sangh revives traditional rainwater harvesting johads.'
    },
    {
      subject: 'evs',
      questionHi: 'झूम खेती (Shifting / Jhoom Cultivation) भारत के किस क्षेत्र में प्रमुखता से की जाती है?',
      questionEn: 'In which region of India is Jhoom (shifting) cultivation traditionally practiced?',
      optionsHi: ['उत्तर-पूर्वी राज्य (जैसे मिजोरम)', 'पंजाब और हरियाणा', 'गुजरात का कच्छ', 'पश्चिमी राजस्थान'],
      optionsEn: ['North-Eastern states (e.g., Mizoram)', 'Punjab and Haryana', 'Kutch, Gujarat', 'Western Rajasthan'],
      correctOptionIndex: 0,
      explanationHi: 'मिजोरम आदि पूर्वोत्तर पहाड़ी राज्यों में एक फसल के बाद जमीन को कुछ वर्षों के लिए खाली छोड़कर खरपतवार जलाकर राख में खेती की जाती है।',
      explanationEn: 'In Mizoram and neighboring NE hills, farmers clear and burn vegetation, sow crops, and let plots fallow to regenerate.'
    },
    {
      subject: 'evs',
      questionHi: 'प्राथमिक स्तर पर कक्षा 1 और 2 में EVS की अलग पाठ्यपुस्तक क्यों नहीं रखी गई है?',
      questionEn: 'Why is there no separate EVS textbook prescribed for Grades 1 and 2 under NCERT?',
      optionsHi: ['पर्यावरण के संदर्भ को भाषा और गणित के माध्यम से एकीकृत रूप में पढ़ाया जाता है', 'कक्षा 1–2 में पर्यावरण जरूरी नहीं है', 'बच्चे पढ़ नहीं सकते', 'स्कूल में समय कम होता है'],
      optionsEn: ['Environmental themes are integrated naturally into Language and Mathematics', 'Environment is unimportant in early grades', 'Children cannot observe nature', 'Schools lack classrooms'],
      correctOptionIndex: 0,
      explanationHi: 'NCF 2005 के अनुसार कक्षा 1 व 2 में बच्चे अपने परिवेश को समग्र (Holistic) रूप से भाषा और गणित में समाहित होकर सीखते हैं।',
      explanationEn: 'NCERT integrates environmental awareness within Language and Math in Classes 1–2 before introducing EVS in Class 3.'
    },
    {
      subject: 'evs',
      questionHi: 'मलेरिया रोग किस परजीवी और मच्छर के कारण फैलता है?',
      questionEn: 'Malaria is caused by which protozoan parasite and transmitted by which vector?',
      optionsHi: ['प्लाज्मोडियम परजीवी — मादा एनाफिलीज मच्छर', 'जीवाणु — मादा एडीज मच्छर', 'विषाणु — क्यूलेक्स मच्छर', 'कवक — घरेलू मक्खी'],
      optionsEn: ['Plasmodium parasite — Female Anopheles mosquito', 'Bacteria — Aedes mosquito', 'Virus — Culex mosquito', 'Fungus — Housefly'],
      correctOptionIndex: 0,
      explanationHi: 'रोनाल्ड रॉस ने खोज की कि मलेरिया प्लाज्मोडियम परजीवी से होता है जो मादा एनाफिलीज मच्छर के काटने से फैलता है; इलाज सिनकोना वृक्ष की छाल से होता है।',
      explanationEn: 'Ronald Ross discovered that Female Anopheles mosquitoes transmit Plasmodium parasites causing Malaria.'
    },
    {
      subject: 'evs',
      questionHi: 'वायुमंडल में कौन सी गैस सर्वाधिक मात्रा में तथा कौन सी गैस ग्रीनहाउस प्रभाव में मुख्य भूमिका निभाती है?',
      questionEn: 'Which gas dominates Earth’s atmosphere (~78%), and which key gas drives anthropogenic global warming?',
      optionsHi: ['नाइट्रोजन (~78%) और कार्बन डाइऑक्साइड (CO2)', 'ऑक्सीजन और नाइट्रोजन', 'हीलियम और आर्गन', 'हाइड्रोजन और मीथेन'],
      optionsEn: ['Nitrogen (~78%) and Carbon Dioxide (CO2)', 'Oxygen and Nitrogen', 'Helium and Argon', 'Hydrogen and Argon'],
      correctOptionIndex: 0,
      explanationHi: 'वायुमंडल में 78% नाइट्रोजन और 21% ऑक्सीजन है; जबकि CO2, CH4 व जलवाष्प मुख्य ग्रीनहाउस गैसें हैं।',
      explanationEn: 'Air is ~78% Nitrogen and ~21% Oxygen; Carbon Dioxide (CO2) is the foremost human-emitted greenhouse gas.'
    },
    {
      subject: 'evs',
      questionHi: 'ब्रेल लिपि (Braille Script) में अक्षर कितने उभरे हुए बिंदुओं के पैटर्न पर आधारित होते हैं?',
      questionEn: 'Louis Braille’s tactile script for visually impaired readers is based on how many raised dot positions?',
      optionsHi: ['6 बिंदुओं पर', '4 बिंदुओं पर', '8 बिंदुओं पर', '10 बिंदुओं पर'],
      optionsEn: ['6 dots', '4 dots', '8 dots', '10 dots'],
      correctOptionIndex: 0,
      explanationHi: 'लुई ब्रेल द्वारा विकसित ब्रेल लिपि मोटे कागज पर 6 उभरे हुए बिंदुओं (3×2 ग्रिड) के संयोजन से पढ़ी जाती है।',
      explanationEn: 'Braille cells use combinations of 6 raised dots arranged in two vertical columns of three.'
    },
    {
      subject: 'evs',
      questionHi: '‘चिपको आंदोलन’ की शुरुआत किस राज्य से और किसके नेतृत्व में हुई थी?',
      questionEn: 'In which state and under whose leadership did the Chipko Movement begin?',
      optionsHi: ['उत्तराखंड — सुंदरलाल बहुगुणा व चंडी प्रसाद भट्ट', 'असम — मेधा पाटकर', 'केरल — राजेंद्र सिंह', 'बिहार — पांडुरंग हेगड़े'],
      optionsEn: ['Uttarakhand — Sunderlal Bahuguna & Chandi Prasad Bhatt', 'Assam — Medha Patkar', 'Kerala — Rajendra Singh', 'Bihar — Pandurang Hegde'],
      correctOptionIndex: 0,
      explanationHi: '1973 में उत्तराखंड (चमोली) में पेड़ों को कटने से बचाने के लिए गौरा देवी, चंडी प्रसाद भट्ट व सुंदरलाल बहुगुणा ने चिपको आंदोलन चलाया।',
      explanationEn: 'Started in 1973 in Chamoli (Uttarakhand), villagers led by Gaura Devi, Chandi Prasad Bhatt, and Sunderlal Bahuguna hugged trees.'
    },
    {
      subject: 'evs',
      questionHi: 'कांसा (Bronze) किन दो धातुओं की मिश्र धातु (Alloy) है?',
      questionEn: 'Bronze is an alloy composed primarily of which two metals?',
      optionsHi: ['तांबा और टिन (Copper + Tin)', 'तांबा और जस्ता (Brass)', 'लोहा और कार्बन', 'एल्यूमीनियम और मैग्नीशियम'],
      optionsEn: ['Copper and Tin', 'Copper and Zinc (that is Brass)', 'Iron and Carbon', 'Aluminum and Nickel'],
      correctOptionIndex: 0,
      explanationHi: 'कांसा (Bronze) = तांबा (Cu) + टिन (Sn); जबकि पीतल (Brass) = तांबा + जस्ता (Zn)।',
      explanationEn: 'Bronze mixes Copper with Tin, whereas Brass combines Copper with Zinc.'
    },
    {
      subject: 'evs',
      questionHi: '‘अंतर्राष्ट्रीय अम्ल वर्षा सूचना केंद्र’ कहाँ स्थित है और अम्ल वर्षा किन गैसों से होती है?',
      questionEn: 'Acid rain is primarily formed by emissions of which two gases reacting with atmospheric moisture?',
      optionsHi: ['सल्फर डाइऑक्साइड (SO2) और नाइट्रोजन ऑक्साइड (NOx)', 'ऑक्सीजन और आर्गन', 'मीथेन और हीलियम', 'नाइट्रोजन और हाइड्रोजन'],
      optionsEn: ['Sulfur Dioxide (SO2) and Nitrogen Oxides (NOx)', 'Oxygen and Argon', 'Methane and Helium', 'Nitrogen and Hydrogen'],
      correctOptionIndex: 0,
      explanationHi: 'SO2 और NO2 वर्षा के जल से मिलकर सल्फ्यूरिक व नाइट्रिक अम्ल बनाते हैं, जिससे ताजमहल जैसी इमारतों को संगमरमर कैंसर होता है।',
      explanationEn: 'SO2 and NOx form sulfuric and nitric acids in rainwater, damaging soils, lakes, and stone monuments.'
    },
    {
      subject: 'evs',
      questionHi: '‘प्रोजेक्ट टाइगर’ (Project Tiger) भारत में बाघों के संरक्षण हेतु किस वर्ष प्रारंभ किया गया था?',
      questionEn: 'In which year was India’s landmark wildlife conservation programme "Project Tiger" launched?',
      optionsHi: ['1973 (जिम कॉर्बेट राष्ट्रीय उद्यान से)', '1986', '1992', '1952'],
      optionsEn: ['1973 (from Jim Corbett National Park)', '1986', '1992', '1952'],
      correctOptionIndex: 0,
      explanationHi: '1 अप्रैल 1973 को उत्तराखंड के जिम कॉर्बेट (तत्कालीन हेली) नेशनल पार्क से प्रोजेक्ट टाइगर की शुरुआत हुई।',
      explanationEn: 'Launched in April 1973 at Jim Corbett National Park, Project Tiger protects Bengal tigers and their habitats.'
    },
    {
      subject: 'evs',
      questionHi: 'असम का एक सींग वाला गैंडा (One-Horned Rhinoceros) किस प्रसिद्ध राष्ट्रीय उद्यान में पाया जाता है?',
      questionEn: 'Which National Park in Assam is globally renowned for conserving the Great Indian One-Horned Rhinoceros?',
      optionsHi: ['काजीरंगा राष्ट्रीय उद्यान', 'गिर राष्ट्रीय उद्यान (एशियाई शेर)', 'केवलादेव घना (राजस्थान)', 'दुधवा राष्ट्रीय उद्यान (उ.प्र.)'],
      optionsEn: ['Kaziranga National Park', 'Gir National Park', 'Keoladeo National Park', 'Dudhwa National Park'],
      correctOptionIndex: 0,
      explanationHi: 'काजीरंगा (असम) एक सींग वाले गैंडे के लिए, गिर (गुजरात) एशियाई शेर के लिए तथा दुधवा (लखीमपुर खीरी) उ.प्र. का प्रमुख उद्यान है।',
      explanationEn: 'Kaziranga shelters two-thirds of the world’s Indian one-horned rhinos and is a UNESCO World Heritage Site.'
    },
    {
      subject: 'evs',
      questionHi: 'बिहार की प्रसिद्ध पारंपरिक लोक चित्रकला "मधुबनी" बनाने के लिए मुख्यतः किन रंगों का उपयोग किया जाता है?',
      questionEn: 'In Bihar’s traditional Madhubani folk painting, what is primarily used as the paint base and pigment?',
      optionsHi: ['पिसे हुए चावल का घोल तथा हल्दी, नील, फूलों व पत्तियों के प्राकृतिक रंग', 'सिंथेटिक ऑयल पेंट और स्प्रे', 'केवल चारकोल पाउडर', 'प्लास्टिक एक्रेलिक शीट'],
      optionsEn: ['Rice paste mixed with natural pigments like turmeric, indigo, and flower extracts', 'Synthetic spray paints', 'Industrial oil enamel', 'Plastic acrylic sheets'],
      correctOptionIndex: 0,
      explanationHi: 'NCERT EVS में वर्णित मधुबनी (मिथिला) चित्रकला में चावल के आटे के पेस्ट और हल्दी, नील व फूलों के प्राकृतिक रंगों का प्रयोग होता है।',
      explanationEn: 'Madhubani artists mix powdered rice paste with natural dyes derived from turmeric, indigo, and blossoms.'
    },
    {
      subject: 'evs',
      questionHi: 'राजस्थान के प्रसिद्ध जल संरक्षण कार्यकर्ता "राजेंद्र सिंह" (वाटरमैन ऑफ इंडिया) ने "तरुण भारत संघ" के माध्यम से किस पारंपरिक जल प्रणाली को पुनर्जीवित किया?',
      questionEn: 'Which traditional rainwater-harvesting structures were revived by "Waterman of India" Dr. Rajendra Singh in Rajasthan?',
      optionsHi: ['जोहड़ और बावड़ी (Johads & Stepwells)', 'बाँस ड्रिप सिंचाई (मेघालय)', 'कूहल नहरें (हिमाचल)', 'सुरंगम (केरल)'],
      optionsEn: ['Johads and Baolis (check-dams and stepwells)', 'Bamboo drip irrigation', 'Kulhs of Himachal', 'Surangams of Kerala'],
      correctOptionIndex: 0,
      explanationHi: 'तरुण भारत संघ ने अलवर में पारंपरिक जोहड़ (मिट्टी के छोटे बांध) बनवाकर कई सूखी नदियों को पुनर्जीवित किया।',
      explanationEn: 'Dr. Rajendra Singh’s Tarun Bharat Sangh restored community Johads, recharging groundwater across arid Rajasthan.'
    },
    {
      subject: 'evs',
      questionHi: 'NCF 2005 के अनुसार कक्षा 3 से 5 के पर्यावरण अध्ययन (EVS) पाठ्यक्रम में कितने मुख्य थीम (Themes) निर्धारित हैं?',
      questionEn: 'How many core thematic areas structure the NCERT Primary EVS curriculum (Classes 3–5)?',
      optionsHi: ['6 मुख्य थीम (परिवार व मित्र, भोजन, पानी, आश्रय, यात्रा, हम चीज़ें कैसे बनाते हैं)', '3 मुख्य थीम', '10 मुख्य थीम', '12 मुख्य थीम'],
      optionsEn: ['6 Themes (Family & Friends, Food, Water, Shelter, Travel, Things We Make & Do)', '3 Themes', '10 Themes', '12 Themes'],
      correctOptionIndex: 0,
      explanationHi: 'NCF 2005 ने रटने से बचने हेतु EVS को विज्ञान/सामाजिक विज्ञान में बांटने के बजाय 6 एकीकृत थीम्स में संकलित किया है।',
      explanationEn: 'NCERT organizes primary EVS around 6 integrated real-world themes to connect child experience with the environment.'
    },
    {
      subject: 'evs',
      questionHi: '‘मीनामाता’ (Minamata) रोग किस विषाक्त तत्व के जल प्रदूषण से तथा ‘इटाई-इटाई’ रोग किस तत्व से होता है?',
      questionEn: 'Minamata disease and Itai-Itai disease are caused respectively by water contamination with which heavy metals?',
      optionsHi: ['पारा (Mercury) और कैडमियम (Cadmium)', 'सीसा (Lead) और आर्सेनिक', 'तांबा और लोहा', 'फ्लोराइड और नाइट्रेट'],
      optionsEn: ['Mercury (Hg) and Cadmium (Cd)', 'Lead and Arsenic', 'Copper and Iron', 'Fluoride and Nitrate'],
      correctOptionIndex: 0,
      explanationHi: 'जापान में पारे (मिथाइल मर्करी) से मिनीमाता रोग, कैडमियम से इटाई-इटाई, तथा नाइट्रेट की अधिकता से शिशुओं में ब्लू बेबी सिंड्रोम होता है।',
      explanationEn: 'Methylmercury poisoning triggers Minamata disease, while chronic Cadmium exposure causes painful Itai-Itai disease.'
    },
    {
      subject: 'evs',
      questionHi: 'निम्नलिखित में से कौन सा "गैर-नवीकरणीय" (Non-Renewable) ऊर्जा संसाधन है?',
      questionEn: 'Which of the following represents a Non-Renewable energy resource?',
      optionsHi: ['कोयला एवं पेट्रोलियम (जीवाश्म ईंधन)', 'सौर ऊर्जा', 'पवन ऊर्जा', 'ज्वारीय ऊर्जा'],
      optionsEn: ['Coal and Petroleum (Fossil Fuels)', 'Solar Energy', 'Wind Energy', 'Tidal Energy'],
      correctOptionIndex: 0,
      explanationHi: 'कोयला, पेट्रोलियम व प्राकृतिक गैस करोड़ों वर्षों में बनते हैं और इनके भंडार सीमित हैं; अतः ये अनवीकरणीय ऊर्जा स्रोत हैं।',
      explanationEn: 'Fossil fuels take millions of years to form and deplete upon extraction, unlike renewable solar or wind energy.'
    },
    {
      subject: 'evs',
      questionHi: 'रामसर सम्मेलन (Ramsar Convention - 1971) विश्व स्तर पर किसके संरक्षण से संबंधित है?',
      questionEn: 'The Ramsar Convention (1971) is an international treaty dedicated to the conservation of?',
      optionsHi: ['आर्द्रभूमियाँ (Wetlands)', 'मरुस्थलीय रेत के टीले', 'कोयला खदानें', 'अंतरिक्ष उपग्रह'],
      optionsEn: ['Wetlands of International Importance', 'Arid desert dunes', 'Coal mines', 'Space debris'],
      correctOptionIndex: 0,
      explanationHi: '2 फरवरी 1971 को ईरान के रामसर शहर में आर्द्रभूमि संरक्षण हेतु समझौता हुआ; प्रतिवर्ष 2 फरवरी को विश्व आर्द्रभूमि दिवस मनाया जाता है।',
      explanationEn: 'Signed in Ramsar (Iran) on Feb 2, 1971, the convention safeguards wetlands; Feb 2 is World Wetlands Day.'
    },
    {
      subject: 'evs',
      questionHi: '‘झूम खेती’ (Shifting Cultivation) भारत के किस क्षेत्र में प्रमुखता से प्रचलित है और इसकी मुख्य विशेषता क्या है?',
      questionEn: 'In which Indian region is "Jhoom" (Shifting) cultivation prominently practiced?',
      optionsHi: ['उत्तर-पूर्वी राज्य (जैसे मिजोरम, नागालैंड) — झाड़ियाँ काटकर जलाकर खेती करना', 'पश्चिमी राजस्थान का मरुस्थल', 'पंजाब का दोआब मैदान', 'गुजरात का कच्छ रण'],
      optionsEn: ['North-Eastern states (Mizoram, Nagaland) — clearing & burning patches cyclically', 'Western Thar desert', 'Punjab alluvial plains', 'Rann of Kutch'],
      correctOptionIndex: 0,
      explanationHi: 'मिजोरम आदि पूर्वोत्तर पहाड़ियों में एक फसल के बाद जमीन को कई वर्ष परती छोड़कर झाड़ियों की राख को खाद के रूप में इस्तेमाल किया जाता है।',
      explanationEn: 'NCERT EVS highlights Mizoram’s Jhoom farming where fields are left fallow for years and ash enriches soil.'
    },
    {
      subject: 'evs',
      questionHi: 'एक ही पोषी स्तर से अगले पोषी स्तर में ऊर्जा स्थानांतरण का "10% नियम" (10% Law) किस पारिस्थितिकीविद् ने दिया?',
      questionEn: 'Who formulated the "10% Law" of energy transfer across trophic levels in an ecosystem?',
      optionsHi: ['रेमंड लिंडमैन (Raymond Lindeman, 1942)', 'अर्नेस्ट हेकल', 'ए.जी. टांसले', 'ई.पी. ओडम'],
      optionsEn: ['Raymond Lindeman (1942)', 'Ernst Haeckel', 'A.G. Tansley', 'E.P. Odum'],
      correctOptionIndex: 0,
      explanationHi: 'लिंडमैन के 10% नियम के अनुसार खाद्य श्रृंखला में प्रत्येक अगले स्तर पर केवल ~10% ऊर्जा ही संचित होती है, शेष 90% श्वसन व ऊष्मा में व्यय होती है।',
      explanationEn: 'Lindeman showed that roughly only 10% of assimilated energy passes to the next consumer level.'
    },
    {
      subject: 'evs',
      questionHi: 'लद्दाख के चांगपा (Changpa) जनजाति के लोग जिन विशेष टेंटों में रहते हैं उन्हें क्या कहते हैं तथा जिन बकरियों से पश्मीना ऊन मिलती है वे कहाँ पाली जाती हैं?',
      questionEn: 'What are the traditional yak-hair tents of Ladakh’s Changpa herders (famous for Pashmina goats) called?',
      optionsHi: ['रेबो (Rebo)', 'लेखा (बकरियों का बाड़ा)', 'इग्लू', 'डोंगा (कश्मीर नाव घर)'],
      optionsEn: ['Rebo', 'Lekha (stone corral for goats)', 'Igloo', 'Donga'],
      correctOptionIndex: 0,
      explanationHi: 'चांगपा लोग याक के बालों से बने शंकुनुमा तंबू "रेबो" में रहते हैं और अपनी बकरियों को पत्थर की दीवार "लेखा" में रखते हैं।',
      explanationEn: 'Changpa nomads dwell in wind-resistant Rebo tents and shelter Pashmina goats in stone enclosures called Lekha.'
    },
    {
      subject: 'evs',
      questionHi: 'पर्यावरण अध्ययन (EVS) में "फील्ड ट्रिप" (क्षेत्र भ्रमण) का सबसे बड़ा शैक्षिक लाभ क्या है?',
      questionEn: 'What is the primary pedagogical value of organizing Field Trips in primary EVS teaching?',
      optionsHi: ['प्रत्यक्ष अवलोकन व वास्तविक अनुभव द्वारा स्थायी अधिगम', 'केवल कक्षा का समय काटना', 'छात्रों को अनुशासन में बांधना', 'लिखित परीक्षा रद्द करना'],
      optionsEn: ['Direct first-hand observation and experiential learning in real surroundings', 'Passing classroom hours', 'Strict silent drilling', 'Canceling assessments'],
      correctOptionIndex: 0,
      explanationHi: 'क्षेत्र भ्रमण बच्चों को प्रकृति, ऐतिहासिक स्मारक व समुदाय से सीधे जोड़कर अवलोकन, प्रश्न पूछने और संवेदनशीलता विकसित करता है।',
      explanationEn: 'Field visits foster curiosity, sensory observation, and authentic connection between textbook concepts and life.'
    },
  ],

  science: [
    {
      subject: 'science',
      questionHi: 'पादप कोशिका में उपस्थित परंतु जंतु कोशिका में अनुपस्थित कोशिकांग कौन सा है?',
      questionEn: 'Which cellular structure is present in plant cells but absent in animal cells?',
      optionsHi: ['कोशिका भित्ति और हरितलवक (Cell Wall & Chloroplast)', 'माइटोकॉन्ड्रिया', 'राइबोसोम', 'केंद्रक'],
      optionsEn: ['Cell Wall and Chloroplasts', 'Mitochondria', 'Ribosomes', 'Nucleus'],
      correctOptionIndex: 0,
      explanationHi: 'पादप कोशिकाओं में सेल्यूलोज की कोशिका भित्ति तथा प्रकाश संश्लेषण हेतु क्लोरोप्लास्ट होते हैं, जो जंतु कोशिका में नहीं होते।',
      explanationEn: 'Plant cells possess a cellulosic cell wall and chloroplasts, both lacking in animal cells.'
    },
    {
      subject: 'science',
      questionHi: 'नीले लिटमस पेपर को लाल रंग में कौन परिवर्तित करता है?',
      questionEn: 'Which substance turns blue litmus paper red?',
      optionsHi: ['अम्ल (Acid, pH < 7)', 'क्षार (Base, pH > 7)', 'आसुत जल (pH = 7)', 'उदासीन लवण'],
      optionsEn: ['Acids (pH < 7)', 'Bases / Alkalis (pH > 7)', 'Distilled Water (pH 7)', 'Neutral Salts'],
      correctOptionIndex: 0,
      explanationHi: 'अम्ल नीले लिटमस को लाल कर देते हैं, जबकि क्षार लाल लिटमस को नीला कर देते हैं।',
      explanationEn: 'Acids turn blue litmus red; bases turn red litmus blue.'
    },
    {
      subject: 'science',
      questionHi: 'ओम के नियम (Ohm’s Law) के अनुसार किसी चालक के सिरों पर विभवांतर (V) और धारा (I) में क्या संबंध है?',
      questionEn: 'According to Ohm’s Law at constant temperature, how are Voltage (V) and Current (I) related?',
      optionsHi: ['V = I × R', 'V = I / R', 'R = V × I', 'I = V × R'],
      optionsEn: ['V = I × R', 'V = I / R', 'R = V × I', 'I = V × R'],
      correctOptionIndex: 0,
      explanationHi: 'स्थिर ताप पर किसी चालक में प्रवाहित धारा विभवांतर के समानुपाती होती है: V = IR, जहाँ R प्रतिरोध (ओम) है।',
      explanationEn: 'Ohm’s Law states V = IR, where resistance R remains constant for ohmic conductors at steady temperature.'
    },
    {
      subject: 'science',
      questionHi: 'समतल दर्पण (Plane Mirror) द्वारा बनने वाले प्रतिबिंब की प्रकृति कैसी होती है?',
      questionEn: 'What is the nature of an image formed by a plane mirror?',
      optionsHi: ['आभासी, सीधा तथा वस्तु के बराबर आकार का', 'वास्तविक तथा उल्टा', 'वस्तु से हमेशा छोटा', 'वास्तविक तथा बड़ा'],
      optionsEn: ['Virtual, erect, and same size as the object', 'Real and inverted', 'Always diminished', 'Real and magnified'],
      correctOptionIndex: 0,
      explanationHi: 'समतल दर्पण सदैव आभासी (Virtual), सीधा, समान आकार और पार्श्व परिवर्तित (Laterally inverted) प्रतिबिंब बनाता है।',
      explanationEn: 'Plane mirrors always create virtual, upright, laterally inverted images equal in size to the object.'
    },
    {
      subject: 'science',
      questionHi: 'मनुष्य के शरीर की सबसे बड़ी ग्रंथि (Largest Gland) कौन सी है जो पित्त रस स्रावित करती है?',
      questionEn: 'Which is the largest gland in the human body that secretes bile juice?',
      optionsHi: ['यकृत (Liver)', 'अग्न्याशय (Pancreas)', 'पीयूष ग्रंथि (Pituitary)', 'थायरॉयड ग्रंथि'],
      optionsEn: ['Liver', 'Pancreas', 'Pituitary Gland', 'Thyroid Gland'],
      correctOptionIndex: 0,
      explanationHi: 'यकृत (Liver) मानव शरीर की सबसे बड़ी ग्रंथि है जो पित्त रस (Bile) बनाती है (यह पित्ताशय में संचित होकर वसा के पाचन में मदद करता है)।',
      explanationEn: 'The Liver is the body’s largest gland; its bile emulsifies fats in the small intestine.'
    },
    {
      subject: 'science',
      questionHi: 'ध्वनि की चाल (Speed of Sound) निम्नलिखित में से किस माध्यम में सर्वाधिक होती है?',
      questionEn: 'In which medium does sound travel the fastest?',
      optionsHi: ['ठोस (जैसे इस्पात / स्टील)', 'द्रव (जैसे जल)', 'गैस (जैसे वायु)', 'निर्वात (Vacuum)'],
      optionsEn: ['Solids (e.g., Steel)', 'Liquids (e.g., Water)', 'Gases (e.g., Air)', 'Vacuum'],
      correctOptionIndex: 0,
      explanationHi: 'ध्वनि अनुदैर्ध्य यांत्रिक तरंग है जिसे माध्यम चाहिए; यह निर्वात में नहीं चलती और ठोस > द्रव > गैस के क्रम में सर्वाधिक तेज चलती है।',
      explanationEn: 'Sound is a mechanical wave traveling fastest in tightly packed solids (Solid > Liquid > Gas) and cannot cross vacuum.'
    },
    {
      subject: 'science',
      questionHi: 'कोशिका का "पावरहाउस" (Powerhouse of the Cell) किसे कहा जाता है?',
      questionEn: 'Which organelle is famously termed the "Powerhouse of the Cell"?',
      optionsHi: ['माइटोकॉन्ड्रिया (Mitochondria)', 'गॉल्जीकाय', 'लाइसोसोम', 'रिक्तिका'],
      optionsEn: ['Mitochondria', 'Golgi Apparatus', 'Lysosome', 'Vacuole'],
      correctOptionIndex: 0,
      explanationHi: 'माइटोकॉन्ड्रिया कोशिकीय श्वसन द्वारा ATP के रूप में ऊर्जा उत्पन्न करता है, जबकि लाइसोसोम को आत्मघाती थैली कहते हैं।',
      explanationEn: 'Mitochondria synthesize ATP energy via aerobic cellular respiration.'
    },
    {
      subject: 'science',
      questionHi: 'लोहे में जंग लगना (Rusting of Iron) किस प्रकार का परिवर्तन है?',
      questionEn: 'What type of process is the rusting of iron?',
      optionsHi: ['रासायनिक परिवर्तन (ऑक्सीकरण)', 'भौतिक परिवर्तन', 'उत्क्रमणीय परिवर्तन', 'ऊर्ध्वपातन'],
      optionsEn: ['Chemical change (Oxidation)', 'Physical change', 'Reversible change', 'Sublimation'],
      correctOptionIndex: 0,
      explanationHi: 'नमी और ऑक्सीजन की उपस्थिति में लोहे पर आयरन ऑक्साइड (जंग) बनना एक अनुत्क्रमणीय रासायनिक परिवर्तन है।',
      explanationEn: 'Iron reacts permanently with oxygen and moisture to form hydrated iron(III) oxide, a chemical change.'
    },
    {
      subject: 'science',
      questionHi: 'रक्त का थक्का जमने (Blood Clotting) में कौन सा विटामिन सहायक होता है?',
      questionEn: 'Which vitamin is essential for proper blood coagulation (clotting)?',
      optionsHi: ['विटामिन K', 'विटामिन A', 'विटामिन D', 'विटामिन B1'],
      optionsEn: ['Vitamin K', 'Vitamin A', 'Vitamin D', 'Vitamin B1'],
      correctOptionIndex: 0,
      explanationHi: 'विटामिन K यकृत में प्रोथ्रोम्बिन आदि क्लॉटिंग कारकों के निर्माण के लिए आवश्यक है।',
      explanationEn: 'Vitamin K enables synthesis of clotting factors such as prothrombin in the liver.'
    },
    {
      subject: 'science',
      questionHi: 'कपूर (Camphor) और नेफ्थलीन का ठोस से सीधे गैस में बदलना क्या कहलाता है?',
      questionEn: 'What is the direct transition of camphor or naphthalene from solid to gas called?',
      optionsHi: ['ऊर्ध्वपातन (Sublimation)', 'वाष्पीकरण', 'संघनन', 'गलन'],
      optionsEn: ['Sublimation', 'Evaporation', 'Condensation', 'Melting'],
      correctOptionIndex: 0,
      explanationHi: 'बिना द्रव अवस्था में बदले ठोस का सीधे वाष्प बनना ऊर्ध्वपातन (Sublimation) कहलाता है।',
      explanationEn: 'Sublimation bypasses the liquid phase entirely, turning a solid directly into vapor.'
    },
    {
      subject: 'science',
      questionHi: 'विज्ञान शिक्षण में "अन्वेषण विधि" (Heuristic Method) के प्रतिपादक कौन थे?',
      questionEn: 'Who pioneered the "Heuristic (Discovery) Method" in Science teaching?',
      optionsHi: ['प्रो. एच. ई. आर्मस्ट्रांग', 'किलपैट्रिक', 'हरबर्ट', 'सुकरात'],
      optionsEn: ['Prof. H. E. Armstrong', 'W. H. Kilpatrick', 'J. F. Herbart', 'Socrates'],
      correctOptionIndex: 0,
      explanationHi: 'प्रो. आर्मस्ट्रांग ने "मैं स्वयं खोजता हूँ" (Heurisco) सिद्धांत पर आधारित ह्यूरिस्टिक विधि दी, जिससे छात्र वैज्ञानिक की भांति प्रयोग करते हैं।',
      explanationEn: 'H. E. Armstrong designed the Heuristic method so learners discover scientific laws experimentally themselves.'
    },
    {
      subject: 'science',
      questionHi: 'खाने का सोडा (Baking Soda) का रासायनिक नाम और सूत्र क्या है?',
      questionEn: 'What is the chemical name and formula of Baking Soda?',
      optionsHi: ['सोडियम बाइकार्बोनेट (NaHCO3)', 'सोडियम कार्बोनेट (Na2CO3)', 'सोडियम क्लोराइड (NaCl)', 'कैल्शियम कार्बोनेट (CaCO3)'],
      optionsEn: ['Sodium Bicarbonate (NaHCO3)', 'Sodium Carbonate (Washing Soda)', 'Sodium Chloride', 'Calcium Carbonate'],
      correctOptionIndex: 0,
      explanationHi: 'बेकिंग सोडा NaHCO3 (सोडियम हाइड्रोजन कार्बोनेट) है, जबकि धोने का सोडा Na2CO3·10H2O होता है।',
      explanationEn: 'Baking soda is Sodium Bicarbonate (NaHCO3), distinct from washing soda (Na2CO3·10H2O).'
    },
    {
      subject: 'science',
      questionHi: 'बल (Force) का SI मात्रक क्या होता है?',
      questionEn: 'What is the standard SI unit of Force?',
      optionsHi: ['न्यूटन (Newton)', 'जूल (Joule)', 'वाट (Watt)', 'पास्कल (Pascal)'],
      optionsEn: ['Newton (N)', 'Joule (Energy)', 'Watt (Power)', 'Pascal (Pressure)'],
      correctOptionIndex: 0,
      explanationHi: 'बल (F = ma) का SI मात्रक न्यूटन (kg·m/s²), कार्य/ऊर्जा का जूल, शक्ति का वाट और दाब का पास्कल है।',
      explanationEn: 'Force is measured in Newtons (kg·m/s²); Joules measure work/energy and Pascals measure pressure.'
    },
    {
      subject: 'science',
      questionHi: 'निकट दृष्टि दोष (Myopia) के निवारण हेतु चश्मे में किस लेंस का प्रयोग किया जाता है?',
      questionEn: 'Which type of corrective lens is prescribed for Myopia (nearsightedness)?',
      optionsHi: ['अवतल लेंस (Concave Lens)', 'उत्तल लेंस (Convex Lens)', 'बेलनाकार लेंस', 'समतल कांच'],
      optionsEn: ['Concave (Diverging) Lens', 'Convex (Converging) Lens', 'Cylindrical Lens', 'Plain Glass'],
      correctOptionIndex: 0,
      explanationHi: 'निकट दृष्टि दोष (Myopia) में अवतल लेंस तथा दूर दृष्टि दोष (Hypermetropia) में उत्तल लेंस प्रयोग होता है।',
      explanationEn: 'Myopia uses a diverging Concave lens; Hypermetropia uses a converging Convex lens.'
    },
    {
      subject: 'science',
      questionHi: 'प्रोकैरियोटिक कोशिकाओं (जैसे जीवाणु) में निम्नलिखित में से क्या अनुपस्थित होता है?',
      questionEn: 'Which structure is characteristically absent in Prokaryotic cells such as bacteria?',
      optionsHi: ['सुसंगठित केंद्रक झिल्ली (Nuclear Membrane)', 'राइबोसोम', 'कोशिका द्रव्य', 'आनुवंशिक पदार्थ (DNA)'],
      optionsEn: ['A membrane-bound Nucleus', 'Ribosomes', 'Cytoplasm', 'Genetic DNA'],
      correctOptionIndex: 0,
      explanationHi: 'प्रोकैरियोटिक जीवों में केंद्रक झिल्ली नहीं होती और आनुवंशिक पदार्थ न्यूक्लियॉइड क्षेत्र में खुला रहता है।',
      explanationEn: 'Prokaryotes lack a true nuclear envelope, keeping their circular DNA in an unbound nucleoid.'
    },
    {
      subject: 'science',
      questionHi: 'मनुष्य का सामान्य रक्तदाब (Blood Pressure) कितना होता है तथा इसे किस यंत्र से मापा जाता है?',
      questionEn: 'What is normal resting human Blood Pressure and which instrument measures it?',
      optionsHi: ['120/80 mmHg — स्फिग्मोमैनोमीटर', '140/90 mmHg — स्टेथोस्कोप', '80/120 mmHg — बैरोमीटर', '100/60 mmHg — लैक्टोमीटर'],
      optionsEn: ['120/80 mmHg — Sphygmomanometer', '140/90 mmHg — Stethoscope', '80/120 mmHg — Barometer', '100/60 mmHg — Lactometer'],
      correctOptionIndex: 0,
      explanationHi: 'सामान्य सिस्टोलिक/डायस्टोलिक रक्तदाब 120/80 mmHg है जिसे स्फिग्मोमैनोमीटर से मापा जाता है; लैक्टोमीटर दूध की शुद्धता मापता है।',
      explanationEn: 'Normal arterial BP averages 120 mmHg systolic over 80 mmHg diastolic, measured with a Sphygmomanometer.'
    },
    {
      subject: 'science',
      questionHi: 'कौन सा रक्त समूह "सर्वदाता" (Universal Donor) तथा कौन सा "सर्वग्राही" (Universal Recipient) कहलाता है?',
      questionEn: 'Which human blood groups act as the Universal Red-Cell Donor and Universal Recipient respectively?',
      optionsHi: ['O⁻ (सर्वदाता) तथा AB⁺ (सर्वग्राही)', 'AB⁺ (सर्वदाता) तथा O⁻ (सर्वग्राही)', 'A⁺ तथा B⁻', 'केवल B⁺'],
      optionsEn: ['O-negative (Universal Donor) and AB-positive (Universal Recipient)', 'AB-positive and O-negative', 'A-positive and B-negative', 'Only B-positive'],
      correctOptionIndex: 0,
      explanationHi: 'O रक्त समूह में A/B प्रतिजन नहीं होते (Rh⁻ होने पर O⁻ सर्वदाता) और AB⁺ में कोई एंटीबॉडी नहीं होती (सर्वग्राही)।',
      explanationEn: 'O-negative red cells carry neither A, B, nor Rh antigens; AB-positive plasma lacks anti-A/B/Rh antibodies.'
    },
    {
      subject: 'science',
      questionHi: 'अग्न्याशय (Pancreas) के लैंगरहैंस की द्वीपिकाओं से स्रावित कौन सा हार्मोन रक्त में शर्करा (Glucose) के स्तर को नियंत्रित करता है?',
      questionEn: 'Which hormone secreted by the Islets of Langerhans in the Pancreas lowers elevated blood glucose levels?',
      optionsHi: ['इंसुलिन (Insulin)', 'थायरॉक्सिन', 'एड्रेनालिन', 'वृद्धि हार्मोन'],
      optionsEn: ['Insulin', 'Thyroxine', 'Adrenaline', 'Growth Hormone'],
      correctOptionIndex: 0,
      explanationHi: 'बीटा कोशिकाओं से स्रावित इंसुलिन की कमी से मधुमेह (Diabetes Mellitus) रोग होता है।',
      explanationEn: 'Beta cells of pancreatic islets secrete Insulin; its deficiency or resistance causes Diabetes Mellitus.'
    },
    {
      subject: 'science',
      questionHi: 'कमरे के सामान्य तापमान पर कौन सी धातु द्रव अवस्था (Liquid State) में पाई जाती है?',
      questionEn: 'Which metal exists naturally as a liquid at standard room temperature (25°C)?',
      optionsHi: ['पारा (Mercury - Hg)', 'ब्रोमीन (अधातु द्रव)', 'सोडियम', 'एल्यूमीनियम'],
      optionsEn: ['Mercury (Hg)', 'Bromine (non-metal liquid)', 'Sodium', 'Aluminum'],
      correctOptionIndex: 0,
      explanationHi: 'पारा (Mercury) एकमात्र द्रव धातु है, जबकि ब्रोमीन (Bromine) कमरे के ताप पर द्रव अवस्था वाली अधातु है।',
      explanationEn: 'Mercury is the only metallic element liquid at room temperature, whereas Bromine is a liquid non-metal.'
    },
    {
      subject: 'science',
      questionHi: 'प्लास्टर ऑफ पेरिस (POP) का रासायनिक सूत्र क्या है जिसे जिप्सम को गर्म करके बनाया जाता है?',
      questionEn: 'What is the chemical formula of Plaster of Paris (POP), obtained by heating Gypsum?',
      optionsHi: ['CaSO4 · ½H2O', 'CaSO4 · 2H2O (जिप्सम)', 'CaCO3 (संगमरमर)', 'CaOCl2 (ब्लीचिंग पाउडर)'],
      optionsEn: ['CaSO4 · ½H2O (Calcium sulfate hemihydrate)', 'CaSO4 · 2H2O (Gypsum)', 'CaCO3 (Limestone)', 'CaOCl2 (Bleaching powder)'],
      correctOptionIndex: 0,
      explanationHi: 'जिप्सम (CaSO4·2H2O) को 373K (100°C) पर गर्म करने से प्लास्टर ऑफ पेरिस (CaSO4·½H2O) बनता है जो टूटी हड्डियों पर प्लास्टर चढ़ाने में काम आता है।',
      explanationEn: 'Heating Gypsum at 373 K drives off water to produce Calcium Sulfate Hemihydrate (CaSO4·½H2O).'
    },
    {
      subject: 'science',
      questionHi: 'विद्युत फ्यूज तार (Electric Fuse Wire) किस सिद्धांत पर कार्य करता है तथा किस गुण वाला होना चाहिए?',
      questionEn: 'On which physical effect does an Electric Fuse operate, and what properties must the fuse wire possess?',
      optionsHi: ['विद्युत धारा का ऊष्मीय प्रभाव — उच्च प्रतिरोध एवं निम्न गलनांक', 'चुंबकीय प्रभाव — उच्च गलनांक', 'रासायनिक प्रभाव — शून्य प्रतिरोध', 'प्रकाश विद्युत प्रभाव'],
      optionsEn: ['Heating effect of current — High resistance and Low melting point', 'Magnetic effect — High melting point', 'Chemical effect — Zero resistance', 'Photoelectric effect'],
      correctOptionIndex: 0,
      explanationHi: 'जूल ऊष्मीय नियम (H=I²Rt) के अनुसार शॉर्ट सर्किट या ओवरलोड होने पर टिन-सीसा मिश्रधातु का फ्यूज तार कम गलनांक के कारण तुरंत पिघलकर परिपथ बचाता है।',
      explanationEn: 'A tin-lead alloy fuse has high resistance and low melting point so it melts safely during current surges.'
    },
    {
      subject: 'science',
      questionHi: 'आसमान का रंग नीला दिखाई देने तथा सूर्योदय/सूर्यास्त के समय सूर्य के लाल दिखने का प्रमुख प्रकाशिक कारण क्या है?',
      questionEn: 'Which optical phenomenon causes the clear daytime sky to appear blue and the setting sun to appear reddish?',
      optionsHi: ['प्रकाश का प्रकीर्णन (Scattering of Light / Rayleigh Scattering)', 'पूर्ण आंतरिक परावर्तन (हीरे का चमकना)', 'प्रकाश का व्यतिकरण', 'केवल अपवर्तन'],
      optionsEn: ['Rayleigh Scattering of Light', 'Total Internal Reflection', 'Interference of Light', 'Simple Refraction'],
      correctOptionIndex: 0,
      explanationHi: 'वायुमंडलीय कण कम तरंगदैर्ध्य वाले नीले प्रकाश का सर्वाधिक प्रकीर्णन करते हैं, जिससे आकाश नीला दिखता है।',
      explanationEn: 'Shorter blue wavelengths scatter strongly off atmospheric gas molecules (Rayleigh scattering).'
    },
    {
      subject: 'science',
      questionHi: 'न्यूटन के गति के किस नियम को "जड़त्व का नियम" (Law of Inertia) भी कहा जाता है?',
      questionEn: 'Which of Newton’s Laws of Motion is also known as the Law of Inertia?',
      optionsHi: ['प्रथम नियम (First Law)', 'द्वितीय नियम (F = ma)', 'तृतीय नियम (क्रिया-प्रतिक्रिया)', 'सार्वत्रिक गुरुत्वाकर्षण नियम'],
      optionsEn: ['Newton’s First Law of Motion', 'Newton’s Second Law (F = ma)', 'Newton’s Third Law', 'Universal Law of Gravitation'],
      correctOptionIndex: 0,
      explanationHi: 'प्रथम नियम के अनुसार कोई वस्तु तब तक अपनी विराम या एकसमान गति अवस्था में बनी रहती है जब तक उस पर कोई बाह्य असंतुलित बल न लगे।',
      explanationEn: 'The First Law states that bodies maintain rest or uniform straight-line motion unless acted upon by an unbalanced net force.'
    },
    {
      subject: 'science',
      questionHi: 'दूध का दही में जमना किस सूक्ष्मजीव (जीवाणु) द्वारा होता है?',
      questionEn: 'Which beneficial bacterium converts milk into curd through lactic acid fermentation?',
      optionsHi: ['लैक्टोबैसिलस (Lactobacillus)', 'राइजोबियम (नाइट्रोजन स्थिरीकरण)', 'साल्मोनेला टाइफी', 'विब्रियो कोलेरी'],
      optionsEn: ['Lactobacillus', 'Rhizobium', 'Salmonella typhi', 'Vibrio cholerae'],
      correctOptionIndex: 0,
      explanationHi: 'लैक्टोबैसिलस जीवाणु दूध की लैक्टोज शर्करा को लैक्टिक अम्ल में बदलकर दही जमाते हैं और विटामिन B12 भी बढ़ाते हैं।',
      explanationEn: 'Lactobacillus ferments lactose into lactic acid, coagulating milk proteins (casein) into curd.'
    },
    {
      subject: 'science',
      questionHi: 'आनुवंशिकता (Heredity) का जनक किसे माना जाता है जिन्होंने मटर के पौधे (Pisum sativum) पर प्रयोग किए?',
      questionEn: 'Who is celebrated as the Father of Genetics for his hybridization experiments on garden pea (Pisum sativum)?',
      optionsHi: ['ग्रेगर जॉन मेंडल', 'चार्ल्स डार्विन', 'लैमार्क', 'रॉबर्ट हुक'],
      optionsEn: ['Gregor Johann Mendel', 'Charles Darwin', 'Jean-Baptiste Lamarck', 'Robert Hooke'],
      correctOptionIndex: 0,
      explanationHi: 'ग्रेगर मेंडल ने मटर के 7 विपरीत लक्षणों का अध्ययन कर प्रभाविता, पृथक्करण और स्वतंत्र अपव्यूहन के नियम दिए।',
      explanationEn: 'Gregor Mendel analyzed seven contrasting pea traits to formulate the laws of inheritance.'
    },
    {
      subject: 'science',
      questionHi: 'विद्युत ऊर्जा की व्यावसायिक इकाई (1 यूनिट = 1 kWh) कितने जूल के बराबर होती है?',
      questionEn: 'How many Joules equal 1 commercial unit (1 kWh) of electrical energy?',
      optionsHi: ['3.6 × 10⁶ जूल', '3.6 × 10³ जूल', '1000 जूल', '60 × 10⁶ जूल'],
      optionsEn: ['3.6 × 10⁶ Joules', '3.6 × 10³ Joules', '1,000 Joules', '60 × 10⁶ Joules'],
      correctOptionIndex: 0,
      explanationHi: '1 किलोवाट-घंटा (kWh) = 1000 वाट × 3600 सेकंड = 3,600,000 जूल = 3.6 × 10⁶ जूल।',
      explanationEn: '1 kWh = 1,000 W × 3,600 s = 3.6 × 10⁶ Joules.'
    },
  ],

  social_science: [
    {
      subject: 'social_science',
      questionHi: 'भारतीय संविधान में "शिक्षा का अधिकार" किस संविधान संशोधन द्वारा मौलिक अधिकार बना?',
      questionEn: 'Which Constitutional Amendment made the Right to Education a Fundamental Right under Article 21A?',
      optionsHi: ['86वां संविधान संशोधन अधिनियम (2002)', '42वां संशोधन (1976)', '44वां संशोधन (1978)', '73वां संशोधन (1992)'],
      optionsEn: ['86th Amendment Act (2002)', '42nd Amendment Act', '44th Amendment Act', '73rd Amendment Act'],
      correctOptionIndex: 0,
      explanationHi: '86वें संशोधन (2002) ने अनुच्छेद 21A जोड़कर 6 से 14 वर्ष के बच्चों की शिक्षा को मौलिक अधिकार बनाया।',
      explanationEn: 'The 86th Amendment inserted Article 21A, guaranteeing free compulsory education for ages 6–14.'
    },
    {
      subject: 'social_science',
      questionHi: '73वां संविधान संशोधन अधिनियम 1992 किस व्यवस्था से संबंधित है?',
      questionEn: 'The 73rd Constitutional Amendment Act, 1992 deals with which governance institution?',
      optionsHi: ['पंचायती राज व्यवस्था (11वीं अनुसूची)', 'नगरपालिकाएं (74वां संशोधन)', 'मौलिक कर्तव्य', 'आपातकालीन उपबंध'],
      optionsEn: ['Panchayati Raj Rural Local Self-Government', 'Urban Municipalities', 'Fundamental Duties', 'Emergency Provisions'],
      correctOptionIndex: 0,
      explanationHi: '73वें संशोधन द्वारा संविधान में भाग IX व 11वीं अनुसूची जोड़कर ग्राम पंचायतों को संवैधानिक दर्जा मिला।',
      explanationEn: 'The 73rd Amendment institutionalized three-tier rural Panchayati Raj under Part IX and the 11th Schedule.'
    },
    {
      subject: 'social_science',
      questionHi: 'सिंधु घाटी सभ्यता का प्रसिद्ध "विशाल स्नानागार" (Great Bath) किस स्थल से प्राप्त हुआ है?',
      questionEn: 'At which Indus Valley site was the famous "Great Bath" excavated?',
      optionsHi: ['मोहनजोदड़ो', 'हड़प्पा', 'लोथल (बंदरगाह)', 'कालीबंगा'],
      optionsEn: ['Mohenjo-daro', 'Harappa', 'Lothal', 'Kalibangan'],
      correctOptionIndex: 0,
      explanationHi: 'विशाल स्नानागार व कांस्य नर्तकी मोहनजोदड़ो से, तथा प्राचीन गोदीवाड़ा (Dockyard) लोथल (गुजरात) से मिला है।',
      explanationEn: 'The Great Bath was discovered at Mohenjo-daro, while Lothal is famous for its ancient dockyard.'
    },
    {
      subject: 'social_science',
      questionHi: 'पृथ्वी पर दिन और रात किस गति के कारण होते हैं?',
      questionEn: 'Which movement of the Earth causes the cycle of day and night?',
      optionsHi: ['पृथ्वी का अपने अक्ष पर घूर्णन (Rotation)', 'सूर्य के चारों ओर परिक्रमण (Revolution)', 'ज्वार-भाटा', 'मानसून पवन'],
      optionsEn: ['Earth’s Rotation on its axis', 'Revolution around the Sun', 'Ocean tides', 'Monsoon winds'],
      correctOptionIndex: 0,
      explanationHi: 'अपने अक्ष पर घूर्णन (24 घंटे) से दिन-रात होते हैं, जबकि सूर्य के चारों ओर परिक्रमण व अक्षीय झुकाव से ऋतुएं बदलती हैं।',
      explanationEn: 'Daily axial rotation produces day and night; annual revolution combined with axial tilt creates seasons.'
    },
    {
      subject: 'social_science',
      questionHi: 'भारतीय संविधान की प्रारूप समिति (Drafting Committee) के अध्यक्ष कौन थे?',
      questionEn: 'Who served as the Chairman of the Drafting Committee of the Indian Constitution?',
      optionsHi: ['डॉ. भीमराव अंबेडकर', 'डॉ. राजेंद्र प्रसाद', 'पंडित जवाहरलाल नेहरू', 'सरदार वल्लभभाई पटेल'],
      optionsEn: ['Dr. B. R. Ambedkar', 'Dr. Rajendra Prasad', 'Jawaharlal Nehru', 'Sardar Vallabhbhai Patel'],
      correctOptionIndex: 0,
      explanationHi: 'डॉ. बी. आर. अंबेडकर प्रारूप समिति के अध्यक्ष थे और डॉ. राजेंद्र प्रसाद संविधान सभा के स्थायी अध्यक्ष थे।',
      explanationEn: 'Dr. B. R. Ambedkar chaired the Drafting Committee, while Dr. Rajendra Prasad was Constituent Assembly President.'
    },
    {
      subject: 'social_science',
      questionHi: 'गौतम बुद्ध ने अपना प्रथम उपदेश (धर्मचक्रप्रवर्तन) किस स्थान पर दिया था?',
      questionEn: 'Where did Gautama Buddha deliver his first sermon (Dharmachakrapravartana)?',
      optionsHi: ['सारनाथ (वाराणसी के निकट)', 'बोधगया', 'लुंबिनी', 'कुशीनगर'],
      optionsEn: ['Sarnath', 'Bodh Gaya', 'Lumbini', 'Kushinagar'],
      correctOptionIndex: 0,
      explanationHi: 'बुद्ध का जन्म लुंबिनी में, ज्ञान प्राप्ति बोधगया में, प्रथम उपदेश सारनाथ में और महापरिनिर्वाण कुशीनगर में हुआ।',
      explanationEn: 'Buddha attained enlightenment at Bodh Gaya and preached his first sermon at Sarnath.'
    },
    {
      subject: 'social_science',
      questionHi: 'भारत में कर्क रेखा (Tropic of Cancer, 23.5° N) कुल कितने राज्यों से होकर गुजरती है?',
      questionEn: 'How many Indian states does the Tropic of Cancer (23.5° N) pass through?',
      optionsHi: ['8 राज्यों से', '5 राज्यों से', '10 राज्यों से', '7 राज्यों से'],
      optionsEn: ['8 States', '5 States', '10 States', '7 States'],
      correctOptionIndex: 0,
      explanationHi: 'कर्क रेखा भारत के 8 राज्यों से गुजरती है: गुजरात, राजस्थान, मध्य प्रदेश, छत्तीसगढ़, झारखंड, पश्चिम बंगाल, त्रिपुरा और मिजोरम।',
      explanationEn: 'It crosses 8 states: Gujarat, Rajasthan, MP, Chhattisgarh, Jharkhand, West Bengal, Tripura, and Mizoram.'
    },
    {
      subject: 'social_science',
      questionHi: '1857 के प्रथम स्वतंत्रता संग्राम के दौरान कानपुर से विद्रोह का नेतृत्व किसने किया था?',
      questionEn: 'Who led the 1857 Revolt in Kanpur?',
      optionsHi: ['नाना साहेब और तात्या टोपे', 'रानी लक्ष्मीबाई (झांसी)', 'बेगम हजरत महल (लखनऊ)', 'कुंवर सिंह (बिहार)'],
      optionsEn: ['Nana Saheb and Tatya Tope', 'Rani Lakshmibai', 'Begum Hazrat Mahal', 'Kunwar Singh'],
      correctOptionIndex: 0,
      explanationHi: 'कानपुर से नाना साहेब, झांसी से रानी लक्ष्मीबाई, लखनऊ से बेगम हजरत महल तथा आरा से कुंवर सिंह ने नेतृत्व किया।',
      explanationEn: 'Nana Saheb and Tatya Tope led Kanpur, Rani Lakshmibai led Jhansi, and Begum Hazrat Mahal led Awadh.'
    },
    {
      subject: 'social_science',
      questionHi: 'इतिहास शिक्षण में "प्राथमिक स्रोत" (Primary Source) का सर्वोत्तम उदाहरण क्या है?',
      questionEn: 'Which of the following is the best example of a Primary Historical Source in Social Studies?',
      optionsHi: ['अशोक के शिलालेख या उस काल की मूल डायरी', 'वर्तमान इतिहास की पाठ्यपुस्तक', 'आधुनिक विश्वकोश', 'समाचार पत्र की समीक्षा'],
      optionsEn: ['Ashokan inscriptions or a contemporaneous diary', 'A modern school textbook', 'An online encyclopedia', 'A recent book review'],
      correctOptionIndex: 0,
      explanationHi: 'अभिलेख, सिक्के, मूल पत्र व स्मारक प्राथमिक स्रोत हैं जो घटना के समय निर्मित हुए; पाठ्यपुस्तकें द्वितीयक स्रोत हैं।',
      explanationEn: 'Primary sources are direct artifacts created during the historical period (e.g., Ashokan edicts), unlike textbooks.'
    },
    {
      subject: 'social_science',
      questionHi: 'भारतीय संविधान में "मौलिक कर्तव्य" (Fundamental Duties) किस देश के संविधान से प्रेरित हैं?',
      questionEn: 'From which country’s constitution were Fundamental Duties (Article 51A) inspired in India?',
      optionsHi: ['सोवियत संघ (रूस / USSR)', 'संयुक्त राज्य अमेरिका', 'आयरलैंड', 'कनाडा'],
      optionsEn: ['Former USSR (Russia)', 'United States', 'Ireland', 'Canada'],
      correctOptionIndex: 0,
      explanationHi: '42वें संशोधन (1976) द्वारा स्वर्ण सिंह समिति की अनुशंसा पर पूर्व सोवियत संघ (USSR) से प्रेरित होकर अनुच्छेद 51A जोड़ा गया।',
      explanationEn: 'Added by the 42nd Amendment (1976) via Swaran Singh Committee, Article 51A draws from the USSR constitution.'
    },
    {
      subject: 'social_science',
      questionHi: 'वायुदाब (Atmospheric Pressure) मापने वाले यंत्र का नाम क्या है?',
      questionEn: 'Which scientific instrument measures atmospheric air pressure?',
      optionsHi: ['बैरोमीटर (Barometer)', 'हाइग्रोमीटर (आर्द्रता)', 'एनीमोमीटर (पवन गति)', 'सिस्मोग्राफ (भूकंप)'],
      optionsEn: ['Barometer', 'Hygrometer', 'Anemometer', 'Seismograph'],
      correctOptionIndex: 0,
      explanationHi: 'बैरोमीटर वायुदाब, हाइग्रोमीटर आर्द्रता, एनीमोमीटर पवन गति तथा सिस्मोग्राफ भूकंप तरंगें मापता है।',
      explanationEn: 'Barometers measure pressure, hygrometers humidity, anemometers wind speed, and seismographs earthquakes.'
    },
    {
      subject: 'social_science',
      questionHi: 'मौर्य साम्राज्य के किस शासक ने कलिंग युद्ध के बाद धम्म (शांति व अहिंसा) की नीति अपनाई?',
      questionEn: 'Which Mauryan ruler embraced the policy of Dhamma after the Kalinga War (261 BCE)?',
      optionsHi: ['सम्राट अशोक', 'चंद्रगुप्त मौर्य', 'बिंदुसार', 'बृहद्रथ'],
      optionsEn: ['Emperor Ashoka', 'Chandragupta Maurya', 'Bindusara', 'Brihadratha'],
      correctOptionIndex: 0,
      explanationHi: '261 ईसा पूर्व कलिंग युद्ध के भीषण रक्तपात से द्रवित होकर सम्राट अशोक ने भेरीघोष त्यागकर धम्मघोष अपनाया।',
      explanationEn: 'Moved by the devastation of Kalinga, Ashoka renounced military conquest in favor of Dhamma.'
    },
    {
      subject: 'social_science',
      questionHi: 'भारत की मानक समय रेखा (IST, 82°30′ पूर्व देशांतर) किस शहर के निकट से गुजरती है?',
      questionEn: 'India’s Standard Meridian (82°30′ E) passes closest to which location?',
      optionsHi: ['मिर्जापुर (प्रयागराज, उत्तर प्रदेश)', 'जयपुर (राजस्थान)', 'पुणे (महाराष्ट्र)', 'अमृतसर (पंजाब)'],
      optionsEn: ['Mirzapur near Prayagraj (Uttar Pradesh)', 'Jaipur', 'Pune', 'Amritsar'],
      correctOptionIndex: 0,
      explanationHi: '82°30′ पूर्व देशांतर मिर्जापुर (उत्तर प्रदेश) से गुजरती है तथा ग्रीनविच समय (GMT) से 5 घंटे 30 मिनट आगे है।',
      explanationEn: 'India’s 82°30′ E meridian passes through Mirzapur (UP) and sits 5 hours 30 minutes ahead of GMT.'
    },
    {
      subject: 'social_science',
      questionHi: 'लोकसभा का सदस्य निर्वाचित होने के लिए न्यूनतम आयु सीमा कितनी निर्धारित है?',
      questionEn: 'What is the minimum qualifying age to contest an election to the Lok Sabha?',
      optionsHi: ['25 वर्ष', '30 वर्ष (राज्यसभा)', '35 वर्ष (राष्ट्रपति)', '21 वर्ष (पंचायत)'],
      optionsEn: ['25 years', '30 years', '35 years', '21 years'],
      correctOptionIndex: 0,
      explanationHi: 'लोकसभा व विधानसभा के लिए 25 वर्ष, राज्यसभा के लिए 30 वर्ष, राष्ट्रपति/राज्यपाल हेतु 35 वर्ष तथा पंचायत चुनाव हेतु 21 वर्ष आयु अनिवार्य है।',
      explanationEn: 'Minimum ages: Panchayat 21, Lok Sabha 25, Rajya Sabha 30, and President/Governor 35.'
    },
    {
      subject: 'social_science',
      questionHi: 'पृथ्वी के भूपर्पटी (Crust) में सर्वाधिक पाई जाने वाली धातु और सबसे बड़ी परत कौन सी है?',
      questionEn: 'Which is the thickest internal layer of Earth by volume between the crust and the core?',
      optionsHi: ['मेंटल (Mantle / आवरण)', 'क्रस्ट (भूपर्पटी)', 'आंतरिक क्रोड', 'स्थलमंडल'],
      optionsEn: ['The Mantle', 'The Crust', 'Inner Core', 'Lithosphere'],
      correctOptionIndex: 0,
      explanationHi: 'पृथ्वी के आयतन का लगभग 84% भाग मेंटल (Mantle) है जो भूपर्पटी के नीचे लगभग 2900 किमी की गहराई तक फैला है।',
      explanationEn: 'The Mantle accounts for ~84% of Earth’s volume, extending roughly 2,900 km beneath the thin crust.'
    },
    {
      subject: 'social_science',
      questionHi: 'भारतीय राष्ट्रीय कांग्रेस की स्थापना 1885 ई. में मुंबई में किसकी पहल पर और किसकी अध्यक्षता में हुई थी?',
      questionEn: 'Under whose presidentship was the first session of the Indian National Congress held in Bombay in December 1885?',
      optionsHi: ['व्योमेश चंद्र बनर्जी (संस्थापक ए.ओ. ह्यूम)', 'दादाभाई नौरोजी', 'महात्मा गांधी', 'सुभाष चंद्र बोस'],
      optionsEn: ['Womesh Chandra Bonnerjee (initiated by A.O. Hume)', 'Dadabhai Naoroji', 'Mahatma Gandhi', 'Subhas Chandra Bose'],
      correctOptionIndex: 0,
      explanationHi: '28 दिसंबर 1885 को गोकुलदास तेजपाल संस्कृत कॉलेज, मुंबई में 72 प्रतिनिधियों के साथ W.C. बनर्जी की अध्यक्षता में प्रथम अधिवेशन हुआ।',
      explanationEn: 'W.C. Bonnerjee presided over the inaugural 1885 Bombay session attended by 72 delegates.'
    },
    {
      subject: 'social_science',
      questionHi: 'भारतीय संविधान का कौन सा अनुच्छेद "अस्पृश्यता का अंत" (Abolition of Untouchability) घोषित करता है?',
      questionEn: 'Which Article of the Indian Constitution abolishes Untouchability and forbids its practice in any form?',
      optionsHi: ['अनुच्छेद 17', 'अनुच्छेद 14 (विधि के समक्ष समता)', 'अनुच्छेद 21 (प्राण व दैहिक स्वतंत्रता)', 'अनुच्छेद 32'],
      optionsEn: ['Article 17', 'Article 14', 'Article 21', 'Article 32'],
      correctOptionIndex: 0,
      explanationHi: 'समानता के अधिकार (अनुच्छेद 14–18) के अंतर्गत अनुच्छेद 17 अस्पृश्यता को दंडनीय अपराध घोषित करता है।',
      explanationEn: 'Article 17 under Right to Equality completely abolishes untouchability as a punishable offense.'
    },
    {
      subject: 'social_science',
      questionHi: 'भारत में "योजना आयोग" के स्थान पर नीति आयोग (NITI Aayog) का गठन कब किया गया और इसके पदेन अध्यक्ष कौन होते हैं?',
      questionEn: 'When was NITI Aayog constituted to replace the Planning Commission, and who serves as its ex-officio Chairperson?',
      optionsHi: ['1 जनवरी 2015 — भारत के प्रधानमंत्री', '15 अगस्त 2014 — राष्ट्रपति', '26 जनवरी 2016 — वित्त मंत्री', '2 अक्टूबर 2015 — लोकसभा अध्यक्ष'],
      optionsEn: ['1 January 2015 — Prime Minister of India', '15 August 2014 — President', '26 January 2016 — Finance Minister', '2 October 2015 — Lok Sabha Speaker'],
      correctOptionIndex: 0,
      explanationHi: 'सहकारी संघवाद (Cooperative Federalism) को बढ़ावा देने हेतु 1 जनवरी 2015 को नीति आयोग बना जिसके पदेन अध्यक्ष प्रधानमंत्री होते हैं।',
      explanationEn: 'Formed on 1 Jan 2015 as India’s policy think-tank, NITI Aayog is chaired ex-officio by the Prime Minister.'
    },
    {
      subject: 'social_science',
      questionHi: '1857 की क्रांति के पश्चात भारत में किस स्थान पर सम्राट/महारानी का शासन प्रारंभ करने वाला विक्टोरिया घोषणा पत्र (1858) पढ़ा गया?',
      questionEn: 'At which North Indian city did Lord Canning read out Queen Victoria’s Proclamation of 1858 transferring rule to the British Crown?',
      optionsHi: ['इलाहाबाद (प्रयागराज) के मिंटो पार्क में', 'कोलकाता के फोर्ट विलियम में', 'दिल्ली के लाल किले में', 'कानपुर में'],
      optionsEn: ['Allahabad (Prayagraj) at Minto Park', 'Fort William, Kolkata', 'Red Fort, Delhi', 'Kanpur'],
      correctOptionIndex: 0,
      explanationHi: '1 नवंबर 1858 को लॉर्ड कैनिंग ने इलाहाबाद (प्रयागराज) दरबार में महारानी विक्टोरिया का घोषणा पत्र पढ़ा और ईस्ट इंडिया कंपनी का शासन समाप्त हुआ।',
      explanationEn: 'Lord Canning proclaimed the 1858 transfer of governance from the East India Company to the Crown at Allahabad.'
    },
    {
      subject: 'social_science',
      questionHi: 'भारत के किस एकमात्र राज्य से होकर ब्रह्मपुत्र नदी नहीं गुजरती बल्कि अरुणाचल प्रदेश व असम से बहकर बांग्लादेश जाती है?',
      questionEn: 'Under what name is the Brahmaputra River known when it originates and flows eastward through Tibet before entering India?',
      optionsHi: ['यारलुंग त्सांगपो (Tsangpo)', 'दिहांग (अरुणाचल)', 'जमुना (बांग्लादेश)', 'पद्मा (गंगा-बांग्लादेश)'],
      optionsEn: ['Yarlung Tsangpo', 'Dihang (in Arunachal)', 'Jamuna (in Bangladesh)', 'Padma (Ganga in Bangladesh)'],
      correctOptionIndex: 0,
      explanationHi: 'ब्रह्मपुत्र तिब्बत में सांगपो, अरुणाचल में दिहांग/सियांग, असम में ब्रह्मपुत्र तथा बांग्लादेश में जमुना कहलाती है।',
      explanationEn: 'Called Yarlung Tsangpo in Tibet, it enters Arunachal Pradesh as Siang/Dihang and enters Bangladesh as Jamuna.'
    },
    {
      subject: 'social_science',
      questionHi: 'मुगल काल में प्रसिद्ध "दीन-ए-इलाही" (1582) की स्थापना किस शासक ने की थी?',
      questionEn: 'Which Mughal emperor founded the syncretic ethical doctrine "Din-i-Ilahi" in 1582 CE?',
      optionsHi: ['अकबर', 'बाबर', 'शाहजहाँ', 'औरंगजेब'],
      optionsEn: ['Akbar', 'Babur', 'Shah Jahan', 'Aurangzeb'],
      correctOptionIndex: 0,
      explanationHi: 'सुलह-ए-कुल (सार्वभौमिक शांति) की भावना से अकबर ने 1582 में दीन-ए-इलाही (तौहीद-ए-इलाही) चलाया, जिसके एकमात्र हिंदू अनुयायी बीरबल थे।',
      explanationEn: 'Akbar promulgated Din-i-Ilahi in 1582 grounded in Sulh-i-Kul (universal tolerance).'
    },
    {
      subject: 'social_science',
      questionHi: 'पृथ्वी पर 0° अक्षांश रेखा तथा 0° देशांतर रेखा क्रमशः क्या कहलाती हैं?',
      questionEn: 'What are the 0° Latitude and 0° Longitude lines called respectively?',
      optionsHi: ['विषुवत/भूमध्य रेखा (Equator) और प्रधान याम्योत्तर (Prime Meridian)', 'कर्क रेखा और मकर रेखा', 'अंतरराष्ट्रीय तिथि रेखा और ध्रुव वृत्त', 'अक्षांश वृत्त और मकर रेखा'],
      optionsEn: ['Equator and Prime Meridian (Greenwich)', 'Tropic of Cancer and Capricorn', 'International Date Line and Arctic Circle', 'Antarctic Circle and Solstice'],
      correctOptionIndex: 0,
      explanationHi: '0° अक्षांश भूमध्य रेखा है जो पृथ्वी को उत्तरी व दक्षिणी गोलार्ध में बांटती है; 0° देशांतर ग्रीनविच से गुजरने वाली प्रधान मध्याह्न रेखा है।',
      explanationEn: '0° latitude is the Equator; 0° longitude passing through Greenwich (London) is the Prime Meridian.'
    },
    {
      subject: 'social_science',
      questionHi: 'भारत की संविधान सभा के संवैधानिक सलाहकार (Constitutional Advisor) कौन थे?',
      questionEn: 'Who served as the Constitutional Advisor to the Constituent Assembly of India?',
      optionsHi: ['सर बी.एन. राव (Sir B.N. Rau)', 'डॉ. सच्चिदानंद सिन्हा (अस्थायी अध्यक्ष)', 'के.एम. मुंशी', 'महात्मा गांधी'],
      optionsEn: ['Sir B. N. Rau', 'Dr. Sachchidananda Sinha', 'K. M. Munshi', 'Mahatma Gandhi'],
      correctOptionIndex: 0,
      explanationHi: 'प्रसिद्ध न्यायविद् बी.एन. राव ने संविधान का प्रारंभिक मसौदा तैयार किया, जिस पर प्रारूप समिति (अध्यक्ष डॉ. अंबेडकर) ने विचार किया।',
      explanationEn: 'Benegal Narsing Rau (B.N. Rau) prepared the initial constitutional draft for the Drafting Committee.'
    },
    {
      subject: 'social_science',
      questionHi: 'काकोरी ट्रेन एक्शन (9 अगस्त 1925) किस क्रांतिकारी संगठन द्वारा आयोजित किया गया था?',
      questionEn: 'Which revolutionary organization carried out the Kakori Train Action near Lucknow on 9 August 1925?',
      optionsHi: ['हिंदुस्तान रिपब्लिकन एसोसिएशन (HRA)', 'गदर पार्टी', 'अनुशीलन समिति', 'आजाद हिंद फौज'],
      optionsEn: ['Hindustan Republican Association (HRA)', 'Ghadar Party', 'Anushilan Samiti', 'Azad Hind Fauj'],
      correctOptionIndex: 0,
      explanationHi: 'राम प्रसाद बिस्मिल, अशफाकउल्ला खां, राजेंद्र लाहिड़ी और चंद्रशेखर आजाद जैसे HRA क्रांतिकारियों ने 1925 में काकोरी कार्रवाई की थी।',
      explanationEn: 'Ram Prasad Bismil, Ashfaqulla Khan, and HRA revolutionaries executed the Kakori action in August 1925.'
    },
    {
      subject: 'social_science',
      questionHi: 'भारतीय रिज़र्व बैंक (RBI) की स्थापना किस अधिनियम के तहत और किस वर्ष हुई थी?',
      questionEn: 'Under which Act and in which year was the Reserve Bank of India (RBI) established?',
      optionsHi: ['RBI अधिनियम 1934 के तहत 1 अप्रैल 1935 को (राष्ट्रीयकरण 1949)', 'बैंकिंग अधिनियम 1949', 'भारत सरकार अधिनियम 1919', 'सेबी अधिनियम 1992'],
      optionsEn: ['RBI Act 1934, established on 1 April 1935 (nationalized 1949)', 'Banking Act 1949', 'GoI Act 1919', 'SEBI Act 1992'],
      correctOptionIndex: 0,
      explanationHi: 'हिल्टन यंग आयोग की सिफारिश पर RBI Act 1934 के तहत 1 अप्रैल 1935 को RBI की स्थापना हुई और 1 जनवरी 1949 को राष्ट्रीयकरण हुआ।',
      explanationEn: 'Following the Hilton Young Commission, RBI commenced operations on 1 April 1935 under the RBI Act, 1934.'
    },
    {
      subject: 'social_science',
      questionHi: 'भूकंप की तीव्रता (Magnitude) और भूकंपीय तरंगों का अध्ययन विज्ञान की किस शाखा व किस पैमाने से किया जाता है?',
      questionEn: 'Which scale traditionally measures the seismic energy magnitude of an earthquake?',
      optionsHi: ['रिक्टर पैमाना (Richter Scale) एवं सिस्मोग्राफ', 'मर्कैली पैमाना (केवल विनाश तीव्रता)', 'ब्यूफोर्ट स्केल (पवन)', 'केल्विन स्केल (ताप)'],
      optionsEn: ['Richter Scale (recorded via Seismograph)', 'Beaufort Scale (wind)', 'Kelvin Scale (temperature)', 'Decibel Scale (sound)'],
      correctOptionIndex: 0,
      explanationHi: 'सिस्मोग्राफ भूकंपीय तरंगें अंकित करता है और रिक्टर पैमाना (लघुगणकीय पैमाना) भूकंप के परिमाण को मापता है।',
      explanationEn: 'A seismograph records ground waves while the logarithmic Richter scale quantifies released earthquake energy.'
    },
  ],

  sanskrit: [
    {
      subject: 'sanskrit',
      questionHi: 'महर्षि पाणिनि के अनुसार माहेश्वर सूत्रों की कुल संख्या कितनी है?',
      questionEn: 'How many Maheshwara Sutras are enumerated in Panini’s Sanskrit grammar?',
      optionsHi: ['14 (चतुर्दश सूत्राणि)', '12', '16', '18'],
      optionsEn: ['14', '12', '16', '18'],
      correctOptionIndex: 0,
      explanationHi: 'अइउण्, ऋऌक् आदि 14 माहेश्वर सूत्र भगवान शिव के डमरू से निकले माने जाते हैं, जिनसे 42 प्रत्याहार बनते हैं।',
      explanationEn: 'Panini’s Ashtadhyayi organizes Sanskrit phonetics through 14 Maheshwara Sutras.'
    },
    {
      subject: 'sanskrit',
      questionHi: '‘अच्’ प्रत्याहार के अंतर्गत कौन से वर्ण आते हैं?',
      questionEn: 'Which Sanskrit phonemes are included in the "अच्" (Ach) Pratyahara?',
      optionsHi: ['सभी स्वर (Vowels)', 'सभी व्यंजन (हल्)', 'अंतःस्थ वर्ण (यण्)', 'ऊष्म वर्ण (शल्)'],
      optionsEn: ['All Vowels (स्वर)', 'All Consonants (हल्)', 'Semivowels (यण्)', 'Sibilants (शल्)'],
      correctOptionIndex: 0,
      explanationHi: 'संस्कृत में सभी स्वरों को ‘अच्’ तथा सभी व्यंजनों को ‘हल्’ प्रत्याहार से जाना जाता है।',
      explanationEn: 'In Paninian grammar, "अच्" denotes all vowels and "हल्" denotes all consonants.'
    },
    {
      subject: 'sanskrit',
      questionHi: '‘पठित्वा’ पद में कौन सा प्रत्यय प्रयुक्त है?',
      questionEn: 'Which Pratyaya (suffix) is attached in the Sanskrit form "पठित्वा"?',
      optionsHi: ['क्त्वा प्रत्यय', 'ल्यप् प्रत्यय', 'तुमुन् प्रत्यय', 'शतृ प्रत्यय'],
      optionsEn: ['Ktvā (क्त्वा) Pratyaya', 'Lyap Pratyaya', 'Tumun Pratyaya', 'Shatri Pratyaya'],
      correctOptionIndex: 0,
      explanationHi: 'पठ् + क्त्वा = पठित्वा (पढ़कर)। जब धातु से पूर्व उपसर्ग हो तब क्त्वा के स्थान पर ‘ल्यप्’ (जैसे संपठ्य) होता है।',
      explanationEn: 'पठ् + क्त्वा yields पठित्वा ("having read"); prefixed roots instead use ल्यप्.'
    },
    {
      subject: 'sanskrit',
      questionHi: '‘वृक्षात् पत्राणि पतन्ति’ वाक्य में ‘वृक्षात्’ में कौन सा कारक और विभक्ति है?',
      questionEn: 'Identify the Karak and Vibhakti of "वृक्षात्" in "वृक्षात् पत्राणि पतन्ति":',
      optionsHi: ['अपादान कारक — पंचमी विभक्ति', 'करण कारक — तृतीया विभक्ति', 'संप्रदान कारक — चतुर्थी विभक्ति', 'अधिकरण कारक — सप्तमी विभक्ति'],
      optionsEn: ['Apadan Karak — Fifth Case (पंचमी)', 'Karana — Third Case', 'Sampradan — Fourth Case', 'Adhikaran — Seventh Case'],
      correctOptionIndex: 0,
      explanationHi: '‘ध्रुवमपायेऽपादानम्’ सूत्र से किसी वस्तु से अलग होने (पत्ते गिरने) के अर्थ में अपादान कारक और पंचमी विभक्ति होती है।',
      explanationEn: 'Separation from a fixed reference ("leaves falling from the tree") takes Apadan Karak in Panchami Vibhakti.'
    },
    {
      subject: 'sanskrit',
      questionHi: '‘पीताम्बरः’ (पीतं अम्बरं यस्य सः) में कौन सा समास है?',
      questionEn: 'In "पीताम्बरः" dissolved as "पीतं अम्बरं यस्य सः" (Lord Vishnu), which Samas applies?',
      optionsHi: ['बहुव्रीहि समास', 'द्विगु समास', 'द्वंद्व समास', 'अव्ययीभाव समास'],
      optionsEn: ['Bahuvrihi Samas', 'Dvigu Samas', 'Dvandva Samas', 'Avyayibhav Samas'],
      correctOptionIndex: 0,
      explanationHi: 'जब अन्य पद (विष्णु/कृष्ण) का अर्थ प्रधान हो तो बहुव्रीहि समास होता है; ‘पीतं च तत् अम्बरम्’ विग्रह होने पर कर्मधारय होगा।',
      explanationEn: 'Referring to a third entity ("He whose garment is yellow") makes it Bahuvrihi Samas.'
    },
    {
      subject: 'sanskrit',
      questionHi: 'संस्कृत में ‘लट् लकार’ किस काल को प्रदर्शित करता है?',
      questionEn: 'Which tense is indicated by "Lat Lakara" (लट् लकार) in Sanskrit verbs?',
      optionsHi: ['वर्तमान काल (Present Tense)', 'भूतकाल (लङ्)', 'भविष्यत् काल (लृट्)', 'आज्ञार्थक (लोट्)'],
      optionsEn: ['Present Tense', 'Past Tense', 'Future Tense', 'Imperative Mood'],
      correctOptionIndex: 0,
      explanationHi: 'लट् (वर्तमान), लृट् (भविष्यत्), लङ् (भूत), लोट् (आज्ञा), तथा विधिलिङ् (चाहिए के अर्थ में) प्रमुख 5 लकार हैं।',
      explanationEn: 'Lat Lakara expresses the present tense (e.g., पठति, लिखति).'
    },
    {
      subject: 'sanskrit',
      questionHi: '‘इच्युयशानां तालु’ सूत्र के अनुसार ‘च, छ, ज, झ’ और ‘श’ का उच्चारण स्थान क्या है?',
      questionEn: 'According to "इचुयशानां तालु", what is the place of articulation for च-वर्ग, य, and श?',
      optionsHi: ['तालु (Palate)', 'कंठ', 'मूर्धा', 'ओष्ठ'],
      optionsEn: ['Talavyam / Palate (तालु)', 'Velum', 'Retroflex', 'Lips'],
      correctOptionIndex: 0,
      explanationHi: 'इ, ई, च-वर्ग, य तथा तालव्य ‘श’ का उच्चारण स्थान तालु होता है।',
      explanationEn: 'The palatal set (इ, च-वर्ग, य, श) is articulated at the hard palate (तालु).'
    },
    {
      subject: 'sanskrit',
      questionHi: 'संस्कृत भाषा में ‘वचन’ और ‘लिंग’ कितने प्रकार के होते हैं?',
      questionEn: 'How many Vachana (numbers) and Linga (genders) exist in Sanskrit grammar?',
      optionsHi: ['तीन वचन व तीन लिंग', 'दो वचन व दो लिंग', 'तीन वचन व दो लिंग', 'चार वचन व तीन लिंग'],
      optionsEn: ['3 Numbers and 3 Genders', '2 Numbers and 2 Genders', '3 Numbers and 2 Genders', '4 Numbers and 3 Genders'],
      correctOptionIndex: 0,
      explanationHi: 'संस्कृत में एकवचन, द्विवचन, बहुवचन (3 वचन) तथा पुल्लिंग, स्त्रीलिंग, नपुंसकलिंग (3 लिंग) होते हैं।',
      explanationEn: 'Sanskrit distinguishes three numbers (singular, dual, plural) and three genders (masculine, feminine, neuter).'
    },
    {
      subject: 'sanskrit',
      questionHi: '‘उपसर्ग’ संस्कृत व्याकरण में कितने माने गए हैं?',
      questionEn: 'How many classical Upasarga (verbal prefixes) are enumerated in Sanskrit grammar?',
      optionsHi: ['22 (द्वाविंशतिः)', '18', '14', '20'],
      optionsEn: ['22', '18', '14', '20'],
      correctOptionIndex: 0,
      explanationHi: 'प्र, परा, अप, सम्, अनु, अव आदि कुल 22 उपसर्ग (‘प्रादयः’) संस्कृत में निर्धारित हैं।',
      explanationEn: 'Sanskrit grammar codifies 22 standard prefixes (प्र, परा, अप, सम्, etc.).'
    },
    {
      subject: 'sanskrit',
      questionHi: 'संस्कृत में ‘गन्तव्यम्’ (गम् + तव्यत्) का सही अर्थ क्या है?',
      questionEn: 'What does the Sanskrit participle "गन्तव्यम्" (गम् + तव्यत्) express?',
      optionsHi: ['जाना चाहिए (Should go / Destination)', 'गया हुआ', 'जा रहा है', 'जाकर'],
      optionsEn: ['Ought to go / Must be gone', 'Went', 'Is going', 'Having gone'],
      correctOptionIndex: 0,
      explanationHi: 'तव्यत् और अनीयर् प्रत्यय ‘चाहिए’ या ‘योग्य’ के अर्थ में विधिलिङ् के समान प्रयुक्त होते हैं।',
      explanationEn: 'The Tavyat suffix conveys obligation or suitability ("ought to be done/gone").'
    },
    {
      subject: 'sanskrit',
      questionHi: 'कादम्बरी और हर्षचरित के रचयिता प्रसिद्ध संस्कृत कवि कौन थे?',
      questionEn: 'Who authored the celebrated Sanskrit prose classics "Kadambari" and "Harshacharita"?',
      optionsHi: ['बाणभट्ट', 'महाकवि कालिदास', 'भवभूति', 'माघ'],
      optionsEn: ['Banabhatta', 'Kalidasa', 'Bhavabhuti', 'Magha'],
      correctOptionIndex: 0,
      explanationHi: 'बाणभट्ट (सम्राट हर्षवर्धन के राजकवि) ने कादम्बरी व हर्षचरित की रचना की। कालिदास ने अभिज्ञानशाकुन्तलम् लिखा।',
      explanationEn: 'Court poet Banabhatta composed both Kadambari and Harshacharita.'
    },
    {
      subject: 'sanskrit',
      questionHi: '‘रामेण बाणेन हतो बाली’ इस वाक्य में ‘बाणेन’ में तृतीया विभक्ति किस नियम से हुई है?',
      questionEn: 'Why is the third case (तृतीया विभक्ति) used on "बाणेन" in "रामेण बाणेन हतो बाली"?',
      optionsHi: ['साधकतमं करणम् (करण कारक)', 'कर्मणि द्वितीया', 'हेतौ तृतीया', 'संबोधने प्रथमा'],
      optionsEn: ['Instrument of action — Karana Karak (साधकतमं करणम्)', 'Accusative object', 'Cause', 'Vocative'],
      correctOptionIndex: 0,
      explanationHi: 'क्रिया की सिद्धि में जो सबसे प्रमुख सहायक/साधन (यहाँ बाण) होता है, वह करण कारक होकर तृतीया विभक्ति में आता है।',
      explanationEn: 'The principal instrument accomplishing the action ("with the arrow") takes Karana Karak in Tritiya Vibhakti.'
    },
    {
      subject: 'sanskrit',
      questionHi: '‘पठितुम्’ पद में कौन सा प्रत्यय प्रयुक्त है और इसका अर्थ क्या है?',
      questionEn: 'Which Pratyaya (suffix) forms the Sanskrit infinitive "पठितुम्"?',
      optionsHi: ['तुमुन् प्रत्यय ("पढ़ने के लिए")', 'क्त्वा प्रत्यय ("पढ़कर")', 'शतृ प्रत्यय ("पढ़ता हुआ")', 'अनीयर् प्रत्यय ("पढ़ने योग्य")'],
      optionsEn: ['Tumun Pratyaya (पठ् + तुमुन् = "to read")', 'Ktva Pratyaya', 'Shatri Pratyaya', 'Aniyar Pratyaya'],
      correctOptionIndex: 0,
      explanationHi: '‘के लिए’ (निमित्तार्थ) अर्थ प्रकट करने के लिए धातु के साथ ‘तुमुन्’ प्रत्यय जुड़ता है — जैसे गन्तुम् (जाने के लिए), पठितुम् (पढ़ने के लिए)।',
      explanationEn: 'Tumun Pratyaya attaches to verb roots to express purpose/infinitive meaning ("in order to").'
    },
    {
      subject: 'sanskrit',
      questionHi: '‘पितृ’ शब्द का द्वितीया विभक्ति बहुवचन रूप क्या होता है?',
      questionEn: 'What is the Accusative Plural (द्वितीया बहुवचन) form of the Sanskrit noun "पितृ"?',
      optionsHi: ['पितॄन्', 'पितरः', 'पितृभिः', 'पितॄणाम्'],
      optionsEn: ['पितॄन् (Pitrīn)', 'पितरः', 'पितृभिः', 'पितॄणाम्'],
      correctOptionIndex: 0,
      explanationHi: 'ऋकारान्त पुल्लिंग शब्द ‘पितृ’ के द्वितीया बहुवचन में दीर्घ ऋ के साथ "पितॄन्" रूप बनता है (जबकि षष्ठी बहुवचन पितॄणाम् है)।',
      explanationEn: 'For masculine -ऋ stems like पितृ, Dvitiya Bahuvachana is पितॄन्.'
    },
    {
      subject: 'sanskrit',
      questionHi: 'संस्कृत में ‘भूतकाल’ (Past Tense) के लिए सामान्यतः किस लकार का प्रयोग होता है?',
      questionEn: 'Which Lakara represents the Past Tense (अनद्यतन भूतकाल) in Sanskrit?',
      optionsHi: ['लङ् लकार (उदा. अपठत्)', 'लृट् लकार (भविष्यत् - पठिष्यति)', 'लोट् लकार (आज्ञा - पठतु)', 'लट् लकार (वर्तमान - पठति)'],
      optionsEn: ['Lang Lakara (लङ् लकार — e.g., अपठत्)', 'Lrit Lakara', 'Lot Lakara', 'Lat Lakara'],
      correctOptionIndex: 0,
      explanationHi: 'लङ् लकार के रूप धातु से पूर्व "अ" उपगम लगाकर बनते हैं — जैसे अपठत्, अपठताम्, अपठन्।',
      explanationEn: 'Lang Lakara prefixes अ- (augment) to the root to express simple past tense (अपठत्).'
    },
    {
      subject: 'sanskrit',
      questionHi: '‘नमः स्वस्ति स्वाहा स्वधाऽलं वषड्योगाच्च’ सूत्र के अनुसार "नमः" के योग में कौन सी विभक्ति होती है?',
      questionEn: 'Which Vibhakti is governed by the indeclinable "नमः" (Salutation) as in "श्रीगणेशाय नमः"?',
      optionsHi: ['चतुर्थी विभक्ति (संप्रदान)', 'द्वितीया विभक्ति', 'तृतीया विभक्ति', 'सप्तमी विभक्ति'],
      optionsEn: ['Chaturthi Vibhakti (Dative)', 'Dvitiya Vibhakti', 'Tritiya Vibhakti', 'Saptami Vibhakti'],
      correctOptionIndex: 0,
      explanationHi: 'नमः, स्वस्ति, स्वाहा आदि शब्दों के योग में सदैव चतुर्थी विभक्ति प्रयुक्त होती है — जैसे "गुरवे नमः", "शिवाय नमः"।',
      explanationEn: 'Upapada rule requires Chaturthi Vibhakti with नमः, स्वस्ति, and स्वाहा (e.g., गुरवे नमः).'
    },
    {
      subject: 'sanskrit',
      questionHi: '‘पावकः’ शब्द का सही संधि-विच्छेद और संधि नाम क्या है?',
      questionEn: 'What is the Sandhi Viched of "पावकः" (पावक)?',
      optionsHi: ['पौ + अकः (अयादि संधि)', 'पो + अकः (पवनः)', 'पा + वकः', 'पु + अकः'],
      optionsEn: ['पौ + अकः (Ayadi Sandhi)', 'पो + अकः', 'पा + वकः', 'पु + अकः'],
      correctOptionIndex: 0,
      explanationHi: '‘एचोऽयवायावः’ सूत्र से औ + अ = आव् होता है, अतः पौ + अकः = पावकः तथा ने + अनम् = नयनम् बनता है।',
      explanationEn: 'In Ayadi Sandhi, औ followed by अ becomes आव्: पौ + अकः = पावकः.'
    },
    {
      subject: 'sanskrit',
      questionHi: 'महाकवि कालिदास ने किन तीन प्रमुख नाटकों की रचना की थी?',
      questionEn: 'Which set lists the three authentic Sanskrit plays composed by Mahakavi Kalidasa?',
      optionsHi: ['मालविकाग्निमित्रम्, विक्रमोर्वशीयम्, अभिज्ञानशाकुन्तलम्', 'मुद्राराक्षस, मृच्छकटिकम्, उत्तररामचरितम्', 'रत्नावली, नागानन्द, प्रियदर्शिका', 'वेणीसंहार, महावीरचरित, मालतीमाधव'],
      optionsEn: ['Malavikagnimitram, Vikramorvashiyam, Abhijnanashakuntalam', 'Mudrarakshasa, Mrichchhakatika, Uttararamacharitam', 'Ratnavali, Nagananda, Priyadarshika', 'Venisamhara, Mahaviracharita, Malatimadhava'],
      correctOptionIndex: 0,
      explanationHi: 'कालिदास ने 3 नाटक (मालविकाग्निमित्रम्, विक्रमोर्वशीयम्, अभिज्ञानशाकुन्तलम्), 2 महाकाव्य (रघुवंशम्, कुमारसंभवम्) तथा 2 खंडकाव्य (मेघदूतम्, ऋतुसंहारम्) लिखे।',
      explanationEn: 'Kalidasa authored 3 plays, 2 Mahakavyas (Raghuvamsham, Kumarasambhavam), and 2 lyrical poems (Meghadutam, Ritusamharam).'
    },
    {
      subject: 'sanskrit',
      questionHi: 'संस्कृत में ‘अस्माकम्’ किस सर्वनाम शब्द का कौन सा रूप है?',
      questionEn: 'Of which Sanskrit pronoun and case is "अस्माकम्" (Ours) a standard plural form?',
      optionsHi: ['अस्मद् शब्द — षष्ठी विभक्ति बहुवचन', 'युष्मद् शब्द — षष्ठी बहुवचन (युष्माकम्)', 'तत् शब्द — सप्तमी बहुवचन', 'इदम् शब्द — चतुर्थी एकवचन'],
      optionsEn: ['अस्मद् (Asmad) — Shashthi Vibhakti Plural', 'युष्मद् — Shashthi Plural', 'तत् — Saptami Plural', 'इदम् — Chaturthi Singular'],
      correctOptionIndex: 0,
      explanationHi: 'अस्मद् (मैं/हम) की षष्ठी विभक्ति में मम (एकवचन), आवयोः (द्विवचन) तथा अस्माकम् (बहुवचन) रूप बनते हैं।',
      explanationEn: 'अस्मद् declines as मम / आवयोः / अस्माकम् in the Genitive (Shashthi) case.'
    },
    {
      subject: 'sanskrit',
      questionHi: 'संस्कृत शिक्षण की प्राचीन "पाठशाला विधि" (पारंपरिक प्रणाली) किस सिद्धांत पर सर्वाधिक बल देती थी?',
      questionEn: 'Upon which pedagogical technique did the traditional Sanskrit "Pathshala Method" place greatest emphasis?',
      optionsHi: ['मौखिक अभ्यास, कण्ठस्थीकरण एवं पारायण (सस्वर पाठ)', 'स्मार्टबोर्ड व मल्टीमीडिया', 'केवल मौन अनुवाद', 'ऑनलाइन MCQ अभ्यास'],
      optionsEn: ['Oral recitation, memorization (कण्ठस्थीकरण), and Parayana chanting', 'Digital interactive boards', 'Silent bilingual translation', 'Online MCQ testing'],
      correctOptionIndex: 0,
      explanationHi: 'प्राचीन गुरुकुल व पाठशाला पद्धति में शुद्ध उच्चारण, गुरु-शिष्य मौखिक संवाद, कण्ठस्थीकरण और शास्त्रार्थ प्रमुख थे।',
      explanationEn: 'Pathshala pedagogy centered on accurate Vedic/Sanskrit intonation, memorization, and oral disputation.'
    },
    {
      subject: 'sanskrit',
      questionHi: '‘यूपदारु’ (यूपाय दारु — हवन स्तंभ के लिए लकड़ी) में कौन सा समास है?',
      questionEn: 'Which Samas occurs in the classical compound "यूपदारु" (यूपाय दारु — wood for a sacrificial post)?',
      optionsHi: ['चतुर्थी तत्पुरुष समास', 'द्विगु समास', 'अव्ययीभाव समास', 'बहुव्रीहि समास'],
      optionsEn: ['Chaturthi Tatpurush Samas', 'Dvigu Samas', 'Avyayibhav Samas', 'Bahuvrihi Samas'],
      correctOptionIndex: 0,
      explanationHi: '‘चतुर्थी तदर्थार्थबलिहितसुखरक्षितैः’ सूत्र से "के लिए" अर्थ होने पर चतुर्थी तत्पुरुष (जैसे भूतबलिः, यूपदारु) होता है।',
      explanationEn: 'Purpose compounds dissolved with the dative (यूपाय दारु) exemplify Chaturthi Tatpurush Samas.'
    },
    {
      subject: 'sanskrit',
      questionHi: '‘शतम्’ (100) और ‘सहस्रम्’ (1000) के मध्य आने वाली संख्या "पञ्चाशत्" (50) किस अंक को दर्शाती है?',
      questionEn: 'Which numerical value is denoted by the Sanskrit numeral "अष्टाविंशतिः" (अष्टाविंशति)?',
      optionsHi: ['28', '82', '18', '38'],
      optionsEn: ['28', '82', '18', '38'],
      correctOptionIndex: 0,
      explanationHi: 'अष्ट (8) + विंशतिः (20) = अष्टाविंशतिः (28)। संस्कृत संख्याओं में इकाई पहले और दहाई बाद में लिखी जाती है।',
      explanationEn: 'अष्ट (8) + विंशतिः (20) = 28; Sanskrit compounds place the units digit before the tens.'
    },
    {
      subject: 'sanskrit',
      questionHi: '"गंगा हिमालय से निकलती है" — इसका शुद्ध संस्कृत अनुवाद "गङ्गा हिमालयात् प्रभवति" में किस सूत्र से पञ्चमी विभक्ति हुई है?',
      questionEn: 'In "गङ्गा हिमालयात् प्रभवति" (Ganga originates from the Himalayas), which Karaka Sutra governs the Ablative (Panchami) case?',
      optionsHi: ['भुवः प्रभवः (अपादान कारक)', 'कर्तुरीप्सिततमं कर्म', 'साधकतमं करणम्', 'आधारोऽधिकरणम्'],
      optionsEn: ['Bhuvah Prabhavah (Source of origin — Apadana)', 'Karturipsitatamam Karma', 'Sadhakatamam Karanam', 'Adharo Adhikaranam'],
      correctOptionIndex: 0,
      explanationHi: 'जहाँ से कोई वस्तु या नदी उत्पन्न हो (उद्गम स्थल), "भुवः प्रभवः" सूत्र से वहाँ अपादान संज्ञा एवं पञ्चमी विभक्ति लगती है।',
      explanationEn: 'Panini’s Sutra "Bhuvah Prabhavah" assigns Apadana (Panchami) to the origin/source of emergence.'
    },
    {
      subject: 'sanskrit',
      questionHi: '"सूर्योदयः" शब्द का शुद्ध संधि-विच्छेद और संधि का नाम क्या होगा?',
      questionEn: 'Identify the correct Sandhi split and Sandhi rule for the Sanskrit word "सूर्योदयः":',
      optionsHi: ['सूर्य + उदयः (गुण संधि — आद्गुणः)', 'सूर्यो + दयः (विसर्ग संधि)', 'सूर्य + ओदयः (वृद्धि संधि)', 'सूर्या + उदयः (यण् संधि)'],
      optionsEn: ['Surya + Udayah (Guna Sandhi — Adgunah)', 'Suryo + Dayah (Visarga)', 'Surya + Odayah (Vriddhi)', 'Surya + Udayah (Yan)'],
      correctOptionIndex: 0,
      explanationHi: 'अ/आ + उ/ऊ = ओ होने से "सूर्य + उदयः = सूर्योदयः" में "आद्गुणः" सूत्र से गुण संधि है।',
      explanationEn: 'Under "Adgunah", a/aa followed by u/uu merges into "o": Surya + Udayah = Suryodayah.'
    },
    {
      subject: 'sanskrit',
      questionHi: 'संस्कृत व्याकरण में "माहेश्वर सूत्रों" की कुल संख्या कितनी है?',
      questionEn: 'How many Maheshwara Sutras form the foundational phonetic alphabet in Panini’s Sanskrit grammar?',
      optionsHi: ['14 माहेश्वर सूत्र', '12 सूत्र', '18 सूत्र', '24 सूत्र'],
      optionsEn: ['14 Maheshwara Sutras', '12 Sutras', '18 Sutras', '24 Sutras'],
      correctOptionIndex: 0,
      explanationHi: 'अष्टाध्यायी के आधार 14 माहेश्वर सूत्र (अइउण् से हल् तक) हैं जिनसे 42/44 प्रत्याहार बनाए जाते हैं।',
      explanationEn: 'Panini’s system begins with 14 Maheshwara Sutras (from a-i-u-n to ha-l) generating Pratyaharas.'
    },
    {
      subject: 'sanskrit',
      questionHi: 'संस्कृत शिक्षण में गद्य या नाटक शिक्षण में कठिन शब्दों के अर्थ स्पष्ट करने हेतु कौन सी प्रविधि सबसे प्रभावी मानी जाती है?',
      questionEn: 'In Sanskrit prose/drama pedagogy, which technique best clarifies word meanings directly in context?',
      optionsHi: ['प्रत्यक्ष अभिनय, चित्र, पर्यायवाची व वाक्य-प्रयोग विधि', 'केवल मातृभाषा में शब्दकोश रटना', 'बिना अर्थ बताए तेज वाचन', 'गृहकार्य में प्रतिलिपि'],
      optionsEn: ['Direct dramatization, visual aids, synonyms, and contextual sentence usage', 'Rote bilingual dictionary drill', 'Mechanical fast reading', 'Silent transcription'],
      correctOptionIndex: 0,
      explanationHi: 'अभिनय, प्रत्यक्ष वस्तु-प्रदर्शन व संस्कृत पर्याय-कथन से छात्र अर्थ ग्रहण के साथ भाषा प्रवाह अर्जित करते हैं।',
      explanationEn: 'Visuals, acting, and intra-lingual synonyms foster comprehension without excessive mother-tongue dependence.'
    },
    {
      subject: 'sanskrit',
      questionHi: '"पठित्वा" तथा "गत्वा" शब्दों में कौन सा प्रत्यय प्रयुक्त हुआ है?',
      questionEn: 'Which indeclinable Sanskrit suffix (Pratyaya) is present in "पठित्वा" (having read) and "गत्वा" (having gone)?',
      optionsHi: ['क्त्वा प्रत्यय ("कर / करके" अर्थ में)', 'ल्यप् प्रत्यय', 'तुमुन् प्रत्यय', 'शतृ प्रत्यय'],
      optionsEn: ['Ktva Pratyaya (denoting completed prior action)', 'Lyap Pratyaya', 'Tumun Pratyaya', 'Shatri Pratyaya'],
      correctOptionIndex: 0,
      explanationHi: 'बिना उपसर्ग वाले धातु के साथ "करके" अर्थ में क्त्वा प्रत्यय लगता है (पठ् + क्त्वा = पठित्वा)। उपसर्ग होने पर ल्यप् लगता है।',
      explanationEn: 'Ktva attaches to unprefixed roots to express "having done"; Lyap replaces it when a prefix precedes the root.'
    },
    {
      subject: 'sanskrit',
      questionHi: '"रमा" (आकारान्त स्त्रीलिंग) शब्द का सप्तमी एकवचन रूप क्या होता है?',
      questionEn: 'What is the Locative Singular (Saptami Ekavachana) form of the feminine noun "रमा"?',
      optionsHi: ['रमायाम्', 'रमायाः', 'रमायै', 'रमया'],
      optionsEn: ['Ramayam (रमायाम्)', 'Ramayah (रमायाः)', 'Ramayai (रमायै)', 'Ramaya (रमया)'],
      correctOptionIndex: 0,
      explanationHi: 'रमा का तृतीया एकवचन "रमया", चतुर्थी "रमायै", पञ्चमी/षष्ठी "रमायाः" और सप्तमी एकवचन "रमायाम्" होता है।',
      explanationEn: 'For "Rama": Tritya = Ramaya, Chaturthi = Ramayai, Panchami/Shashthi = Ramayah, and Saptami = Ramayam.'
    },
    {
      subject: 'sanskrit',
      questionHi: 'संस्कृत में "महाकवि कालिदास" ने किस उपमा-प्रयोग के कारण विशेष प्रसिद्धि पाई ("उपमा कालिदासस्य")?',
      questionEn: 'In classical Sanskrit poetics, which renowned figure of speech is traditionally celebrated as Kalidasa’s hallmark ("Upama Kalidasasya")?',
      optionsHi: ['उपमा अलंकार (Simile)', 'यमक अलंकार', 'श्लेष अलंकार', 'विरोधाभास अलंकार'],
      optionsEn: ['Upama (Simile)', 'Yamaka', 'Shlesha', 'Virodhabhasa'],
      correctOptionIndex: 0,
      explanationHi: 'संस्कृत सूक्ति प्रसिद्ध है: "उपमा कालिदासस्य, भारवेरर्थगौरवम्, दण्डिनः पदलालित्यम्, माघे सन्ति त्रयो गुणाः।"',
      explanationEn: 'Classic verdict: Kalidasa excels in Upama (simile), Bharavi in Arthagaurava, Dandin in Padalalitya, and Magha in all three.'
    },
    {
      subject: 'sanskrit',
      questionHi: '"पितरौ" (माता च पिता च) शब्द में कौन सा समास है?',
      questionEn: 'Which Samasa (compound) occurs in the Sanskrit word "पितरौ" (both Mother and Father)?',
      optionsHi: ['एकशेष द्वन्द्व समास', 'तत्पुरुष समास', 'अव्ययीभाव समास', 'बहुव्रीहि समास'],
      optionsEn: ['Ekashesha Dvandva Samasa', 'Tatpurusha Samasa', 'Avyayibhava Samasa', 'Bahuvrihi Samasa'],
      correctOptionIndex: 0,
      explanationHi: 'माता च पिता च = पितरौ — जहाँ द्वन्द्व समास में दो शब्दों में से एक पुल्लिंग रूप द्विवचन में शेष बचे, वहाँ एकशेष द्वन्द्व होता है।',
      explanationEn: '"Mata cha Pita cha" condenses into dual "Pitarau" via Ekashesha Dvandva Samasa.'
    },
  ],
};
