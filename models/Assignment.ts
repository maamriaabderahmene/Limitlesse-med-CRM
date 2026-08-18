import mongoose, { Schema, Document, Model } from 'mongoose';
import { Role } from '@/types';

export interface IAssignmentDocument extends Document {
  businessIds: mongoose.Types.ObjectId[];
  assignedTo: mongoose.Types.ObjectId;
  assignedRole: Role.CC | Role.COMMERCIAL;
  assignedBy: mongoose.Types.ObjectId;
  createdAt: Date;
}

const AssignmentSchema = new Schema<IAssignmentDocument>(
  {
    businessIds: [{ type: Schema.Types.ObjectId, ref: 'Business', required: true }],
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    assignedRole: { type: String, required: true, enum: [Role.CC, Role.COMMERCIAL] },
    assignedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

AssignmentSchema.index({ assignedTo: 1 });
AssignmentSchema.index({ createdAt: 1 });

const Assignment: Model<IAssignmentDocument> = mongoose.models.Assignment || mongoose.model<IAssignmentDocument>('Assignment', AssignmentSchema);
export default Assignment;
