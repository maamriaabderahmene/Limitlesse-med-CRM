import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import WhatsAppWebhook from '@/models/WhatsAppWebhook';
import { requireAuth } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse } from '@/lib/utils/apiResponse';
import { env } from '@/lib/whatsapp/env';

function isSelfHostedWebhook(url: string): boolean {
  try {
    const target = new URL(url);
    const candidates = [
      env.webhookUrl,
      process.env.NEXT_PUBLIC_API_URL,
      process.env.NEXT_PUBLIC_BASE_URL,
    ].filter((c): c is string => Boolean(c));
    return candidates.some((c) => {
      try {
        return new URL(c.replace(/\/+$/, '')).host === target.host;
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string; id: string }> }
) {
  const { error } = await requireAuth();
  if (error) return error;

  try {
    await connectDB();
    const { id } = await params;
    const webhook = await WhatsAppWebhook.findById(id).lean();
    if (!webhook) return errorResponse('NOT_FOUND', 'Webhook not found', 404);

    // Send a test payload to the webhook URL
    const testPayload = {
      event: 'webhook.test',
      data: {
        message: 'This is a test webhook from Limitlesse Med CRM',
        timestamp: new Date().toISOString(),
        webhookId: webhook._id,
      },
    };

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'User-Agent': 'Limitlesse-Med-CRM-Webhook/1.0',
      };

      // Sign with the global signing secret when the destination is our own
      // receiver (it verifies against WEBHOOK_SIGNING_SECRET). For external
      // destinations, sign with the per-webhook secret the consumer expects.
      const selfHosted = isSelfHostedWebhook(webhook.url);
      const signingSecret = selfHosted ? env.webhookSigningSecret : webhook.secret;
      if (signingSecret) {
        const crypto = await import('crypto');
        const sig = crypto
          .createHmac('sha256', signingSecret)
          .update(JSON.stringify(testPayload))
          .digest('hex');
        headers['X-Webhook-Signature'] = sig;
      }

      // Add any custom headers stored on the webhook
      if (webhook.headers && typeof webhook.headers === 'object') {
        const customHeaders = webhook.headers instanceof Map
          ? Object.fromEntries(webhook.headers)
          : webhook.headers as Record<string, string>;
        Object.assign(headers, customHeaders);
      }

      const response = await fetch(webhook.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(testPayload),
        signal: AbortSignal.timeout(10000), // 10s timeout
      });

      if (response.ok) {
        // Update lastTriggered on success
        await WhatsAppWebhook.findByIdAndUpdate(id, {
          $set: { lastTriggered: new Date() },
        });
        return successResponse({ 
          message: `Test webhook sent successfully (${response.status})`,
          status: response.status,
        });
      } else {
        // Update failure info
        await WhatsAppWebhook.findByIdAndUpdate(id, {
          $set: { lastFailedCode: String(response.status), lastTriggered: new Date() },
          $inc: { failCount: 1 },
        });
        return errorResponse(
          'WEBHOOK_TEST_FAILED',
          `Webhook test failed: Status ${response.status}`,
          400
        );
      }
    } catch (fetchErr) {
      await WhatsAppWebhook.findByIdAndUpdate(id, {
        $set: { lastFailedCode: 'NETWORK_ERROR', lastTriggered: new Date() },
        $inc: { failCount: 1 },
      });
      return errorResponse(
        'WEBHOOK_TEST_FAILED',
        `Webhook test failed: ${fetchErr instanceof Error ? fetchErr.message : 'Network error'}`,
        400
      );
    }
  } catch {
    return errorResponse('INTERNAL', 'Failed to test webhook', 500);
  }
}
