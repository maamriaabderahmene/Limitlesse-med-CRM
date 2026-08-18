import { openwa } from '@/lib/services/openwa.client';

export async function rotateApiKey(name: string, role: string) {
  try {
    const createResult = await openwa.post<{ id: string; key: string; name: string; role: string }>('/api-keys', {
      name,
      role,
    });

    const newKey = createResult.key;
    const newKeyId = createResult.id;

    const validateResult = await openwa.post<{ valid: boolean }>(`/api-keys/${newKeyId}/validate`);

    if (!validateResult.valid) {
      throw new Error('Newly created API key failed validation');
    }

    return {
      success: true,
      keyId: newKeyId,
      key: newKey,
      name: createResult.name,
      role: createResult.role,
      validated: validateResult.valid,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[api-key-rotation] Error:', err);
    throw new Error(`API key rotation failed: ${message}`);
  }
}

export async function revokeOldApiKey(oldKeyId: string) {
  try {
    await openwa.delete(`/api-keys/${oldKeyId}`);
    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[api-key-rotation] Revoke failed:', err);
    throw new Error(`Failed to revoke old API key: ${message}`);
  }
}
