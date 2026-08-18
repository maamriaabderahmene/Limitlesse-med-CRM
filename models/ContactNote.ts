import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IContactNoteDocument extends Document {
  noteId: string;
  clientId: mongoose.Types.ObjectId;
  note: string;
  createdBy: mongoose.Types.ObjectId;
  updatedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ContactNoteSchema = new Schema<IContactNoteDocument>(
  {
    noteId: { type: String, required: true, unique: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    note: { type: String, required: true, maxlength: 5000 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

ContactNoteSchema.index({ clientId: 1, createdAt: -1 });

const ContactNote: Model<IContactNoteDocument> =
  mongoose.models.ContactNote || mongoose.model<IContactNoteDocument>('ContactNote', ContactNoteSchema);

export default ContactNote;
