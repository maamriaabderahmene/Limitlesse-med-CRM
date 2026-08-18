import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/utils/roleGuard';
import { addClient, removeClient } from '@/lib/whatsapp/sse';
import { getRecentEvents } from '@/lib/whatsapp/event-store';

export async function GET(req: NextRequest) {
  const { error } = await requireAuth();
  if (error) return error;

  const since = req.nextUrl.searchParams.get('since') || undefined;

  const encoder = new TextEncoder();
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      addClient(controller);

      try {
        const recent = await getRecentEvents(since);
        for (const evt of recent) {
          try {
            controller.enqueue(
              encoder.encode(`event: ${evt.eventType}\ndata: ${JSON.stringify(evt.data)}\n\n`)
            );
          } catch {
            break;
          }
        }
      } catch {
        // best-effort replay of stored events
      }

      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': heartbeat\n\n'));
        } catch {
          if (heartbeat) clearInterval(heartbeat);
        }
      }, 25000);

      req.signal.addEventListener('abort', () => {
        if (heartbeat) clearInterval(heartbeat);
        removeClient(controller);
      });
    },
    cancel() {
      if (heartbeat) clearInterval(heartbeat);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
