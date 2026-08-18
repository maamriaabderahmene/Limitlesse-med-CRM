import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Session from '@/models/Session';
import User from '@/models/User';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { createAuditLog } from '@/lib/audit';
import { AuditAction, TargetType } from '@/types';

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const body = await req.json();
  const { action } = body; // 'CLOCK_IN' or 'CLOCK_OUT'

  await connectDB();

  if (action === 'CLOCK_IN') {
    // End any existing active session
    await Session.updateMany(
      { userId: user!.id, isPresent: true },
      { $set: { isPresent: false, endedAt: new Date(), autoEnded: false } }
    );

    // Create new session
    const session = await Session.create({
      userId: user!.id,
      startedAt: new Date(),
      lastActionAt: new Date(),
      isPresent: true,
    });

    await User.findByIdAndUpdate(user!.id, {
      $set: { isPresent: true, currentSessionId: session._id, lastActionAt: new Date() },
    });

    await createAuditLog({
      actorId: user!.id,
      action: AuditAction.SESSION_START,
      targetType: TargetType.SESSION,
      targetId: session._id.toString(),
    });

    return successResponse({
      sessionId: session._id,
      startedAt: session.startedAt,
      isPresent: true,
    });
  }

  if (action === 'CLOCK_OUT') {
    const session = await Session.findOneAndUpdate(
      { userId: user!.id, isPresent: true },
      { $set: { isPresent: false, endedAt: new Date(), autoEnded: false } },
      { new: true }
    );

    await User.findByIdAndUpdate(user!.id, {
      $set: { isPresent: false, currentSessionId: null },
    });

    if (session) {
      await createAuditLog({
        actorId: user!.id,
        action: AuditAction.SESSION_END,
        targetType: TargetType.SESSION,
        targetId: session._id.toString(),
        payload: { autoEnded: false },
      });
    }

    return successResponse({ isPresent: false });
  }

  return errorResponse('VALIDATION_ERROR', 'Action must be CLOCK_IN or CLOCK_OUT', 400);
}
