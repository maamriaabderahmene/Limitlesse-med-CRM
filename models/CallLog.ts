import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ICallLogDocument extends Document {
  callId: string;
  businessId: mongoose.Types.ObjectId;
  calledBy: mongoose.Types.ObjectId;
  sessionId: mongoose.Types.ObjectId;
  outcome: {
    didRespond: boolean;
    noResponseReason?: string | null;
    otherReasonNote?: string | null;
    businessExistence?: string | null;
    wrongNote?: string | null;
    activityMatch?: string | null;
    interest?: string | null;
    leadScore?: number | null;
    note?: string | null;
  };
  createdAt: Date;
}

const OutcomeSchema = new Schema(
  {
    didRespond: { type: Boolean, required: true },
    noResponseReason: { type: String, default: null },
    otherReasonNote: { type: String, default: null },
    businessExistence: { type: String, default: null },
    wrongNote: { type: String, default: null },
    activityMatch: { type: String, default: null },
    interest: { type: String, default: null },
    leadScore: { type: Number, default: null, min: 1, max: 10 },
    note: { type: String, default: null, maxlength: 2000 },
  },
  { _id: false }
);

const CallLogSchema = new Schema<ICallLogDocument>(
  {
    callId: { type: String, required: true, unique: true },
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    calledBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    sessionId: { type: Schema.Types.ObjectId, ref: 'Session', required: true },
    outcome: { type: OutcomeSchema, required: true },
  },
  { timestamps: true }
);

CallLogSchema.index({ businessId: 1, createdAt: 1 });
CallLogSchema.index({ calledBy: 1, sessionId: 1 });
CallLogSchema.index({ calledBy: 1, createdAt: 1 });

const CallLog: Model<ICallLogDocument> = mongoose.models.CallLog || mongoose.model<ICallLogDocument>('CallLog', CallLogSchema);
export default CallLog;
