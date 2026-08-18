import mongoose from 'mongoose';
import connectDB from '@/lib/db';
import Survey from '@/models/Survey';
import SurveyResponse from '@/models/SurveyResponse';

export interface AnalyticsFilter {
  surveyTypeId?: string;
  workerId?: string;
  clientId?: string;
  dateFrom?: string;
  dateTo?: string;
  userId?: string;
  isAdmin?: boolean;
}

export interface KPIData {
  totalSurveys: number;
  publishedSurveys: number;
  totalResponses: number;
  responseRate: number;
  averageRating: number;
  totalQuestions: number;
}

export interface TrendPoint {
  date: string;
  count: number;
}

export interface RatingBucket {
  rating: number;
  count: number;
  percentage: number;
}

export interface QuestionAnalytics {
  questionId: string;
  label: string;
  type: string;
  totalAnswers: number;
  skipCount: number;
  choiceDistribution: { label: string; count: number; percentage: number }[];
  mostCommonAnswer: string;
  averageValue: number | null;
}

export interface SurveyAnalyticsResult {
  kpis: KPIData;
  trends: TrendPoint[];
  ratingDistribution: RatingBucket[];
  questionBreakdown: QuestionAnalytics[];
  completionRate: number;
  averageCompletionTime: number | null;
}

async function buildSurveyIds(filter: AnalyticsFilter): Promise<mongoose.Types.ObjectId[]> {
  const surveyFilter: Record<string, unknown> = {};
  if (!filter.isAdmin && filter.userId) surveyFilter.createdBy = new mongoose.Types.ObjectId(filter.userId);
  if (filter.surveyTypeId) surveyFilter.surveyTypeId = new mongoose.Types.ObjectId(filter.surveyTypeId);
  if (filter.workerId) surveyFilter.createdBy = new mongoose.Types.ObjectId(filter.workerId);

  const surveys = await Survey.find(surveyFilter, { _id: 1 }).lean();
  return surveys.map(s => s._id);
}

export async function getSurveyAnalytics(filter: AnalyticsFilter): Promise<SurveyAnalyticsResult> {
  await connectDB();

  const surveyIds = await buildSurveyIds(filter);

  const dateMatch: Record<string, unknown> = {};
  if (filter.dateFrom) dateMatch.$gte = new Date(filter.dateFrom);
  if (filter.dateTo) dateMatch.$lte = new Date(filter.dateTo);

  const responseMatch: Record<string, unknown> = { surveyId: { $in: surveyIds } };
  if (filter.dateFrom || filter.dateTo) responseMatch.submittedAt = dateMatch;

  const [surveyCounts, responseStats, trends, ratingDist, questionStats] = await Promise.all([
    getSurveyCounts(surveyIds),
    getResponseStats(responseMatch),
    getTrend(surveyIds, responseMatch),
    getRatingDistribution(responseMatch),
    getQuestionAnalytics(responseMatch),
  ]);

  const totalSurveys = surveyCounts.total;
  const publishedSurveys = surveyCounts.published;
  const totalResponses = responseStats.total;
  const responseRate = totalSurveys > 0 ? parseFloat(((totalResponses / totalSurveys) * 100).toFixed(1)) : 0;

  return {
    kpis: {
      totalSurveys,
      publishedSurveys,
      totalResponses,
      responseRate,
      averageRating: responseStats.avgRating,
      totalQuestions: responseStats.totalQuestions,
    },
    trends,
    ratingDistribution: ratingDist,
    questionBreakdown: questionStats.questionBreakdown,
    completionRate: surveyCounts.completionRate,
    averageCompletionTime: surveyCounts.avgCompletionTime,
  };
}

async function getSurveyCounts(surveyIds: mongoose.Types.ObjectId[]) {
  const pipeline: mongoose.PipelineStage[] = [
    { $match: { _id: { $in: surveyIds } } },
    {
      $facet: {
        total: [{ $count: 'count' }],
        published: [{ $match: { status: 'PUBLISHED' } }, { $count: 'count' }],
        byStatus: [
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ],
        completion: [
          {
            $lookup: {
              from: 'surveyresponses',
              localField: '_id',
              foreignField: 'surveyId',
              as: 'responses',
            },
          },
          {
            $project: {
              hasResponse: { $gt: [{ $size: '$responses' }, 0] },
              firstResponse: { $arrayElemAt: ['$responses.submittedAt', 0] },
              createdAt: 1,
            },
          },
          {
            $group: {
              _id: null,
              totalCompleted: { $sum: { $cond: ['$hasResponse', 1, 0] } },
              totalCount: { $sum: 1 },
              avgTime: {
                $avg: {
                  $cond: [
                    '$hasResponse',
                    { $subtract: ['$firstResponse', '$createdAt'] },
                    null,
                  ],
                },
              },
            },
          },
        ],
      },
    },
  ];

  const [result] = await Survey.aggregate(pipeline);
  const total = result.total[0]?.count ?? 0;
  const published = result.published[0]?.count ?? 0;
  const completion = result.completion[0] ?? {};
  const completionRate = completion.totalCount > 0
    ? parseFloat(((completion.totalCompleted / completion.totalCount) * 100).toFixed(1))
    : 0;
  const avgCompletionTime = completion.avgTime
    ? Math.round(completion.avgTime / 1000)
    : null;

  return { total, published, completionRate, avgCompletionTime };
}

