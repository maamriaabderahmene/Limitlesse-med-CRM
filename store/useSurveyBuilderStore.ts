import { create } from 'zustand';
import { QuestionType } from '@/types';
import { genQuestionId } from '@/lib/utils/idGen';

interface QuestionStep {
  stepNumber: number;
  stepTitle: string;
}

interface Question {
  questionId: string;
  label: string;
  type: QuestionType;
  required: boolean;
  order: number;
  options?: string[];
  placeholder?: string;
  minValue?: number;
  maxValue?: number;
  step?: QuestionStep;
}

interface SurveyBuilderState {
  title: string;
  description: string;
  questions: Question[];
  steps: QuestionStep[];
  setTitle: (t: string) => void;
  setDescription: (d: string) => void;
  addQuestion: (type: QuestionType) => void;
  updateQuestion: (id: string, patch: Partial<Question>) => void;
  removeQuestion: (id: string) => void;
  reorderQuestions: (fromIndex: number, toIndex: number) => void;
  addStep: () => void;
  removeStep: (stepNumber: number) => void;
  renameStep: (stepNumber: number, title: string) => void;
  loadQuestions: (questions: Question[]) => void;
  loadSteps: (steps: QuestionStep[]) => void;
  reset: () => void;
}

const initialState = {
  title: '',
  description: '',
  questions: [],
  steps: [],
};

export const useSurveyBuilderStore = create<SurveyBuilderState>((set) => ({
  ...initialState,

  setTitle: (title) => set({ title }),
  setDescription: (description) => set({ description }),

  addQuestion: (type) =>
    set((state) => {
      const order = state.questions.length;
      const question: Question = {
        questionId: genQuestionId(),
        label: '',
        type,
        required: false,
        order,
        options: type === QuestionType.SINGLE_CHOICE || type === QuestionType.MULTIPLE_CHOICE ? [''] : undefined,
        minValue: type === QuestionType.RATING ? 1 : undefined,
        maxValue: type === QuestionType.RATING ? 5 : undefined,
      };
      return { questions: [...state.questions, question] };
    }),

  updateQuestion: (id, patch) =>
    set((state) => ({
      questions: state.questions.map((q) =>
        q.questionId === id ? { ...q, ...patch } : q
      ),
    })),

  removeQuestion: (id) =>
    set((state) => ({
      questions: state.questions
        .filter((q) => q.questionId !== id)
        .map((q, i) => ({ ...q, order: i })),
    })),

  reorderQuestions: (fromIndex, toIndex) =>
    set((state) => {
      const questions = [...state.questions];
      const [moved] = questions.splice(fromIndex, 1);
      questions.splice(toIndex, 0, moved);
      return { questions: questions.map((q, i) => ({ ...q, order: i })) };
    }),

  addStep: () =>
    set((state) => {
      const stepNumber = state.steps.length + 1;
      return { steps: [...state.steps, { stepNumber, stepTitle: `Step ${stepNumber}` }] };
    }),

  removeStep: (stepNumber) =>
    set((state) => ({
      steps: state.steps
        .filter((s) => s.stepNumber !== stepNumber)
        .map((s, i) => ({ ...s, stepNumber: i + 1 })),
      questions: state.questions.map((q) =>
        q.step?.stepNumber === stepNumber ? { ...q, step: undefined } : q
      ),
    })),

  renameStep: (stepNumber, title) =>
    set((state) => ({
      steps: state.steps.map((s) =>
        s.stepNumber === stepNumber ? { ...s, stepTitle: title } : s
      ),
    })),

  loadQuestions: (questions) => set({ questions }),
  loadSteps: (steps) => set({ steps }),

  reset: () => set(initialState),
}));
