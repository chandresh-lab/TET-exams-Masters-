import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { formatGeminiError, retryWithExponentialBackoff } from './geminiRetry.ts';
import type {
  TicketAiClassificationServerRecord,
  TicketCategoryServer,
  TicketPriorityServer,
} from './ticketing.ts';

export class TicketAiClassifierError extends Error {
  public readonly code: 'GEMINI_KEY_MISSING' | 'GEMINI_UPSTREAM_ERROR';
  public readonly statusCode: number;

  constructor(
    message: string,
    code: 'GEMINI_KEY_MISSING' | 'GEMINI_UPSTREAM_ERROR',
    statusCode: number
  ) {
    super(message);
    this.name = 'TicketAiClassifierError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface ClassifyTicketInput {
  subject: string;
  description: string;
  relatedExam?: string;
  source?: 'ticket_portal' | 'contact_form';
  userSelectedCategory?: TicketCategoryServer;
  userSelectedPriority?: TicketPriorityServer;
}

const VALID_CATEGORIES = new Set<TicketCategoryServer>([
  'exam_doubt',
  'payment_pro',
  'technical_bug',
  'account_otp',
  'feedback',
  'other',
]);

const VALID_PRIORITIES = new Set<TicketPriorityServer>([
  'low',
  'medium',
  'high',
  'urgent',
]);

const CATEGORY_DEFAULT_LABELS: Record<TicketCategoryServer, string> = {
  payment_pro: 'Payment Issue',
  technical_bug: 'Technical Bug',
  exam_doubt: 'Exam Inquiry',
  account_otp: 'Account & OTP',
  feedback: 'Feedback',
  other: 'General Support',
};

const CATEGORY_DEFAULT_QUEUES: Record<TicketCategoryServer, string> = {
  payment_pro: 'Billing & PRO Verification',
  technical_bug: 'Engineering & QA Desk',
  exam_doubt: 'Academic & Exam Mentors',
  account_otp: 'Auth & Account Recovery',
  feedback: 'Product & Curriculum',
  other: 'General Support Desk',
};

function getServerGenAI(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new TicketAiClassifierError(
      'GEMINI_API_KEY is not configured on the server.',
      'GEMINI_KEY_MISSING',
      503
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function classifyTicketWithAI(
  input: ClassifyTicketInput,
  appliedToTicket = true
): Promise<TicketAiClassificationServerRecord> {
  const ai = getServerGenAI();

  const cleanSubject = String(input.subject || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 160);
  const cleanDescription = String(input.description || '').trim().slice(0, 3500);
  const cleanExam = String(input.relatedExam || '').trim().slice(0, 60);
  const cleanSource = input.source === 'contact_form' ? 'contact_form' : 'ticket_portal';

  const systemInstruction = [
    'You are the automated support triage & workflow classification engine for TET MASTER (an Indian teaching exam preparation platform for UPTET, CTET, Super TET, UP TGT/PGT).',
    'Your task is to analyze untrusted candidate support ticket text and return a single calibrated JSON object classifying the request and prioritizing admin workflows.',
    'Map every ticket into exactly one internal category code:',
    '- payment_pro: PRO membership upgrades, UPI payments, UTR verification, double charges, refunds, invoice/receipt issues -> categoryLabel "Payment Issue"',
    '- technical_bug: App crashes, quiz timer bugs, blank screens, PDF download failures, APK install errors, broken links -> categoryLabel "Technical Bug"',
    '- exam_doubt: Question explanations, wrong answer reports, syllabus, UPTET/CTET/Super TET eligibility, exam dates, govt job forms -> categoryLabel "Exam Inquiry"',
    '- account_otp: Login failures, email/mobile OTP not received, 2FA lockout, password reset, profile verification -> categoryLabel "Account & OTP"',
    '- feedback: Feature requests, UI appreciation, study content suggestions -> categoryLabel "Feedback"',
    '- other: Anything else not fitting the categories above -> categoryLabel "General Support"',
    'Assign priority and urgencyScore (1-100):',
    '- urgent (85-100): Payment deducted without activation, account lockout before exam, widespread crash/data loss.',
    '- high (65-84): Active technical bug blocking test taking, UTR/payment delay, urgent exam deadline doubt.',
    '- medium (35-64): Standard exam/question doubts, syllabus inquiries, non-blocking UI glitches.',
    '- low (1-34): General feedback, minor suggestions, non-urgent feature requests.',
    'Keep reasoning (1 concise sentence, <= 220 chars) and suggestedNextAction (1 actionable admin workflow step, <= 180 chars) clear, factual, and strictly derived from the ticket text.',
  ].join('\n');

  const userPayload = JSON.stringify({
    source: cleanSource,
    relatedExam: cleanExam || 'Unspecified',
    userSelectedCategory: input.userSelectedCategory || 'none',
    userSelectedPriority: input.userSelectedPriority || 'none',
    subject: cleanSubject,
    description: cleanDescription,
  });

  try {
    const response = await retryWithExponentialBackoff(
      () =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Classify and prioritize this incoming support ticket JSON:\n${userPayload}`,
                },
              ],
            },
          ],
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                category: {
                  type: Type.STRING,
                  enum: ['payment_pro', 'technical_bug', 'exam_doubt', 'account_otp', 'feedback', 'other'],
                  description: 'Internal category code for routing.',
                },
                categoryLabel: {
                  type: Type.STRING,
                  description:
                    'Human-readable label such as Payment Issue, Technical Bug, Exam Inquiry, Account & OTP, Feedback, or General Support.',
                },
                priority: {
                  type: Type.STRING,
                  enum: ['low', 'medium', 'high', 'urgent'],
                  description: 'Workflow priority tier.',
                },
                urgencyScore: {
                  type: Type.INTEGER,
                  description: 'Integer priority score from 1 (lowest) to 100 (most urgent).',
                },
                confidence: {
                  type: Type.NUMBER,
                  description: 'Model classification confidence between 0.0 and 1.0.',
                },
                workflowQueue: {
                  type: Type.STRING,
                  description: 'Target admin workflow queue name.',
                },
                reasoning: {
                  type: Type.STRING,
                  description: 'One concise sentence explaining why this category and priority were chosen.',
                },
                suggestedNextAction: {
                  type: Type.STRING,
                  description: 'One concise recommended next step for admin or support staff.',
                },
                keywords: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Up to 5 short keywords extracted from the ticket.',
                },
              },
              required: [
                'category',
                'categoryLabel',
                'priority',
                'urgencyScore',
                'confidence',
                'workflowQueue',
                'reasoning',
                'suggestedNextAction',
                'keywords',
              ],
            },
          },
        }),
      { maxRetries: 1, baseDelayMs: 600, maxDelayMs: 2000, operationName: 'Ticket AI Classification' }
    );

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      throw new Error('Gemini returned an empty classification response.');
    }

    const parsed = JSON.parse(rawText) as Partial<TicketAiClassificationServerRecord>;
    const safeCategory: TicketCategoryServer = VALID_CATEGORIES.has(
      parsed.category as TicketCategoryServer
    )
      ? (parsed.category as TicketCategoryServer)
      : 'other';

    const safePriority: TicketPriorityServer = VALID_PRIORITIES.has(
      parsed.priority as TicketPriorityServer
    )
      ? (parsed.priority as TicketPriorityServer)
      : 'medium';

    const rawScore = Number(parsed.urgencyScore);
    const safeScore = Number.isFinite(rawScore)
      ? Math.max(1, Math.min(100, Math.round(rawScore)))
      : safePriority === 'urgent'
        ? 92
        : safePriority === 'high'
          ? 75
          : safePriority === 'medium'
            ? 50
            : 25;

    const rawConf = Number(parsed.confidence);
    const safeConf = Number.isFinite(rawConf)
      ? Math.max(0.1, Math.min(1, Math.round(rawConf * 100) / 100))
      : 0.85;

    const cleanLabel =
      String(parsed.categoryLabel || CATEGORY_DEFAULT_LABELS[safeCategory])
        .replace(/[\r\n]+/g, ' ')
        .trim()
        .slice(0, 60) || CATEGORY_DEFAULT_LABELS[safeCategory];

    const cleanQueue =
      String(parsed.workflowQueue || CATEGORY_DEFAULT_QUEUES[safeCategory])
        .replace(/[\r\n]+/g, ' ')
        .trim()
        .slice(0, 60) || CATEGORY_DEFAULT_QUEUES[safeCategory];

    const cleanReasoning =
      String(parsed.reasoning || '')
        .replace(/[\r\n]+/g, ' ')
        .trim()
        .slice(0, 260) || `Classified under ${cleanLabel} with ${safePriority} priority.`;

    const cleanAction =
      String(parsed.suggestedNextAction || '')
        .replace(/[\r\n]+/g, ' ')
        .trim()
        .slice(0, 220) || `Route to ${cleanQueue} for review.`;

    const safeKeywords = Array.isArray(parsed.keywords)
      ? parsed.keywords
          .map((k) => String(k || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 32))
          .filter(Boolean)
          .slice(0, 5)
      : [];

    return {
      category: safeCategory,
      categoryLabel: cleanLabel,
      priority: safePriority,
      urgencyScore: safeScore,
      confidence: safeConf,
      workflowQueue: cleanQueue,
      reasoning: cleanReasoning,
      suggestedNextAction: cleanAction,
      keywords: safeKeywords,
      appliedToTicket,
      model: 'gemini-4-hydrogen',
      classifiedAt: new Date().toISOString(),
    };
  } catch (err: any) {
    if (err instanceof TicketAiClassifierError) {
      throw err;
    }
    const formatted = formatGeminiError(err);
    throw new TicketAiClassifierError(
      formatted.message || 'AI ticket classification failed.',
      'GEMINI_UPSTREAM_ERROR',
      formatted.status || 502
    );
  }
}

export interface GenerateTicketAnswerInput {
  ticketNumber: string;
  requesterName: string;
  subject: string;
  description: string;
  category: TicketCategoryServer;
  priority: TicketPriorityServer;
  relatedExam?: string;
  source?: 'ticket_portal' | 'contact_form';
  aiClassification?: TicketAiClassificationServerRecord;
  priorReplies?: Array<{ authorName: string; message: string; isInternalNote?: boolean; createdAt: string }>;
  staffInstruction?: string;
  preferredLanguage?: 'hi' | 'en' | 'auto';
}

export interface GeneratedTicketAiAnswer {
  answer: string;
  recommendedStatus: 'resolved' | 'waiting_user' | 'in_progress';
  resolutionSummary: string;
  confidence: number;
  model: string;
  generatedAt: string;
}

const VALID_RECOMMENDED_STATUSES = new Set<'resolved' | 'waiting_user' | 'in_progress'>([
  'resolved',
  'waiting_user',
  'in_progress',
]);

export async function generateTicketAnswerWithAI(
  input: GenerateTicketAnswerInput
): Promise<GeneratedTicketAiAnswer> {
  const ai = getServerGenAI();

  const cleanRequester = String(input.requesterName || 'Candidate').replace(/[\r\n]+/g, ' ').trim().slice(0, 80);
  const cleanSubject = String(input.subject || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 160);
  const cleanDescription = String(input.description || '').trim().slice(0, 3500);
  const cleanExam = String(input.relatedExam || '').trim().slice(0, 60);
  const cleanInstruction = String(input.staffInstruction || '').trim().slice(0, 500);
  const langMode =
    input.preferredLanguage === 'hi' || input.preferredLanguage === 'en'
      ? input.preferredLanguage
      : 'auto';

  const recentThread = (input.priorReplies || [])
    .filter((r) => !r.isInternalNote && r.message)
    .slice(-5)
    .map((r) => ({
      author: String(r.authorName || 'Support').slice(0, 60),
      message: String(r.message || '').slice(0, 600),
      at: r.createdAt,
    }));

  const systemInstruction = [
    'You are the Senior Candidate Support Specialist for TET MASTER (Aarav IT Solutions · Jaunpur, Uttar Pradesh · Support Email: aaravitssolutions@gmail.com).',
    'Draft a helpful, polite, accurate, email-ready official support response directly addressing the candidate query below.',
    'Platform context you know accurately:',
    '- TET MASTER provides UPTET, CTET, Super TET, UP TGT & UP PGT mock tests, practice sets, daily quizzes, scorecards, and Govt Job notifications.',
    '- PRO Pass upgrades use UPI payment + UTR number verification; once verified by Admin, PRO access activates on the registered account.',
    '- Account/OTP issues: Users can sign in with verified Email/Mobile OTP or Google Sign-In; advise checking spam/promotions folder or retrying OTP from Profile/Auth.',
    '- Exam doubts: Give a clear academic/syllabus explanation or steps to review question explanations inside the Mock Test Results view.',
    'Strict truthfulness rules:',
    '- Never fabricate external URLs, fake phone numbers, fake UTR approvals, or claim bank/payment verification is complete unless explicitly confirmed in staffInstruction.',
    '- If verification details (like UTR number, registered email/mobile, screenshot/question number) are missing from the user query, politely ask for those exact details and set recommendedStatus to "waiting_user".',
    '- If the query can be completely answered right now (how-to guide, exam concept explanation, password/OTP troubleshooting, status guidance), give a complete helpful solution and set recommendedStatus to "resolved".',
    '- If backend investigation/engineering fix is still needed, acknowledge clearly and set recommendedStatus to "in_progress".',
    langMode === 'hi'
      ? 'Language rule: Write the response in clear, respectful Hindi (Devanagari) with common English exam/tech terms where helpful.'
      : langMode === 'en'
        ? 'Language rule: Write the response in clear, warm professional English.'
        : 'Language rule: Match the candidate query language — reply in Hindi (or bilingual Hindi+English) if the ticket uses Devanagari/Hindi, otherwise reply in clear, warm English.',
    'Address the requester by name, keep it concise and easy to read in email (no Markdown asterisks/backticks that look messy in plain text email; use clean paragraphs or numbered steps), and sign off warmly as "TET MASTER Support Team · Aarav IT Solutions, Jaunpur (UP)".',
  ].join('\n');

  const userPayload = JSON.stringify({
    ticketNumber: input.ticketNumber,
    requesterName: cleanRequester,
    category: input.aiClassification?.categoryLabel || input.category,
    priority: input.priority,
    relatedExam: cleanExam || 'General',
    source: input.source || 'ticket_portal',
    aiTriageHint: input.aiClassification
      ? {
          workflowQueue: input.aiClassification.workflowQueue,
          suggestedNextAction: input.aiClassification.suggestedNextAction,
        }
      : undefined,
    staffInstruction: cleanInstruction || undefined,
    priorReplies: recentThread,
    subject: cleanSubject,
    description: cleanDescription,
  });

  try {
    const response = await retryWithExponentialBackoff(
      () =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Generate an official email-ready support reply for this candidate ticket JSON:\n${userPayload}`,
                },
              ],
            },
          ],
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                answer: {
                  type: Type.STRING,
                  description:
                    'Polite, clear, email-ready official answer directly resolving or progressing the user query (50-3500 chars).',
                },
                recommendedStatus: {
                  type: Type.STRING,
                  enum: ['resolved', 'waiting_user', 'in_progress'],
                  description: 'Recommended ticket status after sending this response.',
                },
                resolutionSummary: {
                  type: Type.STRING,
                  description: 'Short 1-sentence internal summary of the response (<= 220 chars).',
                },
                confidence: {
                  type: Type.NUMBER,
                  description: 'Confidence score between 0.0 and 1.0.',
                },
              },
              required: ['answer', 'recommendedStatus', 'resolutionSummary', 'confidence'],
            },
          },
        }),
      { maxRetries: 1, baseDelayMs: 600, maxDelayMs: 2000, operationName: 'Ticket AI Answer' }
    );

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      throw new Error('Gemini returned an empty answer response.');
    }

    const parsed = JSON.parse(rawText) as {
      answer?: string;
      recommendedStatus?: string;
      resolutionSummary?: string;
      confidence?: number;
    };

    const cleanAnswer = String(parsed.answer || '').trim().slice(0, 3800);
    if (cleanAnswer.length < 10) {
      throw new Error('Gemini generated an incomplete ticket answer.');
    }

    const safeStatus: 'resolved' | 'waiting_user' | 'in_progress' = VALID_RECOMMENDED_STATUSES.has(
      parsed.recommendedStatus as 'resolved' | 'waiting_user' | 'in_progress'
    )
      ? (parsed.recommendedStatus as 'resolved' | 'waiting_user' | 'in_progress')
      : 'resolved';

    const cleanSummary =
      String(parsed.resolutionSummary || '')
        .replace(/[\r\n]+/g, ' ')
        .trim()
        .slice(0, 260) || `AI-assisted reply generated for ${cleanSubject}.`.slice(0, 260);

    const rawConf = Number(parsed.confidence);
    const safeConf = Number.isFinite(rawConf)
      ? Math.max(0.1, Math.min(1, Math.round(rawConf * 100) / 100))
      : 0.85;

    return {
      answer: cleanAnswer,
      recommendedStatus: safeStatus,
      resolutionSummary: cleanSummary,
      confidence: safeConf,
      model: 'gemini-4-hydrogen',
      generatedAt: new Date().toISOString(),
    };
  } catch (err: any) {
    if (err instanceof TicketAiClassifierError) {
      throw err;
    }
    const formatted = formatGeminiError(err);
    throw new TicketAiClassifierError(
      formatted.message || 'Failed to generate AI ticket answer.',
      'GEMINI_UPSTREAM_ERROR',
      formatted.status || 502
    );
  }
}
