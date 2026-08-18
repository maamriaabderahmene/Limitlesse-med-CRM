import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import SurveyResponse from '@/models/SurveyResponse';
import Client from '@/models/Client';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { Role } from '@/types';
import { normalizePhone } from '@/lib/utils/phone';

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;

  await connectDB();

  const { clientId } = await req.json();
  if (!clientId) {
    return errorResponse('VALIDATION_ERROR', 'clientId is required', 400);
  }

  const response = await SurveyResponse.findOne({ responseId: params.id });
  if (!response) {
    return errorResponse('NOT_FOUND', 'Survey response not found', 404);
  }

  const client = await Client.findById(clientId);
  if (!client) {
    return errorResponse('NOT_FOUND', 'Client not found', 404);
  }

  // Assign the client to this response
  response.clientId = client._id;
  await response.save();

  // If the response has a phone number and the client doesn't have it,
  // add it to the client's phoneNumbers array
  if (response.respondentPhone) {
    const normalizedPhone = normalizePhone(response.respondentPhone);
    const alreadyHas = client.phoneNumbers.some(
      (p: string) => normalizePhone(p) === normalizedPhone
    );
    if (!alreadyHas) {
      client.phoneNumbers.push(normalizedPhone);
      await client.save();
    }
  }

  // Also update all other unassigned responses with the same phone number
  if (response.respondentPhone) {
    await SurveyResponse.updateMany(
      {
        respondentPhone: normalizePhone(response.respondentPhone),
        clientId: null,
        _id: { $ne: response._id },
      },
      { $set: { clientId: client._id } }
    );
  }

  return successResponse({ assigned: true, clientId: client._id });
}
