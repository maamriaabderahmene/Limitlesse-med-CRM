import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ISocialPostCommentDocument extends Document {
  postId: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  text: string;
  createdAt: Date;
  updatedAt: Date;
}

const SocialPostCommentSchema = new Schema<ISocialPostCommentDocument>(
  {
    postId: { type: Schema.Types.ObjectId, ref: 'SocialPost', required: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, minlength: 1, maxlength: 2000 },
  },
  { timestamps: true }
);

SocialPostCommentSchema.index({ postId: 1, createdAt: 1 });

const SocialPostComment: Model<ISocialPostCommentDocument> =
  mongoose.models.SocialPostComment ?? mongoose.model<ISocialPostCommentDocument>('SocialPostComment', SocialPostCommentSchema);
export default SocialPostComment;