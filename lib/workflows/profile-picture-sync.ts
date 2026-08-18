import connectDB from '@/lib/db';
import { ContactService } from '@/lib/services/openwa.contacts';
import WhatsAppContact from '@/models/WhatsAppContact';

export async function syncProfilePicture(sessionId: string, contactId: string) {
  try {
    await connectDB();

    const contact = await WhatsAppContact.findOne({
      $or: [{ openwaId: contactId }, { _id: contactId }],
    }).lean();

    if (contact?.profilePicUrl) {
      return { success: true, cached: true, profilePicUrl: contact.profilePicUrl };
    }

    const profileResult = await ContactService.getProfilePicture(sessionId, contactId);
    const profilePicUrl = (profileResult as { url?: string; data?: string })?.url || '';

    if (profilePicUrl) {
      await WhatsAppContact.updateOne(
        { $or: [{ openwaId: contactId }, { _id: contactId }] },
        { $set: { profilePicUrl } }
      );
    }

    return { success: true, cached: false, profilePicUrl };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[profile-picture-sync] Error:', err);
    return { success: false, error: message };
  }
}
