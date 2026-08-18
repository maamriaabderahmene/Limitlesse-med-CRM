import mongoose, { Schema, Document, Model } from 'mongoose';
import { AuditAction, TargetType } from '@/types';

export interface IAuditLogDocument extends Document {
  actorId: mongoose.Types.ObjectId;
  action: AuditAction;
  targetType: TargetType;
  targetId: string;
  payload: Record<string, unknown>;
  ip: string;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLogDocument>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true, enum: Object.values(AuditAction) },
    targetType: { type: String, required: true, enum: Object.values(TargetType) },
    targetId: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, default: {} },
    ip: { type: String, default: '' },
  },
  { timestamps: true }
);

AuditLogSchema.index({ createdAt: 1 });
AuditLogSchema.index({ actorId: 1, action: 1 });
AuditLogSchema.index({ targetType: 1, targetId: 1 });

// Immutable: remove update and delete methods
AuditLogSchema.static('findOneAndUpdate', function () {
  throw new Error('AuditLog is immutable');
});
AuditLogSchema.static('updateOne', function () {
  throw new Error('AuditLog is immutable');
});
AuditLogSchema.static('updateMany', function () {
  throw new Error('AuditLog is immutable');
});
AuditLogSchema.static('findOneAndDelete', function () {
  throw new Error('AuditLog is immutable');
});
AuditLogSchema.static('deleteOne', function () {
  throw new Error('AuditLog is immutable');
});
AuditLogSchema.static('deleteMany', function () {
  throw new Error('AuditLog is immutable');
});

const AuditLog: Model<IAuditLogDocument> = mongoose.models.AuditLog || mongoose.model<IAuditLogDocument>('AuditLog', AuditLogSchema);
export default AuditLog;
