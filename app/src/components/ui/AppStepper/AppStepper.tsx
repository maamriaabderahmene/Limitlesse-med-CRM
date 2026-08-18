'use client';

import { ReactNode, useState } from 'react';
import {
  Stepper,
  StepperProps as MuiStepperProps,
  Step,
  StepLabel,
  StepContent,
  StepButton,
  Box,
  Button,
  Typography,
} from '@mui/material';

export interface StepItem {
  label: string;
  description?: string;
  content?: ReactNode;
  optional?: boolean;
  completed?: boolean;
  disabled?: boolean;
}

export interface AppStepperProps extends Omit<MuiStepperProps, 'children'> {
  /** Step items */
  steps: StepItem[];
  /** Callback when all steps complete */
  onComplete?: () => void;
  /** Callback when step changes */
  onStepChange?: (step: number) => void;
  /** Show Back/Next buttons */
  showNavigation?: boolean;
  /** No step content expansion */
  compact?: boolean;
  /** Allow clicking on step headers */
  nonLinear?: boolean;
}

/**
 * Wizard/multi-step form container.
 * @example
 * <AppStepper
 *   steps={[
 *     { label: 'Account', content: <AccountForm /> },
 *     { label: 'Profile', content: <ProfileForm /> },
 *     { label: 'Confirm', content: <ConfirmForm /> }
 *   ]}
 *   onComplete={handleSubmit}
 * />
 */
export function AppStepper({
  steps,
  onComplete,
  onStepChange,
  showNavigation = true,
  compact = false,
  nonLinear = false,
  activeStep: controlledActiveStep,
  ...props
}: AppStepperProps) {
  const [internalActiveStep, setInternalActiveStep] = useState(0);

  const activeStep = controlledActiveStep ?? internalActiveStep;

  const handleNext = () => {
    const newStep = activeStep + 1;
    if (newStep < steps.length) {
      setInternalActiveStep(newStep);
      onStepChange?.(newStep);
    } else {
      onComplete?.();
    }
  };

  const handleBack = () => {
    const newStep = activeStep - 1;
    if (newStep >= 0) {
      setInternalActiveStep(newStep);
      onStepChange?.(newStep);
    }
  };

  const handleStepClick = (step: number) => {
    if (nonLinear && !steps[step].disabled) {
      setInternalActiveStep(step);
      onStepChange?.(step);
    }
  };

  const isLastStep = activeStep === steps.length - 1;

  return (
    <Box>
      <Stepper activeStep={activeStep} {...props}>
        {steps.map((step, index) => {
          const stepProps: { completed?: boolean } = {};
          if (step.completed !== undefined) {
            stepProps.completed = step.completed;
          }

          return (
            <Step key={step.label} {...stepProps}>
              {compact ? (
                <StepButton onClick={() => handleStepClick(index)}>
                  {step.label}
                </StepButton>
              ) : (
                <StepLabel
                  optional={
                    step.optional ? (
                      <Typography variant="caption" color="text.secondary">
                        Optional
                      </Typography>
                    ) : undefined
                  }
                >
                  {step.label}
                </StepLabel>
              )}
              {!compact && step.content && (
                <StepContent>
                  <Box sx={{ mt: 2, mb: 1 }}>{step.content}</Box>
                  {showNavigation && (
                    <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
                      <Button
                        disabled={activeStep === 0}
                        onClick={handleBack}
                        sx={{ color: 'text.secondary' }}
                      >
                        Back
                      </Button>
                      <Button
                        variant="contained"
                        onClick={handleNext}
                        disabled={step.disabled}
                      >
                        {isLastStep ? 'Finish' : 'Next'}
                      </Button>
                    </Box>
                  )}
                </StepContent>
              )}
            </Step>
          );
        })}
      </Stepper>
      {compact && showNavigation && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 2 }}>
          <Button disabled={activeStep === 0} onClick={handleBack}>
            Back
          </Button>
          <Button variant="contained" onClick={handleNext}>
            {isLastStep ? 'Finish' : 'Next'}
          </Button>
        </Box>
      )}
    </Box>
  );
}