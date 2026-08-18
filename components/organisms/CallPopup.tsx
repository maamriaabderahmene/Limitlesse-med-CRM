'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  ArrowBackRounded,
  ArrowForwardRounded,
  CheckCircleOutline,
  PhoneOutlined,
  WarningAmberOutlined,
} from '@mui/icons-material';
import { Stack, Typography } from '@mui/material';
import { useModalStore } from '@/store/useModalStore';
import { useLogCall } from '@/hooks/useCallLogs';
import { NoResponseReason, BusinessExistence, ActivityMatch } from '@/types';
import {
  AppAlert,
  AppButton,
  AppDialog,
  AppRadioGroup,
  AppSelect,
  AppStepper,
  AppTextField,
} from '@/app/src/components/ui';

type Outcome = {
  didRespond: boolean | null;
  noResponseReason: NoResponseReason | null;
  otherReasonNote: string;
  businessExistence: BusinessExistence | null;
  wrongNote: string;
  activityMatch: ActivityMatch | null;
  interest: string;
  leadScore: number | null;
  note: string;
};

const INITIAL: Outcome = {
  didRespond: null,
  noResponseReason: null,
  otherReasonNote: '',
  businessExistence: null,
  wrongNote: '',
  activityMatch: null,
  interest: '',
  leadScore: null,
  note: '',
};

const INTEREST_OPTIONS = [
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
  { value: 'NONE', label: 'None' },
];

function toLabel(value: string): string {
  return value
    .split('_')
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(' ');
}

