import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import CallLog from '@/models/CallLog';
import Business from '@/models/Business';
import Session from '@/models/Session';
import User from '@/models/User';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { callLogSchema } from '@/lib/validators/callLog';
import { createAuditLog } from '@/lib/audit';
import { createNotification } from '@/lib/notifications';
import { genCallId } from '@/lib/utils/idGen';
import { AuditAction, TargetType, BusinessStatus, NotificationType, Role } from '@/types';

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  await connectDB();
  const page = Number(req.nextUrl.searchParams.get('page') || '1');
  const limit = Number(req.nextUrl.searchParams.get('limit') || '20');
  const businessId = req.nextUrl.searchParams.get('businessId');
  const calledBy = req.nextUrl.searchParams.get('calledBy');
  const sessionId = req.nextUrl.searchParams.get('sessionId');
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (businessId) filter.businessId = businessId;
  if (calledBy) filter.calledBy = calledBy;
  if (sessionId) filter.sessionId = sessionId;

  const [callLogs, total] = await Promise.all([
    CallLog.find(filter)
      .populate('calledBy', 'fullName userId role')
      .populate('businessId', 'businessName bizId phoneNumber')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    CallLog.countDocuments(filter),
  ]);

  return paginatedResponse(callLogs, total, page, limit);
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const body = await req.json();
  const parsed = callLogSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    parsed.error.errors.forEach(e => { fieldErrors[e.path.join('.')] = e.message; });
    return errorResponse('VALIDATION_ERROR', 'Invalid call log data', 400, fieldErrors);
  }

  await connectDB();

  const business = await Business.findById(parsed.data.businessId);
  if (!business) {
    return errorResponse('NOT_FOUND', 'Business not found', 404);
  }

  // Find or create active session
  let activeSession = await Session.findOne({ userId: user!.id, isPresent: true });
  if (!activeSession) {
    activeSession = await Session.create({
      userId: user!.id,
      startedAt: new Date(),
      lastActionAt: new Date(),
      isPresent: true,
    });
    await User.findByIdAndUpdate(user!.id, {
      $set: { isPresent: true, currentSessionId: activeSession._id, lastActionAt: new Date() },
    });
  }

  // Create call log
  const callLog = await CallLog.create({
    callId: genCallId(),
    businessId: business._id,
    calledBy: user!.id,
    sessionId: activeSession._id,
    outcome: parsed.data.outcome,
  });

  // Update business treatment status and status
  const businessUpdates: Record<string, unknown> = {
    treatmentStatus: {
      didRespond: parsed.data.outcome.didRespond,
      noResponseReason: parsed.data.outcome.noResponseReason,
      businessExistence: parsed.data.outcome.businessExistence,
      activityMatch: parsed.data.outcome.activityMatch,
      interest: parsed.data.outcome.interest,
      leadScore: parsed.data.outcome.leadScore,
    },
    lastCallAt: new Date(),
  };

  if (parsed.data.outcome.leadScore) {
    businessUpdates.leadScore = parsed.data.outcome.leadScore;
  }

  // Status transition: UNTREATED -> IN_PROGRESS on first call
  if (business.status === BusinessStatus.UNTREATED) {
    businessUpdates.status = BusinessStatus.IN_PROGRESS;
  }

  await Business.findByIdAndUpdate(business._id, { $set: businessUpdates });

  // Increment session counters
  await Session.findByIdAndUpdate(activeSession._id, {
    $inc: { callsLogged: 1 },
    $addToSet: { recordsTreated: business._id },
    $set: { lastActionAt: new Date() },
  });

  // Update user lastActionAt
  await User.findByIdAndUpdate(user!.id, { $set: { lastActionAt: new Date() } });

  // Audit log
  await createAuditLog({
    actorId: user!.id,
    action: AuditAction.CALL_LOG,
    targetType: TargetType.CALL_LOG,
    targetId: callLog.callId,
    payload: { businessId: business.bizId, outcome: parsed.data.outcome },
  });

  // Notify admins about call log submission
  const adminUsers = await User.find({ role: Role.ADMIN, isActive: true }).select('_id').lean();
  const adminIds = adminUsers.map((a) => a._id.toString());
  await Promise.all(
    adminIds.map((adminId) =>
      createNotification({
        userId: adminId,
        type: NotificationType.CALL_LOG_SUBMITTED,
        title: 'Call log submitted',
        body: `A call was logged for ${business.businessName}.`,
        metadata: { businessId: business._id.toString(), callLogId: callLog.callId, calledBy: user!.id },
      })
    )
  );

  return successResponse(callLog, undefined, 201);
}
