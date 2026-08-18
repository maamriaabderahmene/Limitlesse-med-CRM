import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ICommentDocument extends Document {
  businessId: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  text: string;
  createdAt: Date;
  updatedAt: Date;
}

const CommentSchema = new Schema<ICommentDocument>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, minlength: 1, maxlength: 2000 },
  },
  { timestamps: true }
);

CommentSchema.index({ businessId: 1, createdAt: 1 });

const Comment: Model<ICommentDocument> = mongoose.models.Comment || mongoose.model<ICommentDocument>('Comment', CommentSchema);
export default Comment;