export default function CallPopup() {
  const { callPopupOpen, activeBusinessId, closeCallPopup } = useModalStore();
  const logCall = useLogCall();
  const [step, setStep] = useState(1);
  const [outcome, setOutcome] = useState<Outcome>({ ...INITIAL });
  const [error, setError] = useState('');

  const reset = useCallback(() => {
    setStep(1);
    setOutcome({ ...INITIAL });
    setError('');
  }, []);

  const handleClose = () => {
    reset();
    closeCallPopup();
  };

  const handleSubmit = () => {
    if (!activeBusinessId) return;

    setError('');
    const payload = {
      businessId: activeBusinessId,
      outcome: {
        didRespond: outcome.didRespond!,
        ...(outcome.noResponseReason && { noResponseReason: outcome.noResponseReason }),
        ...(outcome.otherReasonNote && { otherReasonNote: outcome.otherReasonNote }),
        ...(outcome.businessExistence && { businessExistence: outcome.businessExistence }),
        ...(outcome.wrongNote && { wrongNote: outcome.wrongNote }),
        ...(outcome.activityMatch && { activityMatch: outcome.activityMatch }),
        ...(outcome.interest && { interest: outcome.interest }),
        ...(outcome.leadScore != null && { leadScore: outcome.leadScore }),
        ...(outcome.note && { note: outcome.note }),
      },
    };

    logCall.mutate(payload, {
      onSuccess: () => handleClose(),
      onError: (err) => setError((err as Error).message),
    });
  };

  const getMaxStep = (): number => {
    if (outcome.didRespond === null) return 1;
    if (!outcome.didRespond) return 2;
    if (!outcome.businessExistence) return 2;
    if (outcome.businessExistence !== BusinessExistence.EXISTS) return 3;
    return 5;
  };

  const canProceed = (): boolean => {
    switch (step) {
      case 1:
        return outcome.didRespond !== null;
      case 2:
        if (!outcome.didRespond) {
          if (!outcome.noResponseReason) return false;
          if (
            outcome.noResponseReason === NoResponseReason.OTHER
            && outcome.otherReasonNote.trim().length < 10
          ) {
            return false;
          }
          return true;
        }
        return outcome.businessExistence !== null;
      case 3:
        if (outcome.businessExistence !== BusinessExistence.EXISTS) {
          return outcome.wrongNote.trim().length >= 10;
        }
        return outcome.activityMatch !== null;
      case 4:
        if (outcome.activityMatch === ActivityMatch.SAME_ACTIVITY && !outcome.interest) return false;
        return outcome.leadScore !== null;
      default:
        return true;
    }
  };

  const isLastStep = (): boolean => {
    const max = getMaxStep();
    if (!outcome.didRespond && step === 2) return true;
    if (outcome.businessExistence !== BusinessExistence.EXISTS && step === 3) return true;
    return step >= max;
  };

  const stepLabels = useMemo(() => {
    if (outcome.didRespond === null) return ['Response'];
    if (!outcome.didRespond) return ['Response', 'No Response'];
    if (outcome.businessExistence !== BusinessExistence.EXISTS) {
      return ['Response', 'Existence', 'Issue'];
    }
    return ['Response', 'Existence', 'Activity', 'Qualification', 'Notes'];
  }, [outcome.didRespond, outcome.businessExistence]);

  const stepItems = useMemo(() => stepLabels.map((label) => ({ label })), [stepLabels]);
  const activeStep = Math.min(step - 1, stepItems.length - 1);

  const noResponseOptions = useMemo(
    () =>
      Object.values(NoResponseReason).map((reason) => ({
        value: reason,
        label: toLabel(reason),
      })),
    []
  );

  const businessExistenceOptions = useMemo(
    () =>
      Object.values(BusinessExistence).map((item) => ({
        value: item,
        label: toLabel(item),
      })),
    []
  );

  const activityOptions = useMemo(
    () =>
      Object.values(ActivityMatch).map((item) => ({
        value: item,
        label: toLabel(item),
      })),
    []
  );

  return (
    <AppDialog
      open={callPopupOpen}
      onClose={handleClose}
      title="Log Call"
      icon={<PhoneOutlined fontSize="small" />}
      size="md"
      preventCloseOnDirty={step > 1}
      isDirty={step > 1}
    >
      <Stack spacing={2.5} sx={{ pt: 1, minWidth: { sm: 600 } }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
        >
          <Typography variant="subtitle2" fontWeight={700}>
            Guided Qualification Flow
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Step {step} of {getMaxStep()}
          </Typography>
        </Stack>

        <AppStepper
          steps={stepItems}
          activeStep={activeStep}
          showNavigation={false}
          alternativeLabel
        />

        {step === 1 && (
          <AppRadioGroup
            label="Did the contact respond?"
            row
            value={outcome.didRespond === null ? '' : String(outcome.didRespond)}
            onChange={(event) => {
              const didRespond = event.target.value === 'true';
              setOutcome({ ...INITIAL, didRespond });
            }}
            options={[
              { value: 'true', label: 'Yes, responded' },
              { value: 'false', label: 'No response' },
            ]}
          />
        )}

        {step === 2 && !outcome.didRespond && (
          <Stack spacing={2}>
            <AppRadioGroup
              label="Why did they not respond?"
              value={outcome.noResponseReason ?? ''}
              onChange={(event) => {
                const value = event.target.value as NoResponseReason;
                setOutcome((prev) => ({
                  ...prev,
                  noResponseReason: value,
                  otherReasonNote: value === NoResponseReason.OTHER ? prev.otherReasonNote : '',
                }));
              }}
              options={noResponseOptions}
            />

            {outcome.noResponseReason === NoResponseReason.OTHER && (
              <AppTextField
                label="Other Reason"
                multiline
                minRows={3}
                placeholder="Describe the reason (min 10 chars)..."
                value={outcome.otherReasonNote}
                onChange={(event) => {
                  setOutcome((prev) => ({ ...prev, otherReasonNote: event.target.value }));
                }}
                helperText="At least 10 characters"
              />
            )}
          </Stack>
        )}

        {step === 2 && outcome.didRespond && (
          <AppRadioGroup
            label="Does the business exist as listed?"
            value={outcome.businessExistence ?? ''}
            onChange={(event) => {
              const value = event.target.value as BusinessExistence;
              setOutcome((prev) => ({
                ...prev,
                businessExistence: value,
                wrongNote: '',
                activityMatch: null,
                interest: '',
                leadScore: null,
                note: '',
              }));
            }}
            options={businessExistenceOptions}
          />
        )}

        {step === 3 && outcome.businessExistence !== BusinessExistence.EXISTS && (
          <Stack spacing={2}>
            <AppAlert severity="warning" icon={<WarningAmberOutlined fontSize="small" />}>
              Describe why this record is incorrect (minimum 10 characters).
            </AppAlert>
            <AppTextField
              label="Issue Details"
              multiline
              minRows={4}
              placeholder="Explain what is wrong with this business information..."
              value={outcome.wrongNote}
              onChange={(event) => {
                setOutcome((prev) => ({ ...prev, wrongNote: event.target.value }));
              }}
            />
          </Stack>
        )}

        {step === 3 && outcome.businessExistence === BusinessExistence.EXISTS && (
          <AppRadioGroup
            label="Does the activity match?"
            row
            value={outcome.activityMatch ?? ''}
            onChange={(event) => {
              const value = event.target.value as ActivityMatch;
              setOutcome((prev) => ({
                ...prev,
                activityMatch: value,
                interest: '',
                leadScore: null,
              }));
            }}
            options={activityOptions}
          />
        )}

        {step === 4 && (
          <Stack spacing={2}>
            {outcome.activityMatch === ActivityMatch.SAME_ACTIVITY && (
              <AppSelect
                label="Interest Level"
                value={outcome.interest}
                onChange={(event) => {
                  setOutcome((prev) => ({ ...prev, interest: event.target.value as string }));
                }}
                options={INTEREST_OPTIONS}
                emptyText="Select interest level"
              />
            )}

            <AppTextField
              label="Lead Score"
              type="number"
              value={outcome.leadScore ?? ''}
              onChange={(event) => {
                const raw = event.target.value;
                if (!raw) {
                  setOutcome((prev) => ({ ...prev, leadScore: null }));
                  return;
                }

                const parsed = Number(raw);
                if (Number.isNaN(parsed)) return;

                setOutcome((prev) => ({
                  ...prev,
                  leadScore: Math.max(1, Math.min(10, parsed)),
                }));
              }}
              inputProps={{ min: 1, max: 10 }}
              helperText="Choose a score between 1 and 10"
            />
          </Stack>
        )}

        {step === 5 && (
          <AppTextField
            label="Additional Notes"
            multiline
            minRows={4}
            placeholder="Any additional notes..."
            value={outcome.note}
            onChange={(event) => {
              setOutcome((prev) => ({ ...prev, note: event.target.value }));
            }}
          />
        )}

        {error && <AppAlert severity="error">{error}</AppAlert>}

        <Stack direction="row" justifyContent="space-between" spacing={1.5} sx={{ pt: 1 }}>
          <AppButton
            variant="outlined"
            color="inherit"
            onClick={() => setStep((current) => current - 1)}
            disabled={step <= 1}
            leftIcon={<ArrowBackRounded fontSize="small" />}
          >
            Back
          </AppButton>

          {isLastStep() ? (
            <AppButton
              variant="contained"
              onClick={handleSubmit}
              disabled={!canProceed()}
              loading={logCall.isPending}
              loadingText="Submitting..."
              leftIcon={<CheckCircleOutline fontSize="small" />}
            >
              Submit
            </AppButton>
          ) : (
            <AppButton
              variant="contained"
              onClick={() => setStep((current) => current + 1)}
              disabled={!canProceed()}
              rightIcon={<ArrowForwardRounded fontSize="small" />}
            >
              Next
            </AppButton>
          )}
        </Stack>
      </Stack>
    </AppDialog>
  );
}