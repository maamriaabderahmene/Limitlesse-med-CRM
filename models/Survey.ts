import mongoose, { Schema, Document, Model } from 'mongoose';
import { SurveyStatus } from '@/types';

export interface ISurvey extends Document {
  surveyId:       string;
  surveyTypeId:   mongoose.Types.ObjectId;
  clientId:       mongoose.Types.ObjectId | null;
  createdBy:      mongoose.Types.ObjectId;
  publicSlug:     string;
  expiresAt:      Date | null;
  status:         SurveyStatus;
  responsesCount: number;
  publishedAt:    Date | null;
  closedAt:       Date | null;
  createdAt:      Date;
  updatedAt:      Date;
}

const SurveySchema = new Schema<ISurvey>(
  {
    surveyId:       { type: String, required: true, unique: true },
    surveyTypeId:   { type: Schema.Types.ObjectId, ref: 'SurveyType', required: true },
    clientId:       { type: Schema.Types.ObjectId, ref: 'Client', default: null, index: true },
    createdBy:      { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    publicSlug:     { type: String, required: true, unique: true },
    expiresAt:      { type: Date, default: null },
    status: {
      type:    String,
      enum:    Object.values(SurveyStatus),
      default: SurveyStatus.DRAFT,
      index:   true,
    },
    responsesCount: { type: Number, default: 0 },
    publishedAt:    { type: Date, default: null },
    closedAt:       { type: Date, default: null },
  },
  { timestamps: true, strict: true, versionKey: false }
);

SurveySchema.index({ clientId: 1, status: 1 });
SurveySchema.index({ createdBy: 1, createdAt: -1 });
SurveySchema.index({ surveyTypeId: 1, createdAt: -1 });
const Survey: Model<ISurvey> =
  mongoose.models.Survey ?? mongoose.model<ISurvey>('Survey', SurveySchema);

export default Survey;

