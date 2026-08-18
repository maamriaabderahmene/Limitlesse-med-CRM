import mongoose, { Schema, Document, Model } from 'mongoose';

export interface INoteDocument extends Document {
  businessId: mongoose.Types.ObjectId;
  authorId: mongoose.Types.ObjectId;
  title: string;
  body: string;
  color: string;
  createdAt: Date;
  updatedAt: Date;
}

const NoteSchema = new Schema<INoteDocument>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: 'Business', required: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, minlength: 1, maxlength: 200 },
    body: { type: String, default: '', maxlength: 5000 },
    color: { type: String, default: 'default' },
  },
  { timestamps: true }
);

NoteSchema.index({ businessId: 1, createdAt: 1 });

const Note: Model<INoteDocument> = mongoose.models.Note || mongoose.model<INoteDocument>('Note', NoteSchema);
export default Note;