async function getResponseStats(match: Record<string, unknown>) {
  const pipeline: mongoose.PipelineStage[] = [
    { $match: match },
    {
      $facet: {
        total: [{ $count: 'count' }],
      },
    },
  ];

  const [result] = await SurveyResponse.aggregate(pipeline);
  const total = result.total[0]?.count ?? 0;

  const ratingAgg = await SurveyResponse.aggregate([
    { $match: match },
    { $unwind: '$answers' },
    {
      $lookup: {
        from: 'surveys',
        localField: 'surveyId',
        foreignField: '_id',
        as: 'survey',
      },
    },
    { $unwind: '$survey' },
    {
      $lookup: {
        from: 'surveytypes',
        localField: 'survey.surveyTypeId',
        foreignField: '_id',
        as: 'surveyType',
      },
    },
    { $unwind: '$surveyType' },
    { $unwind: '$surveyType.questions' },
    {
      $match: {
        $expr: {
          $and: [
            { $eq: ['$answers.questionId', '$surveyType.questions.questionId'] },
            { $eq: ['$surveyType.questions.type', 'RATING'] },
          ],
        },
      },
    },
    {
      $group: {
        _id: null,
        avgRating: { $avg: { $toDouble: '$answers.value' } },
        totalRatingQuestions: { $sum: 1 },
      },
    },
  ]);

  const avgRating = ratingAgg[0]?.avgRating
    ? parseFloat(ratingAgg[0].avgRating.toFixed(2))
    : 0;
  const totalQuestions = ratingAgg[0]?.totalRatingQuestions ?? 0;

  return { total, avgRating, totalQuestions };
}

export async function getSurveyResponseTrend(
  surveyIds: mongoose.Types.ObjectId[],
  match: Record<string, unknown>,
  granularity: 'daily' | 'weekly' | 'monthly' = 'daily',
): Promise<TrendPoint[]> {
  await connectDB();

  let dateTrunc: Record<string, unknown>;
  if (granularity === 'monthly') {
    dateTrunc = { $dateTrunc: { date: '$submittedAt', unit: 'month' } };
  } else if (granularity === 'weekly') {
    dateTrunc = { $dateTrunc: { date: '$submittedAt', unit: 'week' } };
  } else {
    dateTrunc = { $dateTrunc: { date: '$submittedAt', unit: 'day' } };
  }

  const pipeline: mongoose.PipelineStage[] = [
    { $match: { ...match, surveyId: { $in: surveyIds } } },
    {
      $group: {
        _id: dateTrunc,
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 as const } },
    {
      $project: {
        _id: 0,
        date: {
          $dateToString: { format: '%Y-%m-%d', date: '$_id' },
        },
        count: 1,
      },
    },
  ];

  return SurveyResponse.aggregate(pipeline);
}

async function getTrend(
  surveyIds: mongoose.Types.ObjectId[],
  match: Record<string, unknown>,
): Promise<TrendPoint[]> {
  return getSurveyResponseTrend(surveyIds, match, 'daily');
}

async function getRatingDistribution(match: Record<string, unknown>): Promise<RatingBucket[]> {
  const pipeline: mongoose.PipelineStage[] = [
    { $match: match },
    { $unwind: '$answers' },
    {
      $lookup: {
        from: 'surveys',
        localField: 'surveyId',
        foreignField: '_id',
        as: 'survey',
      },
    },
    { $unwind: '$survey' },
    {
      $lookup: {
        from: 'surveytypes',
        localField: 'survey.surveyTypeId',
        foreignField: '_id',
        as: 'surveyType',
      },
    },
    { $unwind: '$surveyType' },
    { $unwind: '$surveyType.questions' },
    {
      $match: {
        $expr: {
          $and: [
            { $eq: ['$answers.questionId', '$surveyType.questions.questionId'] },
            { $eq: ['$surveyType.questions.type', 'RATING'] },
          ],
        },
      },
    },
    {
      $group: {
        _id: { $toInt: '$answers.value' },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 as const } },
  ];

  const results = await SurveyResponse.aggregate(pipeline);
  const total = results.reduce((sum, r) => sum + r.count, 0);

  if (total === 0) return [];

  return results.map((r) => ({
    rating: r._id,
    count: r.count,
    percentage: parseFloat(((r.count / total) * 100).toFixed(1)),
  }));
}

