import mongoose, { Schema, Document, Model } from 'mongoose';
import { BusinessStatus, Role } from '@/types';
import { normalizePhone } from '@/lib/utils/phone';

export interface IBusinessDocument extends Document {
  bizId: string;
  businessName: string;
  phoneNumbers: string[];
  wilayaCode: string;
  district: string;
  fullAddress: string;
  categories: string[];
  googleRating: number | null;
  status: BusinessStatus;
  treatmentStatus: {
    didRespond?: boolean | null;
    noResponseReason?: string | null;
    businessExistence?: string | null;
    activityMatch?: string | null;
    interest?: string | null;
    leadScore?: number | null;
  };
  assignedTo: mongoose.Types.ObjectId | null;
  assignedRole: Role.CC | Role.COMMERCIAL | null;
  assignedAt: Date | null;
  assignedBy: mongoose.Types.ObjectId | null;
  treatedAt: Date | null;
  leadScore: number | null;
  lastCallAt: Date | null;
  importBatchId: mongoose.Types.ObjectId;
  whatsappStatus: 'verified' | 'none' | 'unknown';
  whatsappVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const TreatmentStatusSchema = new Schema(
  {
    didRespond: { type: Boolean, default: null },
    noResponseReason: { type: String, default: null },
    businessExistence: { type: String, default: null },
    activityMatch: { type: String, default: null },
    interest: { type: String, default: null },
    leadScore: { type: Number, default: null },
  },
  { _id: false }
);

const BusinessSchema = new Schema<IBusinessDocument>(
  {
    bizId: { type: String, required: true, unique: true },
    businessName: { type: String, required: true, minlength: 1, maxlength: 200 },
    phoneNumbers: {
      type: [String],
      required: true,
      validate: {
        validator: (arr: string[]) => arr.length >= 1,
        message: 'At least one phone number is required.',
      },
    },
    wilayaCode: { type: String, required: false, default: 'UNKNOWN' },
    district: { type: String, default: '' },
    fullAddress: { type: String, default: '' },
    categories: { type: [String], default: [] },
    googleRating: { type: Number, default: null, min: 1, max: 5 },
    status: { type: String, required: true, enum: Object.values(BusinessStatus), default: BusinessStatus.UNTREATED },
    treatmentStatus: { type: TreatmentStatusSchema, default: () => ({}) },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    assignedRole: { type: String, enum: [Role.CC, Role.COMMERCIAL, null], default: null },
    assignedAt: { type: Date, default: null },
    assignedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    treatedAt: { type: Date, default: null },
    leadScore: { type: Number, default: null, min: 1, max: 10 },
    lastCallAt: { type: Date, default: null },
    importBatchId: { type: Schema.Types.ObjectId, ref: 'ImportBatch', default: null },
    whatsappStatus: { type: String, enum: ['verified', 'none', 'unknown'], default: 'unknown', index: true },
    whatsappVerifiedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

BusinessSchema.index({ phoneNumbers: 1, wilayaCode: 1 });
BusinessSchema.index({ assignedTo: 1, status: 1 });
BusinessSchema.index({ wilayaCode: 1 });
BusinessSchema.index({ status: 1 });
BusinessSchema.index({ businessName: 'text', phoneNumbers: 'text' });

BusinessSchema.pre('save', function () {
  if (this.isModified('phoneNumbers')) {
    this.phoneNumbers = this.phoneNumbers.map(normalizePhone);
  }
});

const Business: Model<IBusinessDocument> = mongoose.models.Business || mongoose.model<IBusinessDocument>('Business', BusinessSchema);
export default Business;
