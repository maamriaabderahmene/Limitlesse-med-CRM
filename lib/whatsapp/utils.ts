import connectDB from '@/lib/db';
import AgentWhatsAppSession from '@/models/AgentWhatsAppSession';

export async function getValidSession(agentId: string) {
  await connectDB();
  const session = await AgentWhatsAppSession.findOne({ agentId }).lean();
  if (!session) {
    throw new Error('No WhatsApp session found');
  }
  return {
    _id: session._id.toString(),
    agentId: session.agentId.toString(),
    openwaSessionId: session.openwaSessionId,
    name: session.name,
    phoneNumber: session.phoneNumber,
    pushName: session.pushName,
    status: session.status,
  };
}

export { normalizePhone } from './message-utils';
