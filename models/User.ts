import mongoose, { Schema, Document, Model } from 'mongoose';
import { Role } from '@/types';

export interface IUserDocument extends Document {
  userId: string;
  username: string;
  email: string;
  password: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  wilayaScope: string[];
  isPresent: boolean;
  currentSessionId: mongoose.Types.ObjectId | null;
  lastActionAt: Date | null;
  preferences: {
    theme?: 'light' | 'dark' | 'system';
    language?: 'en' | 'fr' | 'ar';
    timezone?: string;
    notifications?: {
      browser?: boolean;
      email?: boolean;
      taskAssigned?: boolean;
      statusChanged?: boolean;
      clientAssigned?: boolean;
      autoAbsent?: boolean;
      systemAlerts?: boolean;
    };
  };
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUserDocument>(
  {
    userId: { type: String, required: true, unique: true },
    username: { type: String, required: true, unique: true, minlength: 3, maxlength: 50 },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true, select: false },
    fullName: { type: String, required: true, minlength: 2, maxlength: 100 },
    role: { type: String, required: true, enum: Object.values(Role) },
    isActive: { type: Boolean, required: true, default: true },
    wilayaScope: { type: [String], default: [] },
    isPresent: { type: Boolean, required: true, default: false },
    currentSessionId: { type: Schema.Types.ObjectId, ref: 'Session', default: null },
    lastActionAt: { type: Date, default: null },
    preferences: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

UserSchema.index({ role: 1, isActive: 1 });

const User: Model<IUserDocument> = mongoose.models.User || mongoose.model<IUserDocument>('User', UserSchema);
export default User;
