import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ISessionDocument extends Document {
  userId: mongoose.Types.ObjectId;
  startedAt: Date;
  endedAt: Date | null;
  autoEnded: boolean;
  callsLogged: number;
  recordsTreated: mongoose.Types.ObjectId[];
  lastActionAt: Date;
  isPresent: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SessionSchema = new Schema<ISessionDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    startedAt: { type: Date, required: true, default: Date.now },
    endedAt: { type: Date, default: null },
    autoEnded: { type: Boolean, default: false },
    callsLogged: { type: Number, required: true, default: 0 },
    recordsTreated: [{ type: Schema.Types.ObjectId, ref: 'Business' }],
    lastActionAt: { type: Date, required: true, default: Date.now },
    isPresent: { type: Boolean, required: true, default: true },
  },
  { timestamps: true }
);

SessionSchema.index({ userId: 1, isPresent: 1 });
SessionSchema.index({ lastActionAt: 1 });
SessionSchema.index({ userId: 1, startedAt: 1 });

const Session: Model<ISessionDocument> = mongoose.models.Session || mongoose.model<ISessionDocument>('Session', SessionSchema);
export default Session;
