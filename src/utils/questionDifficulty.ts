import { DifficultyLevel, Question } from '../types';

export function stableStringHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const HARD_CUE_REGEX =
  /\b(van hiele|polya|kohlberg|vygotsky|piaget|ncf|nep|scaffolding|zpd|diagnostic|dyslexia|dysgraphia|dyscalculia|inclusive|taxonomy|bloom|metacognition|constructivis|theorem|simplify|linear equation|hcf|lcm|syllogism|constitution|amendment|photosynthesis|chromosome|determinant|integral|derivative|hybridization|thermodynamics|giffen|coriolis|ashtadhyayi|brihattrayi|objective correlative|negative capability)\b/i;

const MEDIUM_CUE_REGEX =
  /\b(pedagogy|curriculum|assessment|evaluation|motivation|learning|teaching|method|strategy|principle|perimeter|profit|simple interest|fraction|grammar|synonym|antonym|idiom|ecosystem|analogy|series|shortest distance|nipun|diksha|swayam|rbi|panchayat|alankar|chhand)\b/i;

/**
 * Classifies or returns a question's difficulty level ('easy' | 'medium' | 'hard').
 */
export function inferQuestionDifficulty(
  q: Pick<Question, 'id' | 'questionEn' | 'explanationEn' | 'difficulty'> & { slotIndex?: number }
): DifficultyLevel {
  if (q.difficulty === 'easy' || q.difficulty === 'medium' || q.difficulty === 'hard') {
    return q.difficulty;
  }

  const stem = `${q.questionEn || ''} ${q.explanationEn || ''}`;
  const hash = stableStringHash(q.questionEn || q.id || 'tet');

  if (HARD_CUE_REGEX.test(stem) || (q.questionEn?.length || 0) > 130) {
    return hash % 3 === 0 ? 'medium' : 'hard';
  }
  if (MEDIUM_CUE_REGEX.test(stem) || (q.questionEn?.length || 0) > 88) {
    const mod = hash % 3;
    return mod === 0 ? 'easy' : mod === 1 ? 'medium' : 'hard';
  }

  const idx = typeof q.slotIndex === 'number' ? q.slotIndex : hash;
  const bucket = idx % 3;
  return bucket === 0 ? 'easy' : bucket === 1 ? 'medium' : 'hard';
}
