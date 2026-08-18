import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IImportBatchDocument extends Document<mongoose.Types.ObjectId> {
  batchId: string;
  fileName: string;
  wilayaCode: string | null;
  uploadedBy: mongoose.Types.ObjectId;
  totalRows: number;
  imported: number;
  skipped: number;
  duplicates: number;
  importErrors: { row: number; field: string; message: string }[];
  createdAt: Date;
}

const ImportErrorSchema = new Schema(
  {
    row: { type: Number, required: true },
    field: { type: String, required: true },
    message: { type: String, required: true },
  },
  { _id: false }
);

const ImportBatchSchema = new Schema<IImportBatchDocument>(
  {
    batchId: { type: String, required: true, unique: true },
    fileName: { type: String, required: true },
    wilayaCode: { type: String, required: false, default: null },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    totalRows: { type: Number, required: true },
    imported: { type: Number, required: true },
    skipped: { type: Number, required: true },
    duplicates: { type: Number, required: true },
    importErrors: { type: [ImportErrorSchema], default: [] },
  },
  { timestamps: true }
);

ImportBatchSchema.index({ wilayaCode: 1, createdAt: 1 });

const ImportBatch: Model<IImportBatchDocument> = mongoose.models.ImportBatch || mongoose.model<IImportBatchDocument>('ImportBatch', ImportBatchSchema);
export default ImportBatch;
