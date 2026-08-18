import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import Session from '@/models/Session';
import User from '@/models/User';
import { errorResponse, successResponse } from '@/lib/utils/apiResponse';
import { createAuditLog } from '@/lib/audit';
import { createNotification } from '@/lib/notifications';
import { AuditAction, TargetType, NotificationType } from '@/types';

export async function POST(req: NextRequest) {
  const cronSecret = req.headers.get('x-cron-secret');
  if (cronSecret !== process.env.CRON_SECRET) {
    return errorResponse('UNAUTHORIZED', 'Invalid cron secret', 401);
  }

  await connectDB();

  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

  // Find stale sessions
  const staleSessions = await Session.find({
    isPresent: true,
    lastActionAt: { $lt: tenMinutesAgo },
  });

  let endedCount = 0;

  for (const session of staleSessions) {
    await Session.findByIdAndUpdate(session._id, {
      $set: { isPresent: false, endedAt: new Date(), autoEnded: true },
    });

    await User.findByIdAndUpdate(session.userId, {
      $set: { isPresent: false, currentSessionId: null },
    });

    await createAuditLog({
      actorId: session.userId.toString(),
      action: AuditAction.SESSION_END,
      targetType: TargetType.SESSION,
      targetId: session._id.toString(),
      payload: { autoEnded: true, reason: 'inactivity' },
    });

    await createNotification({
      userId: session.userId.toString(),
      type: NotificationType.SESSION_AUTO_ENDED,
      title: 'Session ended due to inactivity',
      body: 'Your session was automatically closed after 10 minutes of inactivity.',
      metadata: { sessionId: session._id.toString(), endedAt: new Date() },
    });

    endedCount++;
  }

  return successResponse({ endedSessions: endedCount });
}
