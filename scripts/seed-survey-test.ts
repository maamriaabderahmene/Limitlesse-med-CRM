import mongoose from 'mongoose';
import { dbConnect } from '../lib/db/dbConnect';
import SurveyType from '../models/SurveyType';
import { genSurveyTypeId, genQuestionId } from '../lib/utils/idGen';

async function main() {
  await dbConnect();

  const doc = await SurveyType.create({
    surveyTypeId: genSurveyTypeId(),
    title: 'MM Pharma Brand Satisfaction Survey',
    description: 'Help us improve MM Pharma products and services.',
    createdBy: new mongoose.Types.ObjectId(),
    questions: [
      {
        questionId: genQuestionId(),
        label: 'How satisfied are you with MM Pharma products overall?',
        type: 'RATING',
        required: true,
        order: 1,
        minValue: 1,
        maxValue: 5,
      },
      {
        questionId: genQuestionId(),
        label: 'Which MM Pharma product line do you use most?',
        type: 'SINGLE_CHOICE',
        required: true,
        order: 2,
        options: ['Cardiovascular', 'Oncology', 'Dermatology', 'Neurology', 'Other'],
      },
      {
        questionId: genQuestionId(),
        label: 'Any additional feedback for MM Pharma?',
        type: 'LONG_TEXT',
        required: false,
        order: 3,
      },
    ],
  });

  console.log('✅ SurveyType saved:', doc.surveyTypeId);
  console.log('   Questions count:', doc.questions.length);
  console.log('   First question:', doc.questions[0].label);

  const fetched = await SurveyType.findOne({ surveyTypeId: doc.surveyTypeId });
  console.log('✅ Retrieved from DB, questions:', fetched?.questions.length);

  process.exit(0);
}

main().catch(err => { console.error('❌ Error:', err); process.exit(1); });
