'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Stack, TextField, Button, Typography, Box, Chip, Alert,
} from '@mui/material';
import { Add } from '@mui/icons-material';
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { QuestionType } from '@/types';
import { useCreateSurveyType, useUpdateSurveyType } from '@/hooks/useSurveyTypes';
import { useSurveyBuilderStore } from '@/store/useSurveyBuilderStore';
import { QuestionCard } from '@/components/molecules/QuestionCard';
import { StepManager } from '@/components/molecules/StepManager';
import { SurveyTypePreview } from './SurveyTypePreview';

const quickAddTypes = [
  { type: QuestionType.SHORT_TEXT, label: 'Short Text' },
  { type: QuestionType.LONG_TEXT, label: 'Long Text' },
  { type: QuestionType.SINGLE_CHOICE, label: 'Single Choice' },
  { type: QuestionType.MULTIPLE_CHOICE, label: 'Multiple Choice' },
  { type: QuestionType.RATING, label: 'Rating' },
  { type: QuestionType.BOOLEAN, label: 'Yes/No' },
  { type: QuestionType.NUMBER, label: 'Number' },
  { type: QuestionType.DATE, label: 'Date' },
  { type: QuestionType.PHONE, label: 'Phone' },
];

interface SurveyTypeBuilderProps {
  surveyTypeId?: string;
}

export function SurveyTypeBuilder({ surveyTypeId }: SurveyTypeBuilderProps) {
  const {
    title, description, questions, steps,
    setTitle, setDescription, addQuestion, updateQuestion, removeQuestion,
    reorderQuestions, addStep, removeStep, renameStep,
  } = useSurveyBuilderStore();

  const router = useRouter();
  const createSurveyType = useCreateSurveyType();
  const updateSurveyType = useUpdateSurveyType();
  const isEditing = !!surveyTypeId;
  const [error, setError] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );



  const handleSave = async () => {
    setError('');
    try {
      if (isEditing) {
        await updateSurveyType.mutateAsync({
          id: surveyTypeId,
          data: { title, description, questions, steps },
        });
      } else {
        await createSurveyType.mutateAsync({
          title,
          description,
          questions,
          steps,
        });
      }
      router.push('/survey-types');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      const oldIdx = questions.findIndex((q) => q.questionId === active.id);
      const newIdx = questions.findIndex((q) => q.questionId === over.id);
      if (oldIdx !== -1 && newIdx !== -1) reorderQuestions(oldIdx, newIdx);
    }
  };

  return (
    <Box sx={{ display: 'flex', gap: 3, height: 'calc(100vh - 120px)' }}>
      <Stack spacing={3} sx={{ flex: 1, minWidth: 0, overflow: 'auto', p: 0.5 }}>
        <Typography variant="h5" fontWeight={700}>Survey Type Builder</Typography>

        <TextField
          label="Survey Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          fullWidth
          required
        />
        <TextField
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          multiline
          rows={2}
          fullWidth
        />

        <Box>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {quickAddTypes.map(({ type, label }) => (
              <Chip
                key={type}
                label={`+ ${label}`}
                variant="outlined"
                color="primary"
                size="small"
                onClick={() => addQuestion(type)}
                clickable
              />
            ))}
          </Stack>
        </Box>

        <StepManager
          steps={steps}
          onAdd={addStep}
          onRemove={removeStep}
          onRename={renameStep}
        />

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={questions.map((q) => q.questionId)} strategy={verticalListSortingStrategy}>
            <Stack spacing={1.5}>
              {questions.map((q, i) => (
                <QuestionCard
                  key={q.questionId}
                  question={q}
                  index={i}
                  steps={steps}
                  onUpdate={updateQuestion}
                  onRemove={removeQuestion}
                />
              ))}
            </Stack>
          </SortableContext>
        </DndContext>

        {questions.length === 0 && (
          <Typography variant="body2" color="text.secondary" textAlign="center" py={4}>
            Click a question type above to start building your survey.
          </Typography>
        )}

        {error && <Alert severity="error">{error}</Alert>}

        <Button
          variant="contained"
          size="large"
          disabled={!title || questions.length === 0 || (isEditing ? updateSurveyType.isPending : createSurveyType.isPending)}
          startIcon={<Add />}
          onClick={handleSave}
          sx={{ alignSelf: 'flex-start' }}
        >
          {(isEditing ? updateSurveyType.isPending : createSurveyType.isPending) ? 'Saving...' : isEditing ? 'Update Survey Type' : 'Save Survey Type'}
        </Button>
      </Stack>

      <Box
        sx={{
          width: 380,
          display: { xs: 'none', lg: 'block' },
          borderLeft: '1px solid',
          borderColor: 'divider',
          pl: 3,
          overflow: 'auto',
        }}
      >
        <Typography variant="subtitle2" color="text.secondary" mb={2}>Live Preview</Typography>
        <SurveyTypePreview />
      </Box>
    </Box>
  );
}
