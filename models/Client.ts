import mongoose, { Schema, Document, Model } from 'mongoose';
import { normalizePhone } from '@/lib/utils/phone';

export interface IClientDocument extends Document {
  clientId: string;
  fullName: string;
  email: string;
  phoneNumbers: string[];
  wilayaCode: string;
  address: string;
  companyName: string;
  notes: string;
  businessId: mongoose.Types.ObjectId | null;
  assignedTo: mongoose.Types.ObjectId | null;
  ownerId: mongoose.Types.ObjectId | null;
  createdBy: mongoose.Types.ObjectId | null;
  purchases: Array<{
    purchaseId: string;
    items: Array<{
      productId: mongoose.Types.ObjectId;
      productName: string;
      variationGroup: string;
      variationValue: string;
      sku: string;
      quantity: number;
      unitPrice: number;
      subtotal: number;
    }>;
    totalAmount: number;
    currency: string;
    date: Date;
    recordedBy: mongoose.Types.ObjectId;
  }>;
  totalPurchaseAmount: number;
  isActive: boolean;
  whatsappStatus: 'verified' | 'none' | 'unknown';
  whatsappVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ClientSchema = new Schema<IClientDocument>(
  {
    clientId: { type: String, required: true, unique: true },
    fullName: { type: String, required: true, maxlength: 200 },
    email: { type: String, lowercase: true, default: '' },
    phoneNumbers: {
      type: [String],
      required: true,
      validate: {
        validator: (arr: string[]) => arr.length >= 1,
        message: 'At least one phone number is required.',
      },
    },
    wilayaCode: { type: String, required: true },
    address: { type: String, default: '' },
    companyName: { type: String, default: '' },
    notes: { type: String, default: '' },
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', default: null },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    purchases: [
      {
        purchaseId: { type: String, required: true },
        items: [
          {
            productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
            productName: { type: String, required: true },
            variationGroup: { type: String, default: '' },
            variationValue: { type: String, default: '' },
            sku: { type: String, default: '' },
            quantity: { type: Number, required: true, min: 1 },
            unitPrice: { type: Number, required: true, min: 0 },
            subtotal: { type: Number, required: true, min: 0 },
          },
        ],
        totalAmount: { type: Number, required: true, min: 0 },
        currency: { type: String, default: 'DZD' },
        date: { type: Date, required: true, default: Date.now },
        recordedBy: { type: Schema.Types.ObjectId, ref: 'User' },
      },
    ],
    totalPurchaseAmount: { type: Number, default: 0 }, // deprecated, use purchases.totalAmount
    isActive: { type: Boolean, default: true, index: true },
    whatsappStatus: { type: String, enum: ['verified', 'none', 'unknown'], default: 'unknown', index: true },
    whatsappVerifiedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ClientSchema.index({ phoneNumbers: 1 });
ClientSchema.index({ assignedTo: 1, isActive: 1 });
ClientSchema.index({ ownerId: 1, isActive: 1 });
ClientSchema.index({ businessId: 1 });
ClientSchema.index({ totalPurchaseAmount: -1 });
ClientSchema.index({ createdAt: -1 });

ClientSchema.pre('save', function () {
  if (this.isModified('phoneNumbers')) {
    this.phoneNumbers = this.phoneNumbers.map(normalizePhone);
  }
});

const Client: Model<IClientDocument> =
  mongoose.models.Client || mongoose.model<IClientDocument>('Client', ClientSchema);
export default Client;
