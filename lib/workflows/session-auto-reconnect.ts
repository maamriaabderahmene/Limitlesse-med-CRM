import connectDB from '@/lib/db';
import { SessionService } from '@/lib/services/openwa.sessions';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';
import { WhatsAppSessionStatus } from '@/types';

function isRetryableReason(reason?: string): boolean {
  if (!reason) return true;
  const nonRetryable = ['session_deleted', 'account_banned', 'invalid_credentials', 'rate_limited'];
  return !nonRetryable.some((nr) => reason.toLowerCase().includes(nr));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function autoReconnectSession(sessionId: string, maxRetries = 3) {
  try {
    await connectDB();

    const session = await AgentWhatsAppSession.findOne({ openwaSessionId: sessionId }).lean();
    if (!session) throw new Error(`Session not found in DB: ${sessionId}`);

    const liveStatus = await SessionService.get(sessionId);

    if (!isRetryableReason(liveStatus.lastError)) {
      await AgentWhatsAppSession.updateOne(
        { _id: session._id },
        { $set: { status: WhatsAppSessionStatus.ERROR } }
      );
      return {
        success: false,
        reason: `Non-retryable error: ${liveStatus.lastError}`,
      };
    }

    let lastError: string | undefined;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const backoffMs = Math.min(1000 * Math.pow(2, attempt - 1) + Math.random() * 1000, 30000);
        console.log(`[autoReconnect] Attempt ${attempt}/${maxRetries} for ${sessionId} (backoff: ${Math.round(backoffMs)}ms)`);

        await sleep(backoffMs);

        await SessionService.start(sessionId);

        const updated = await SessionService.get(sessionId);
        if (updated.status === 'connected') {
          await AgentWhatsAppSession.updateOne(
            { _id: session._id },
            {
              $set: {
                status: WhatsAppSessionStatus.CONNECTED,
                connectedAt: new Date(),
                lastActiveAt: new Date(),
              },
            }
          );

          return { success: true, attempts: attempt };
        }
      } catch (attemptErr) {
        lastError = attemptErr instanceof Error ? attemptErr.message : 'Unknown error';
        console.warn(`[autoReconnect] Attempt ${attempt} failed:`, lastError);
      }
    }

    await AgentWhatsAppSession.updateOne(
      { _id: session._id },
      { $set: { status: WhatsAppSessionStatus.ERROR } }
    );

    console.error(`[autoReconnect] All ${maxRetries} attempts failed for ${sessionId}: ${lastError}`);

    return {
      success: false,
      reason: lastError || 'Max retries exceeded',
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[session-auto-reconnect] Error:', err);
    return { success: false, reason: message };
  }
}
