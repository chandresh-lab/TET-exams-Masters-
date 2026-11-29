import { Question } from '../types';
import {
  AVAILABLE_YEARS,
  SUPER_TET_YEARS,
  TGT_PGT_YEARS,
  ALL_PAPER_YEARS,
  AVAILABLE_EXAMS,
  AVAILABLE_PAPERS,
  EXAM_YEARS_BY_EXAM,
  EXAM_METADATA,
  getAllowedSubjectsForExamPaper,
  buildFullQuestionBank,
  inferQuestionDifficulty,
  selectQuestionsForExam,
} from './questionBankBuilder';

// 6,650 bilingual MCQs across UPTET & CTET (2,250), Super TET Primary & Junior (2,400), and TGT & PGT Year-wise (2,000)
export const SEED_QUESTIONS: Question[] = buildFullQuestionBank();

export {
  AVAILABLE_YEARS,
  SUPER_TET_YEARS,
  TGT_PGT_YEARS,
  ALL_PAPER_YEARS,
  AVAILABLE_EXAMS,
  AVAILABLE_PAPERS,
  EXAM_YEARS_BY_EXAM,
  EXAM_METADATA,
  getAllowedSubjectsForExamPaper,
  inferQuestionDifficulty,
  selectQuestionsForExam,
};
