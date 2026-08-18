import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import connectDB from '@/lib/db';
import Client from '@/models/Client';
import Business from '@/models/Business';
import { AgentSessionService } from '@/lib/services/agent.session.service';
import { ContactService } from '@/lib/services/openwa.contacts';

function normalize(phone: string): string {
  return phone.replace(/\D/g, '');
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  try {
    const { phoneNumber, collection, documentId } = await req.json();

    if (!phoneNumber || !collection || !documentId) {
      return errorResponse('VALIDATION_ERROR', 'phoneNumber, collection, and documentId are required', 400);
    }

    if (!['client', 'business'].includes(collection)) {
      return errorResponse('VALIDATION_ERROR', 'collection must be "client" or "business"', 400);
    }

    await connectDB();

    const Model = collection === 'client' ? Client : Business;
    const doc = await (Model as typeof Client)
      .findById(documentId)
      .select('whatsappStatus whatsappVerifiedAt phoneNumbers')
      .lean();
    if (!doc) {
      return errorResponse('NOT_FOUND', `${collection} not found`, 404);
    }

    const rawStatus = doc.whatsappStatus as string | undefined;

    // Cache hit: verified → return immediately, no OpenWA call
    if (rawStatus === 'verified') {
      return successResponse({ status: 'verified', registered: true, cached: true });
    }

    // Cache miss: none or unknown → call OpenWA
    const session = await AgentSessionService.getLiveStatus(user!.id);
    if (!session || session.status !== 'connected') {
      return successResponse({ status: rawStatus || 'unknown', registered: false, reason: 'no_session' });
    }

    const owns = await AgentSessionService.validateOwnership(user!.id, session.openwaSessionId);
    if (!owns) {
      return successResponse({ status: rawStatus || 'unknown', registered: false, reason: 'session_mismatch' });
    }

    const cleanPhone = normalize(phoneNumber);
    if (cleanPhone.length < 7) {
      return successResponse({ status: 'none', registered: false, reason: 'invalid_phone' });
    }

    let registered = false;
    try {
      const result = await ContactService.checkWhatsApp(session.openwaSessionId, cleanPhone);
      registered = result?.registered === true;
    } catch {
      // OpenWA unreachable — return cached/unknown without updating DB
      return successResponse({ status: rawStatus || 'unknown', registered: false, reason: 'openwa_error' });
    }

    const newStatus = registered ? 'verified' : 'none';
    await (Model as typeof Client).findByIdAndUpdate(documentId, {
      $set: {
        whatsappStatus: newStatus,
        whatsappVerifiedAt: new Date(),
      },
    });

    return successResponse({ status: newStatus, registered, cached: false });
  } catch (err) {
    return errorResponse('INTERNAL', err instanceof Error ? err.message : 'Failed to check number', 500);
  }
}