async function getQuestionAnalytics(match: Record<string, unknown>) {
  const pipeline: mongoose.PipelineStage[] = [
    { $match: match },
    {
      $lookup: {
        from: 'surveys',
        localField: 'surveyId',
        foreignField: '_id',
        as: 'survey',
      },
    },
    { $unwind: '$survey' },
    {
      $lookup: {
        from: 'surveytypes',
        localField: 'survey.surveyTypeId',
        foreignField: '_id',
        as: 'surveyType',
      },
    },
    { $unwind: '$surveyType' },
    { $unwind: '$surveyType.questions' },
    { $unwind: '$answers' },
    {
      $match: {
        $expr: { $eq: ['$answers.questionId', '$surveyType.questions.questionId'] },
      },
    },
    {
      $group: {
        _id: {
          questionId: '$surveyType.questions.questionId',
          label: '$surveyType.questions.label',
          type: '$surveyType.questions.type',
        },
        totalAnswers: { $sum: 1 },
        answers: { $push: '$answers.value' },
        nullCount: {
          $sum: {
            $cond: [
              {
                $or: [
                  { $eq: ['$answers.value', null] },
                  { $eq: ['$answers.value', ''] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
    {
      $addFields: {
        nonNullAnswers: {
          $filter: {
            input: '$answers',
            as: 'a',
            cond: {
              $and: [
                { $ne: ['$$a', null] },
                { $ne: ['$$a', ''] },
              ],
            },
          },
        },
      },
    },
    {
      $project: {
        questionId: '$_id.questionId',
        label: '$_id.label',
        type: '$_id.type',
        totalAnswers: 1,
        skipCount: '$nullCount',
        nonNullAnswers: 1,
      },
    },
    { $sort: { totalAnswers: -1 as const } },
  ];

  const results = await SurveyResponse.aggregate(pipeline);

  const breakdown: QuestionAnalytics[] = results.map((r) => {
    const dist = buildChoiceDistribution(r);
    const mostCommon = findMostCommon(r.nonNullAnswers);
    const avgVal = computeAverage(r.nonNullAnswers, r.type);

    return {
      questionId: r.questionId,
      label: r.label,
      type: r.type,
      totalAnswers: r.totalAnswers,
      skipCount: r.skipCount,
      choiceDistribution: dist,
      mostCommonAnswer: mostCommon,
      averageValue: avgVal,
    };
  });

  return { questionBreakdown: breakdown };
}

function buildChoiceDistribution(result: { type: string; nonNullAnswers: unknown[] }): { label: string; count: number; percentage: number }[] {
  if (!['SINGLE_CHOICE', 'MULTIPLE_CHOICE'].includes(result.type)) return [];

  const counts: Record<string, number> = {};
  let total = 0;

  for (const ans of result.nonNullAnswers) {
    if (Array.isArray(ans)) {
      for (const v of ans) {
        counts[v] = (counts[v] ?? 0) + 1;
        total++;
      }
    } else {
      const key = String(ans);
      counts[key] = (counts[key] ?? 0) + 1;
      total++;
    }
  }

  return Object.entries(counts)
    .map(([label, count]) => ({
      label,
      count,
      percentage: total > 0 ? parseFloat(((count / total) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.count - a.count);
}

function findMostCommon(answers: unknown[]): string {
  if (answers.length === 0) return '-';
  const counts: Record<string, number> = {};
  for (const a of answers) {
    const key = Array.isArray(a) ? (a as string[]).join(', ') : String(a);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

function computeAverage(answers: unknown[], type: string): number | null {
  if (type !== 'RATING' && type !== 'NUMBER') return null;
  const nums = answers.map(Number).filter((n) => !isNaN(n));
  if (nums.length === 0) return null;
  return parseFloat((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2));
}

export async function getQuestionAnalyticsForSurvey(
  surveyId: string,
  filter: AnalyticsFilter,
): Promise<QuestionAnalytics[]> {
  await connectDB();

  const match: Record<string, unknown> = {};
  const dateFilter: Record<string, Date> = {};
  if (filter.dateFrom) dateFilter.$gte = new Date(filter.dateFrom);
  if (filter.dateTo) dateFilter.$lte = new Date(filter.dateTo);
  if (Object.keys(dateFilter).length > 0) match.submittedAt = dateFilter;

  const result = await getQuestionAnalytics({ ...match, surveyId: new mongoose.Types.ObjectId(surveyId) });
  return result.questionBreakdown;
}
