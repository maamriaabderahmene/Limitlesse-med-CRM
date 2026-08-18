import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Survey from '@/models/Survey';
import SurveyType from '@/models/SurveyType';
import SurveyResponse from '@/models/SurveyResponse';
import Client from '@/models/Client';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { createAuditLog } from '@/lib/audit';
import { genResponseId } from '@/lib/utils/idGen';
import { AuditAction, TargetType, SurveyStatus } from '@/types';
import { rateLimit } from '@/lib/rateLimit';
import { normalizePhone } from '@/lib/utils/phone';
import crypto from 'crypto';
import mongoose from 'mongoose';

export async function GET(_req: NextRequest, { params }: { params: { slug: string } }) {
  try {
    await connectDB();

    const survey = await Survey
      .findOne({ publicSlug: params.slug })
      .populate<{ surveyTypeId: typeof SurveyType }>('surveyTypeId')
      .lean();

    if (!survey) {
      return errorResponse('NOT_FOUND', 'Survey not found.', 404);
    }

    if (survey.status === 'DRAFT') {
      return errorResponse('NOT_FOUND', 'This survey has not been published yet.', 404);
    }

    if (survey.status === 'CLOSED') {
      return errorResponse('GONE', 'This survey is closed.', 410);
    }

    if (survey.status === 'EXPIRED') {
      return errorResponse('GONE', 'This survey has expired.', 410);
    }

    if (survey.expiresAt && new Date(survey.expiresAt) < new Date()) {
      return errorResponse('GONE', 'This survey has expired.', 410);
    }

    const existingResponse = await SurveyResponse.findOne({ surveyId: survey._id }).select('_id').lean();
    if (existingResponse) {
      return errorResponse('CONFLICT', 'This survey has already been answered.', 409);
    }

    const surveyType = survey.surveyTypeId as unknown as { title: string; description: string; questions: Array<{ questionId: string; label: string; type: string; required: boolean }>; steps: unknown[] } | null;
    if (!surveyType) {
      return errorResponse('INTERNAL', 'Survey type not found. This survey may be misconfigured.', 500);
    }
    return successResponse({
      surveyId:   survey._id,
      title:      surveyType.title,
      description: surveyType.description,
      questions:  surveyType.questions,
      steps:      surveyType.steps,
      status:     survey.status,
    });
  } catch (err) {
    console.error('[public/surveys] GET error:', err);
    return errorResponse('INTERNAL', 'Failed to load survey.', 500);
  }
}

export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0] ?? '127.0.0.1';
    const limited = await rateLimit(ip, 10, 60);
    if (limited) {
      return errorResponse('RATE_LIMITED', 'Too many submissions. Please wait a moment.', 429);
    }

    await connectDB();

    const survey = await Survey
      .findOne({ publicSlug: params.slug })
      .populate<{ surveyTypeId: typeof SurveyType }>('surveyTypeId');

    if (!survey) {
      return errorResponse('NOT_FOUND', 'Survey not found.', 404);
    }

    if (survey.status === 'CLOSED') {
      return errorResponse('GONE', 'This survey is closed.', 410);
    }

    if (survey.status === 'EXPIRED') {
      return errorResponse('GONE', 'This survey has expired.', 410);
    }

    if (survey.expiresAt && survey.expiresAt < new Date()) {
      survey.status = SurveyStatus.EXPIRED;
      await survey.save();
      return errorResponse('GONE', 'This survey has expired.', 410);
    }

    const existingResponse = await SurveyResponse.findOne({ surveyId: survey._id }).select('_id').lean();
    if (existingResponse) {
      return errorResponse('CONFLICT', 'This survey has already been answered.', 409);
    }

    const body = await req.json();
    const { answers } = body;

    if (!Array.isArray(answers) || answers.length === 0) {
      return errorResponse('VALIDATION_ERROR', 'Answers array is required.', 400);
    }

    const surveyType = survey.surveyTypeId as unknown as { title: string; description: string; questions: Array<{ questionId: string; label: string; type: string; required: boolean }>; steps: unknown[] } | null;
    if (!surveyType) {
      return errorResponse('INTERNAL', 'Survey type not found.', 500);
    }
    const requiredQuestions = surveyType.questions.filter((q: { required: boolean }) => q.required);
    const answeredIds = new Set(answers.map((a: { questionId: string }) => a.questionId));

    for (const q of requiredQuestions) {
      if (!answeredIds.has(q.questionId)) {
        return errorResponse(
          'VALIDATION_ERROR',
          `Question "${q.label}" is required.`,
          400
        );
      }
    }

    const userAgent = req.headers.get('user-agent') ?? '';

    // --- Phone-based client matching ---
    let respondentPhone = '';
    let matchedClientId: mongoose.Types.ObjectId | null = null;

    const phoneQuestion = surveyType.questions.find(
      (q) => q.type === 'PHONE'
    );

    if (phoneQuestion) {
      const phoneAnswer = answers.find(
        (a: { questionId: string; value: unknown }) => a.questionId === phoneQuestion.questionId
      );
      if (phoneAnswer?.value && typeof phoneAnswer.value === 'string') {
        respondentPhone = normalizePhone(phoneAnswer.value);

        if (respondentPhone) {
          const matchedClient = await Client.findOne({
            phoneNumbers: respondentPhone,
            isActive: true,
          }).select('_id').lean();

          if (matchedClient) {
            matchedClientId = matchedClient._id as mongoose.Types.ObjectId;
          }
        }
      }
    }

    const response = await SurveyResponse.create({
      responseId:      genResponseId(),
      surveyId:        survey._id,
      clientId:        matchedClientId,
      respondentPhone,
      answers,
      submittedAt: new Date(),
      ipAddress:   ip,
      userAgent,
      ipHash:      crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16),
      browser:     parseBrowser(userAgent),
      device:      parseDevice(userAgent),
      language:    req.headers.get('accept-language') ?? '',
    });

    await Survey.updateOne(
      { _id: survey._id },
      { $inc: { responsesCount: 1 } }
    );

    await createAuditLog({
      actorId:    survey.createdBy.toString(),
      action:     AuditAction.SURVEY_RESPONSE_SUBMIT,
      targetType: TargetType.SURVEY_RESPONSE,
      targetId:   response.responseId,
      payload:    { publicSlug: params.slug, surveyId: survey.surveyId },
    });

    return successResponse({ submitted: true, responseId: response.responseId }, undefined, 201);
  } catch (err) {
    console.error('[public/surveys] POST error:', err);
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to submit survey', 500);
  }
}

function parseBrowser(ua: string): string {
  if (ua.includes('Edg/') || ua.includes('Edge/')) return 'Edge';
  if (ua.includes('Chrome/'))  return 'Chrome';
  if (ua.includes('Firefox/')) return 'Firefox';
  if (ua.includes('Safari/'))  return 'Safari';
  return 'Other';
}

function parseDevice(ua: string): string {
  if (ua.includes('Mobile') || ua.includes('Android')) return 'Mobile';
  if (ua.includes('Tablet') || ua.includes('iPad'))    return 'Tablet';
  return 'Desktop';
}
