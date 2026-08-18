'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { CircularProgress, Box } from '@mui/material';
import { SurveyTypeBuilder } from '@/components/organisms/survey/SurveyTypeBuilder';
import { useSurveyTypeDetail } from '@/hooks/useSurveyTypes';
import { useSurveyBuilderStore } from '@/store/useSurveyBuilderStore';

export default function EditSurveyTypePage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const { data, isLoading } = useSurveyTypeDetail(id);
  const { setTitle, setDescription, loadQuestions, loadSteps, reset } = useSurveyBuilderStore();

  useEffect(() => {
    if (data?.data) {
      setTitle(data.data.title);
      setDescription(data.data.description ?? '');
      loadQuestions(data.data.questions ?? []);
      loadSteps(data.data.steps ?? []);
    }
    return () => { reset(); };
  }, [data, setTitle, setDescription, loadQuestions, loadSteps, reset]);

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" py={4}>
        <CircularProgress />
      </Box>
    );
  }

  if (!data?.data) {
    router.push('/survey-types');
    return null;
  }

  return <SurveyTypeBuilder surveyTypeId={id} />;
}
