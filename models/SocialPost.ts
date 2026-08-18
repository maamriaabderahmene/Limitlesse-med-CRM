import mongoose, { Schema, Document, Model } from 'mongoose';
import { SocialPostStatus } from '@/types';

export interface ISocialPostVersion {
  versionNumber: number;
  caption: string;
  images: string[];
  status: SocialPostStatus;
  submittedAt: Date | null;
  reviewedBy: mongoose.Types.ObjectId | null;
  reviewNote: string | null;
  publishedAt: Date | null;
  facebookUrl: string | null;
  facebookPostId: string | null;
  createdAt: Date;
}

export interface ISocialPostDocument extends Document {
  postId: string;
  title: string | null;
  createdBy: mongoose.Types.ObjectId;
  versions: ISocialPostVersion[];
  createdAt: Date;
  updatedAt: Date;
}

const PostVersionSchema = new Schema<ISocialPostVersion>(
  {
    versionNumber: { type: Number, required: true },
    caption: { type: String, required: true, maxlength: 5000 },
    images: { type: [String], default: [] },
    status: {
      type: String,
      enum: Object.values(SocialPostStatus),
      default: SocialPostStatus.DRAFT,
    },
    submittedAt: { type: Date, default: null },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewNote: { type: String, default: null },
    publishedAt: { type: Date, default: null },
    facebookUrl: { type: String, default: null },
    facebookPostId: { type: String, default: null },
    createdAt: { type: Date, default: Date.now, required: true },
  },
  { _id: false, timestamps: false }
);

const SocialPostSchema = new Schema<ISocialPostDocument>(
  {
    postId: { type: String, required: true, unique: true },
    title: { type: String, default: null, maxlength: 200 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    versions: { type: [PostVersionSchema], default: [] },
  },
  { timestamps: true }
);

SocialPostSchema.index({ createdAt: -1 });
SocialPostSchema.index({ 'versions.status': 1, createdAt: -1 });

const SocialPost: Model<ISocialPostDocument> =
  mongoose.models.SocialPost ?? mongoose.model<ISocialPostDocument>('SocialPost', SocialPostSchema);
export default SocialPost;