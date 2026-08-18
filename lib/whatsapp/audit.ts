import mongoose, { Schema, Document, Model } from 'mongoose';
import { connectDB } from '@/lib/db';

export type AuditStatus = 'success' | 'error';

export interface AuditActionInput {
  actor: string;
  action: string;
  status: AuditStatus;
  request?: unknown;
  response?: unknown;
  latencyMs?: number;
}

export interface IAuditLogDocument extends Document {
  actor: string;
  action: string;
  status: AuditStatus;
  request: unknown;
  response: unknown;
  latencyMs: number;
  createdAt: Date;
  updatedAt: Date;
}

const WhatsAppAuditLogSchema = new Schema<IAuditLogDocument>(
  {
    actor: { type: String, required: true },
    action: { type: String, required: true },
    status: { type: String, enum: ['success', 'error'], required: true },
    request: { type: Schema.Types.Mixed, default: null },
    response: { type: Schema.Types.Mixed, default: null },
    latencyMs: { type: Number, default: 0 },
  },
  { timestamps: true }
);

WhatsAppAuditLogSchema.index({ action: 1, createdAt: -1 });
WhatsAppAuditLogSchema.index({ actor: 1, createdAt: -1 });

const WhatsAppAuditLog: Model<IAuditLogDocument> =
  mongoose.models.WhatsAppAuditLog ||
  mongoose.model<IAuditLogDocument>('WhatsAppAuditLog', WhatsAppAuditLogSchema, 'audit_logs');

export async function auditAction(input: AuditActionInput): Promise<void> {
  try {
    await connectDB();
    await WhatsAppAuditLog.create({
      actor: input.actor,
      action: input.action,
      status: input.status,
      request: input.request ?? null,
      response: input.response ?? null,
      latencyMs: input.latencyMs ?? 0,
    });
  } catch (err) {
    console.error('[audit] failed to write audit log', err);
  }
}

export default auditAction;
