import mongoose, { Schema, Document, Model } from 'mongoose';

const AnswerSchema = new Schema(
  {
    questionId: { type: String, required: true },
    value: {
      type:    Schema.Types.Mixed,
      default: null,
    },
  },
  { _id: false }
);

export interface ISurveyResponse extends Document {
  responseId:      string;
  surveyId:        mongoose.Types.ObjectId;
  clientId:        mongoose.Types.ObjectId | null;
  respondentPhone: string;
  answers:         { questionId: string; value: unknown }[];
  submittedAt: Date;
  ipAddress:   string;
  userAgent:   string;
  country:     string;
  city:        string;
  ipHash:      string;
  browser:     string;
  device:      string;
  language:    string;
}

const SurveyResponseSchema = new Schema<ISurveyResponse>(
  {
    responseId:      { type: String, required: true, unique: true },
    surveyId:        { type: Schema.Types.ObjectId, ref: 'Survey', required: true, index: true },
    clientId:        { type: Schema.Types.ObjectId, ref: 'Client', default: null, index: true },
    respondentPhone: { type: String, default: '' },
    answers:     {
      type:     [AnswerSchema],
      required: true,
      validate: {
        validator: (arr: unknown[]) => arr.length > 0,
        message:  'A survey response must contain at least one answer.',
      },
    },
    submittedAt: { type: Date, default: () => new Date() },
    ipAddress:   { type: String, default: '' },
    userAgent:   { type: String, default: '' },
    country:     { type: String, default: '' },
    city:        { type: String, default: '' },
    ipHash:      { type: String, default: '' },
    browser:     { type: String, default: '' },
    device:      { type: String, default: '' },
    language:    { type: String, default: '' },
  },
  {
    timestamps: false,
    strict: true,
    versionKey: false,
  }
);

SurveyResponseSchema.index({ surveyId: 1, submittedAt: -1 });
SurveyResponseSchema.index({ respondentPhone: 1 });

const SurveyResponse: Model<ISurveyResponse> =
  mongoose.models.SurveyResponse ??
  mongoose.model<ISurveyResponse>('SurveyResponse', SurveyResponseSchema);

export default SurveyResponse;
