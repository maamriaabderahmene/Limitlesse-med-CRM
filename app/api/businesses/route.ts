import { NextRequest } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Business from "@/models/Business";
import { requireAuth } from "@/lib/utils/roleGuard";
import {
  successResponse,
  errorResponse,
  paginatedResponse,
} from "@/lib/utils/apiResponse";
import { businessQuerySchema } from "@/lib/validators/business";
import { Role, BusinessStatus } from "@/types";

export async function GET(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;

  const params = Object.fromEntries(req.nextUrl.searchParams);
  const parsed = businessQuerySchema.safeParse(params);
  if (!parsed.success) {
    return errorResponse("VALIDATION_ERROR", "Invalid query parameters", 400);
  }

  await connectDB();
  const {
    page,
    limit,
    search,
    wilayaCode,
    status,
    assignedTo,
    category,
    ratingMin,
    ratingMax,
    district,
    sortOrder,
    leadScoreMin,
    leadScoreMax,
    dateFrom,
    dateTo,
  } = parsed.data;
  let { sortBy } = parsed.data;

  // Define types for filter operations
  interface MongoFilter {
    assignedTo?: mongoose.Types.ObjectId;
    $and?: Array<Record<string, unknown>>;
    wilayaCode?: string | { $in: string[] };
    status?: string;
    district?: { $regex: string; $options: string };
    categories?: { $in: string[] };
    googleRating?: { $gte?: number; $lte?: number };
    leadScore?: { $gte?: number; $lte?: number };
    createdAt?: { $gte?: Date; $lte?: Date };
    $or?: Array<Record<string, unknown>>;
  }
  const filter: MongoFilter = {};

  // Role-based visibility
  if (user!.role === Role.CC || user!.role === Role.COMMERCIAL) {
    filter.assignedTo = new mongoose.Types.ObjectId(user!.id);

    // CC: hide treated records older than 24 hours
    if (user!.role === Role.CC) {
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          { status: { $ne: BusinessStatus.TREATED } },
          { treatedAt: null },
          { treatedAt: { $gte: twentyFourHoursAgo } },
        ],
      });
    }

    // Default sort by assignedAt for commercial/cc so recent assignments appear first
    if (!sortBy || sortBy === "createdAt") {
      sortBy = "assignedAt";
    }
  }

  // Wilaya scope enforcement — skip when user is viewing their own assigned businesses
  if (user!.wilayaScope && user!.wilayaScope.length > 0 && !filter.assignedTo) {
    filter.wilayaCode = { $in: user!.wilayaScope };
  }

  if (wilayaCode) filter.wilayaCode = wilayaCode;
  if (status) filter.status = status;
  if (assignedTo) {
    if (mongoose.Types.ObjectId.isValid(assignedTo)) {
      filter.assignedTo = new mongoose.Types.ObjectId(assignedTo);
    }
  }
  if (district) filter.district = { $regex: district, $options: "i" };
  if (category) {
    filter.categories = { $in: category.split(',').map(c => c.trim()).filter(Boolean) };
  }
  if (ratingMin || ratingMax) {
    filter.googleRating = {};
    if (ratingMin) filter.googleRating.$gte = ratingMin;
    if (ratingMax) filter.googleRating.$lte = ratingMax;
  }
  if (leadScoreMin || leadScoreMax) {
    filter.leadScore = {};
    if (leadScoreMin) filter.leadScore.$gte = leadScoreMin;
    if (leadScoreMax) filter.leadScore.$lte = leadScoreMax;
  }
  if (dateFrom || dateTo) {
    filter.createdAt = {};
    if (dateFrom) filter.createdAt.$gte = dateFrom;
    if (dateTo) filter.createdAt.$lte = dateTo;
  }
  if (search) {
    filter.$or = [
      { businessName: { $regex: search, $options: "i" } },
      { phoneNumbers: { $regex: search, $options: "i" } },
    ];
  }

  const skip = (page - 1) * limit;
  const sortObj: Record<string, 1 | -1> = {
    [sortBy]: sortOrder === "asc" ? 1 : -1,
  };

  const [businesses, total] = await Promise.all([
    Business.find(filter)
      .populate("assignedTo", "fullName userId role")
      .sort(sortObj)
      .skip(skip)
      .limit(limit)
      .lean(),
    Business.countDocuments(filter),
  ]);

  return paginatedResponse(businesses, total, page, limit);
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireAuth();
  if (error) return error;
  if (user!.role !== Role.ADMIN) {
    return errorResponse("FORBIDDEN", "Only admins can create businesses", 403);
  }

  const body = await req.json();
  await connectDB();

  const business = await Business.create(body);
  return successResponse(business, undefined, 201);
}
