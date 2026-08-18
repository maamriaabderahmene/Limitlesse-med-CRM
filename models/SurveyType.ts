import mongoose, { Schema, Document, Model } from 'mongoose';

const StepSchema = new Schema(
  {
    stepNumber: { type: Number, required: true },
    stepTitle:  { type: String, required: true, maxlength: 100 },
  },
  { _id: false }
);

const QuestionSchema = new Schema(
  {
    questionId:  { type: String, required: true },
    label:       { type: String, required: true, maxlength: 500 },
    type: {
      type: String,
      required: true,
      enum: [
        'SHORT_TEXT', 'LONG_TEXT', 'SINGLE_CHOICE',
        'MULTIPLE_CHOICE', 'RATING', 'BOOLEAN', 'DATE', 'NUMBER', 'PHONE',
      ],
    },
    required:    { type: Boolean, default: false },
    order:       { type: Number, required: true },
    options:     { type: [String], default: undefined },
    placeholder: { type: String, default: '' },
    minValue:    { type: Number, default: undefined },
    maxValue:    { type: Number, default: undefined },
    step: {
      type: StepSchema,
      default: undefined,
    },
  },
  { _id: false }
);

export interface IQuestionStep {
  stepNumber: number;
  stepTitle:  string;
}

export interface IQuestion {
  questionId:  string;
  label:       string;
  type:        'SHORT_TEXT' | 'LONG_TEXT' | 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'RATING' | 'BOOLEAN' | 'DATE' | 'NUMBER' | 'PHONE';
  required:    boolean;
  order:       number;
  options?:    string[];
  placeholder?: string;
  minValue?:   number;
  maxValue?:   number;
  step?:       IQuestionStep;
}

export interface ISurveyType extends Document {
  surveyTypeId: string;
  title:        string;
  description:  string;
  questions:    IQuestion[];
  steps:        IQuestionStep[];
  isActive:     boolean;
  createdBy:    mongoose.Types.ObjectId;
  updatedBy?:   mongoose.Types.ObjectId;
  createdAt:    Date;
  updatedAt:    Date;
}

const SurveyTypeSchema = new Schema<ISurveyType>(
  {
    surveyTypeId: { type: String, required: true, unique: true },
    title:        { type: String, required: true, maxlength: 200, trim: true },
    description:  { type: String, maxlength: 1000, default: '', trim: true },
    questions:    {
      type:     [QuestionSchema],
      required: true,
      validate: {
        validator: (arr: unknown[]) => arr.length >= 1 && arr.length <= 20,
        message:  'A survey type must have between 1 and 20 questions.',
      },
    },
    steps:        { type: [StepSchema], default: [] },
    isActive:     { type: Boolean, default: true, index: true },
    createdBy:    { type: Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy:    { type: Schema.Types.ObjectId, ref: 'User', default: undefined },
  },
  {
    timestamps: true,
    strict: true,
    versionKey: false,
  }
);

SurveyTypeSchema.index({ isActive: 1, createdAt: -1 });
SurveyTypeSchema.index({ surveyTypeId: 1 }, { unique: true });

const SurveyType: Model<ISurveyType> =
  mongoose.models.SurveyType ??
  mongoose.model<ISurveyType>('SurveyType', SurveyTypeSchema);

export default SurveyType;
