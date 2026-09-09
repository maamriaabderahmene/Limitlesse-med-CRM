'use client';

import { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { MuiTelInput } from 'mui-tel-input';

type SurveyAnswerValue = string | number | boolean | string[] | null | undefined;

function getInputValue(value: SurveyAnswerValue): string | number {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return value;
  return '';
}

interface PublicQuestion {
  questionId: string;
  label: string;
  type: string;
  required: boolean;
  order: number;
  options?: string[];
  placeholder?: string;
  minValue?: number;
  maxValue?: number;
  step?: { stepNumber: number; stepTitle: string };
}

interface SurveyData {
  surveyId: string;
  title: string;
  description: string;
  questions: PublicQuestion[];
  steps: Array<{ stepNumber: number; stepTitle: string }>;
  status: string;
}

type PageState = 'loading' | 'not-found' | 'expired' | 'closed' | 'answered' | 'welcome' | 'form' | 'submitted' | 'error';

function parseAPIError(body: { error?: { message?: string }; message?: string }): string {
  if (body?.error?.message) return body.error.message;
  if (body?.message) return body.message;
  return 'An unexpected error occurred.';
}

function Rating({ value, onChange, max, label, required }: {
  value: number;
  onChange: (v: number) => void;
  max: number;
  label: string;
  required: boolean;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-[#1E293B] mb-2">
        {label}
        {required && <span className="text-[#DC2626] ml-0.5" aria-label="required">*</span>}
      </legend>
      <div className="flex gap-1" role="radiogroup" aria-label={`Rate ${label}`}>
        {Array.from({ length: max }, (_, i) => i + 1).map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            className={`w-9 h-9 rounded-full text-sm font-bold transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#44A1A0] focus-visible:ring-offset-2 ${
              star <= value
                ? 'bg-[#44A1A0] text-white scale-110'
                : 'bg-[#F1F5F9] text-[#64748B] hover:bg-[#E2E8F0]'
            }`}
            aria-label={`${star} star${star > 1 ? 's' : ''}`}
          >
            {star}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function QuestionCard({ question, value, onChange, error }: {
  question: PublicQuestion;
  value: SurveyAnswerValue;
  onChange: (v: SurveyAnswerValue) => void;
  error?: string;
}) {
  const inputId = `q-${question.questionId}`;
  const errorId = `${inputId}-error`;
  const hasError = !!error;

  const baseInput = `w-full rounded-xl border px-4 py-2.5 text-sm text-[#1E293B] bg-white transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#44A1A0] focus-visible:border-[#44A1A0] ${
    hasError ? 'border-[#DC2626]' : 'border-[#CBD5E1] hover:border-[#94A3B8]'
  }`;

  const renderInput = () => {
    switch (question.type) {
      case 'SHORT_TEXT':
        return (
          <input
            id={inputId}
            type="text"
            value={getInputValue(value)}
            onChange={(e) => onChange(e.target.value)}
            placeholder={question.placeholder}
            className={baseInput}
            aria-required={question.required}
            aria-invalid={hasError}
            aria-describedby={hasError ? errorId : undefined}
          />
        );

      case 'LONG_TEXT':
        return (
          <textarea
            id={inputId}
            value={getInputValue(value)}
            onChange={(e) => onChange(e.target.value)}
            placeholder={question.placeholder}
            rows={4}
            className={`${baseInput} resize-y min-h-[100px]`}
            aria-required={question.required}
            aria-invalid={hasError}
            aria-describedby={hasError ? errorId : undefined}
          />
        );

      case 'SINGLE_CHOICE':
        return (
          <div className="space-y-2" role="radiogroup" aria-label={question.label}>
            {(question.options ?? []).map((opt) => (
              <label
                key={opt}
                className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all duration-150 ${
                  value === opt
                    ? 'border-[#44A1A0] bg-[#44A1A0]/5 ring-1 ring-[#44A1A0]'
                    : 'border-[#CBD5E1] hover:border-[#94A3B8] hover:bg-[#F8FAFC]'
                }`}
              >
                <input
                  type="radio"
                  name={inputId}
                  value={opt}
                  checked={value === opt}
                  onChange={(e) => onChange(e.target.value)}
                  className="w-4 h-4 text-[#44A1A0] accent-[#44A1A0] focus:ring-[#44A1A0]"
                />
                <span className="text-sm text-[#1E293B]">{opt}</span>
              </label>
            ))}
          </div>
        );

      case 'MULTIPLE_CHOICE': {
        const arr: string[] = Array.isArray(value) ? value : [];
        return (
          <div className="space-y-2" role="group" aria-label={question.label}>
            {(question.options ?? []).map((opt) => {
              const checked = arr.includes(opt);
              return (
                <label
                  key={opt}
                  className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all duration-150 ${
                    checked
                      ? 'border-[#44A1A0] bg-[#44A1A0]/5 ring-1 ring-[#44A1A0]'
                      : 'border-[#CBD5E1] hover:border-[#94A3B8] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      if (checked) {
                        onChange(arr.filter((v) => v !== opt));
                      } else {
                        onChange([...arr, opt]);
                      }
                    }}
                    className="w-4 h-4 rounded text-[#44A1A0] accent-[#44A1A0] focus:ring-[#44A1A0]"
                  />
                  <span className="text-sm text-[#1E293B]">{opt}</span>
                </label>
              );
            })}
          </div>
        );
      }

      case 'RATING':
        return (
          <Rating
            value={typeof value === 'number' ? value : 0}
            onChange={onChange}
            max={question.maxValue ?? 5}
            label={question.label}
            required={question.required}
          />
        );

      case 'BOOLEAN':
        return (
          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={!!value}
              aria-label={question.label}
              onClick={() => onChange(!value)}
              className={`relative w-11 h-6 rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#44A1A0] focus-visible:ring-offset-2 ${
                value ? 'bg-[#44A1A0]' : 'bg-[#CBD5E1]'
              }`}
            >
              <span
                className={`block w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-200 ${
                  value ? 'translate-x-[22px]' : 'translate-x-[2px]'
                }`}
              />
            </button>
            <span className="text-sm text-[#1E293B]">{question.label}</span>
          </div>
        );

      case 'DATE':
        return (
          <input
            id={inputId}
            type="date"
            value={getInputValue(value)}
            onChange={(e) => onChange(e.target.value)}
            className={baseInput}
            aria-required={question.required}
            aria-invalid={hasError}
            aria-describedby={hasError ? errorId : undefined}
          />
        );

      case 'NUMBER':
        return (
          <input
            id={inputId}
            type="number"
            value={getInputValue(value)}
            onChange={(e) => onChange(e.target.value ? Number(e.target.value) : '')}
            placeholder={question.placeholder}
            min={question.minValue}
            max={question.maxValue}
            className={baseInput}
            aria-required={question.required}
            aria-invalid={hasError}
            aria-describedby={hasError ? errorId : undefined}
          />
        );

      case 'PHONE':
        return (
          <MuiTelInput
            id={inputId}
            defaultCountry="DZ"
            preferredCountries={['DZ', 'FR', 'TN', 'MA']}
            value={(value as string) ?? ''}
            onChange={(newValue) => onChange(newValue ?? '')}
            fullWidth
            forceCallingCode
            focusOnSelectCountry
            size="small"
            aria-required={question.required}
            aria-invalid={hasError}
            aria-describedby={hasError ? errorId : undefined}
          />
        );

      default:
        return <p className="text-sm text-[#94A3B8]">Unsupported question type.</p>;
    }
  };

  if (question.type === 'BOOLEAN') {
    return (
      <div className="mb-1" role="group" aria-labelledby={inputId}>
        {renderInput()}
        {hasError && <p id={errorId} className="text-xs text-[#DC2626] mt-1" role="alert">{error}</p>}
      </div>
    );
  }

  if (question.type === 'RATING') {
    return (
      <div className="mb-1">
        {renderInput()}
        {hasError && <p id={errorId} className="text-xs text-[#DC2626] mt-1" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <div className="mb-1">
      <label htmlFor={inputId} className="block text-sm font-medium text-[#1E293B] mb-1.5">
        {question.label}
        {question.required && <span className="text-[#DC2626] ml-0.5" aria-label="required">*</span>}
      </label>
      {renderInput()}
      {hasError && <p id={errorId} className="text-xs text-[#DC2626] mt-1" role="alert">{error}</p>}
    </div>
  );
}

export default function PublicSurveyPage({ params }: { params: { slug: string } }) {
  const [pageState, setPageState] = useState<PageState>('loading');
  const [survey, setSurvey] = useState<SurveyData | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [formValues, setFormValues] = useState<Record<string, SurveyAnswerValue>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const { handleSubmit } = useForm();

  useEffect(() => {
    fetch(`/api/public/surveys/${params.slug}`)
      .then(async (res) => {
        if (res.status === 404) { setPageState('not-found'); return; }
        if (res.status === 409) { setPageState('answered'); return; }
        if (res.status === 410) {
          const body = await res.json().catch(() => ({}));
          const code = body?.error?.code ?? '';
          if (code === 'CLOSED') { setPageState('closed'); return; }
          setPageState('expired');
          return;
        }
        const json = await res.json();
        if (json.success) {
          setSurvey(json.data);
          const defaults: Record<string, SurveyAnswerValue> = {};
          json.data.questions.forEach((q: PublicQuestion) => {
            if (q.type === 'MULTIPLE_CHOICE') defaults[q.questionId] = [];
            else if (q.type === 'BOOLEAN') defaults[q.questionId] = false;
            else defaults[q.questionId] = '';
          });
          setFormValues(defaults);
          setPageState('welcome');
        } else {
          setPageState('error');
          setErrorMsg(parseAPIError(json));
        }
      })
      .catch(() => { setPageState('error'); setErrorMsg('Network error. Please check your connection.'); });
  }, [params.slug]);

  const questions = survey?.questions ?? [];
  const totalQuestions = questions.length;
  const currentQuestion = questions[currentIndex];
  const progress = totalQuestions > 0
    ? Math.round(((currentIndex + (pageState === 'submitted' ? 1 : 0)) / totalQuestions) * 100)
    : 0;

  const validateCurrent = useCallback((): boolean => {
    if (!currentQuestion) return true;
    if (currentQuestion.required) {
      const val = formValues[currentQuestion.questionId];
      if (val === '' || val === null || val === undefined || (Array.isArray(val) && val.length === 0)) {
        setFieldErrors({ [currentQuestion.questionId]: 'This question is required.' });
        return false;
      }
    }
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[currentQuestion.questionId];
      return next;
    });
    return true;
  }, [currentQuestion, formValues]);

  const handleNext = useCallback(() => {
    if (!validateCurrent()) return;
    if (currentIndex < totalQuestions - 1) {
      setCurrentIndex((i) => i + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [validateCurrent, currentIndex, totalQuestions]);

  const handleBack = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [currentIndex]);

  const isLastQuestion = currentIndex === totalQuestions - 1;

  const onSubmit = useCallback(async () => {
    if (!validateCurrent()) return;
    if (!survey) return;

    const answers = Object.entries(formValues).map(([questionId, value]) => ({
      questionId,
      value,
    }));

    setPageState('loading');

    try {
      const res = await fetch(`/api/public/surveys/${params.slug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      });
      if (res.ok) {
        setPageState('submitted');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        const body = await res.json().catch(() => ({}));
        setErrorMsg(parseAPIError(body));
        setPageState('form');
      }
    } catch {
      setErrorMsg('Network error. Please check your connection.');
      setPageState('form');
    }
  }, [formValues, survey, params.slug, validateCurrent]);

  const handleStart = useCallback(() => {
    setPageState('form');
    setCurrentIndex(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  if (pageState === 'loading') {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-[#44A1A0] border-t-transparent rounded-full animate-spin" role="status" aria-label="Loading" />
          <p className="text-sm text-[#64748B]">Loading survey...</p>
        </div>
      </div>
    );
  }

  if (pageState === 'not-found') {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-[#F1F5F9] flex items-center justify-center mx-auto mb-4">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-[#1E293B] mb-1">Survey Not Found</h2>
          <p className="text-sm text-[#64748B]">This survey does not exist or has been removed.</p>
        </div>
      </div>
    );
  }

  if (pageState === 'answered') {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-[#F0FDF4] flex items-center justify-center mx-auto mb-4">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M20 6L9 17l-5-5" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-[#1E293B] mb-1">Already Answered</h2>
          <p className="text-sm text-[#64748B]">This survey has already been submitted. Thank you for your response!</p>
        </div>
      </div>
    );
  }

  if (pageState === 'expired') {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-[#FFF7ED] flex items-center justify-center mx-auto mb-4">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#F97316" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-[#1E293B] mb-1">Survey Expired</h2>
          <p className="text-sm text-[#64748B]">This survey is no longer accepting responses.</p>
        </div>
      </div>
    );
  }

  if (pageState === 'closed') {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-[#F1F5F9] flex items-center justify-center mx-auto mb-4">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0110 0v4" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-[#1E293B] mb-1">Survey Closed</h2>
          <p className="text-sm text-[#64748B]">This survey is no longer accepting responses.</p>
        </div>
      </div>
    );
  }

  if (pageState === 'submitted') {
    return (
      <div className="flex-1 flex items-center justify-center p-6 sm:p-8">
        <div className="w-full max-w-lg mx-auto text-center animate-[scale-in_0.4s_ease-out]">
          <div className="w-20 h-20 rounded-full bg-[#0D5C63]/10 flex items-center justify-center mx-auto mb-6">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#0D5C63" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 6L9 17l-5-5" />
            </svg>
          </div>

          <h2 className="text-2xl sm:text-3xl font-bold text-[#0D5C63] mb-3">
            Thank You!
          </h2>

          <p className="text-[#475569] text-sm sm:text-base mb-8 leading-relaxed">
            Your response has been successfully recorded.
          </p>

          <div className="bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 text-left">
            <p className="text-sm font-semibold text-[#0D5C63] mb-1">Limitlesse Med Team</p>
            <p className="text-xs text-[#64748B]">
              Your feedback helps us improve our products and services.
            </p>
            <div className="mt-4 pt-4 border-t border-[#E2E8F0] flex flex-wrap gap-x-4 gap-y-2 text-xs">
              <a href="https://limitlessemed-crm.vercel.app" target="_blank" rel="noopener noreferrer" className="text-[#44A1A0] hover:text-[#0D5C63] underline underline-offset-2 transition-colors">
                limitlessemed-crm.vercel.app
              </a>
              <span>+213 770 06 13 25</span>
              <a href="https://wa.me/213770061325" target="_blank" rel="noopener noreferrer" className="text-[#25D366] hover:text-[#20BD5A] underline underline-offset-2 transition-colors">
                WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (pageState === 'error') {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-[#FEF2F2] flex items-center justify-center mx-auto mb-4">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-[#1E293B] mb-1">Something went wrong</h2>
          <p className="text-sm text-[#64748B]">{errorMsg}</p>
        </div>
      </div>
    );
  }

  if (pageState === 'welcome') {
    return (
      <div className="flex-1 flex items-center justify-center p-6 sm:p-8">
        <div className="w-full max-w-lg mx-auto animate-[slide-up_0.4s_ease-out]">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8">
            <div className="w-14 h-14 rounded-2xl bg-[#0D5C63]/10 flex items-center justify-center mb-5">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0D5C63" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 12l2 2 4-4" />
                <path d="M12 2a10 10 0 100 20 10 10 0 000-20z" />
              </svg>
            </div>

            <h2 className="text-xl sm:text-2xl font-bold text-[#1E293B] mb-3">
              {survey?.title ?? 'Survey'}
            </h2>

            <p className="text-sm text-[#475569] leading-relaxed mb-6">
              {survey?.description ?? 'Thank you for helping Limitlesse Med improve its products and services.'}
            </p>

            <div className="bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] p-4 mb-6">
              <div className="flex items-center gap-4 text-sm">
                <div className="flex items-center gap-1.5 text-[#64748B]">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 6v6l4 2" />
                  </svg>
                  <span>{totalQuestions <= 3 ? '1\u20132 min' : totalQuestions <= 10 ? '3\u20135 min' : '5\u201310 min'}</span>
                </div>
                <div className="flex items-center gap-1.5 text-[#64748B]">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M4 19.5A2.5 2.5 0 016.5 17H20" />
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z" />
                  </svg>
                  <span>{totalQuestions} question{totalQuestions !== 1 ? 's' : ''}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleStart}
              className="w-full bg-[#0D5C63] hover:bg-[#094B52] text-white font-semibold text-sm px-6 py-3 rounded-xl transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#44A1A0] focus-visible:ring-offset-2"
            >
              Start Survey
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentQuestion) return null;

  return (
    <div className="flex-1 p-4 sm:p-6">
      <div className="w-full max-w-lg mx-auto">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-5 sm:p-8">
          <div className="mb-5">
            <div className="flex items-center justify-between text-xs text-[#64748B] mb-2">
              <span>
                Question {currentIndex + 1} of {totalQuestions}
              </span>
              <span>{progress}%</span>
            </div>
            <div className="w-full h-2 bg-[#F1F5F9] rounded-full overflow-hidden" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Survey progress">
              <div
                className="h-full bg-gradient-to-r from-[#44A1A0] to-[#78CDD7] rounded-full transition-all duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="animate-[fade-in_0.25s_ease-out]" key={currentQuestion.questionId}>
              <QuestionCard
                question={currentQuestion}
                value={formValues[currentQuestion.questionId]}
                onChange={(v: SurveyAnswerValue) =>
                  setFormValues((prev) => ({ ...prev, [currentQuestion.questionId]: v }))
                }
                error={fieldErrors[currentQuestion.questionId]}
              />
            </div>

            {errorMsg && pageState === 'form' && (
              <div className="mt-4 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#DC2626]" role="alert">
                {errorMsg}
              </div>
            )}

            <div className="flex items-center justify-between mt-6 gap-3">
              <button
                type="button"
                onClick={handleBack}
                disabled={currentIndex === 0}
                className="px-5 py-2.5 text-sm font-medium text-[#64748B] rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#44A1A0] focus-visible:ring-offset-2"
              >
                Back
              </button>

              {isLastQuestion ? (
                <button
                  type="submit"
                  className="bg-[#0D5C63] hover:bg-[#094B52] text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#44A1A0] focus-visible:ring-offset-2"
                >
                  Submit
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleNext}
                  className="bg-[#0D5C63] hover:bg-[#094B52] text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#44A1A0] focus-visible:ring-offset-2"
                >
                  Next
                </button>
              )}
            </div>
          </form>
        </div>

        <p className="text-center text-xs text-[#94A3B8] mt-4">
          Press <kbd className="px-1.5 py-0.5 rounded border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] text-[11px] font-mono">Tab</kbd> to navigate &middot;
          <kbd className="px-1.5 py-0.5 rounded border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] text-[11px] font-mono ml-1">Enter</kbd> to continue
        </p>
      </div>
    </div>
  );
}
