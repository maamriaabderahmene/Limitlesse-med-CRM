import { persistEvent } from './event-store';

const clients = new Set<ReadableStreamDefaultController>();

export function addClient(controller: ReadableStreamDefaultController) {
  clients.add(controller);
}

export function removeClient(controller: ReadableStreamDefaultController) {
  clients.delete(controller);
}

export async function broadcastEvent(event: string, data: unknown) {
  const encoded = new TextEncoder().encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  for (const c of Array.from(clients)) {
    try {
      c.enqueue(encoded);
    } catch {
      clients.delete(c);
    }
  }
  if (typeof data === 'object' && data !== null) {
    await persistEvent(event, data as Record<string, unknown>);
  }
}
