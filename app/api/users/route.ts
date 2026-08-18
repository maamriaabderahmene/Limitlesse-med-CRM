import { NextRequest } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { requireRole } from '@/lib/utils/roleGuard';
import { successResponse, errorResponse, paginatedResponse } from '@/lib/utils/apiResponse';
import { createUserSchema } from '@/lib/validators/auth';
import { createAuditLog } from '@/lib/audit';
import { genUserId } from '@/lib/utils/idGen';
import { AuditAction, TargetType, Role } from '@/types';
import bcrypt from 'bcryptjs';

export async function GET(req: NextRequest) {
  const { error } = await requireRole(Role.ADMIN);
  if (error) return error;

  await connectDB();
  const page = Number(req.nextUrl.searchParams.get('page') || '1');
  const limit = Number(req.nextUrl.searchParams.get('limit') || '50');
  const role = req.nextUrl.searchParams.get('role');
  const rolesParam = req.nextUrl.searchParams.get('roles');
  const search = req.nextUrl.searchParams.get('search');
  const isActiveParam = req.nextUrl.searchParams.get('isActive');
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};
  if (rolesParam) {
    const roles = rolesParam.split(',').map(r => r.trim()).filter(Boolean);
    if (roles.length === 1) filter.role = roles[0];
    if (roles.length > 1) filter.role = { $in: roles };
  } else if (role) {
    filter.role = role;
  }
  if (isActiveParam !== null) {
    filter.isActive = isActiveParam === 'true';
  }
  if (search) {
    filter.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { username: { $regex: search, $options: 'i' } },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return paginatedResponse(users, total, page, limit);
}

export async function POST(req: NextRequest) {
  const { error, user } = await requireRole(Role.ADMIN);
  if (error) return error;

  const body = await req.json();
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    parsed.error.errors.forEach(e => { fieldErrors[e.path.join('.')] = e.message; });
    return errorResponse('VALIDATION_ERROR', 'Invalid user data', 400, fieldErrors);
  }

  await connectDB();

  // Check uniqueness
  const existing = await User.findOne({
    $or: [{ email: parsed.data.email.toLowerCase() }, { username: parsed.data.username }],
  });
  if (existing) {
    return errorResponse('CONFLICT', 'Email or username already exists', 409);
  }

  const hashedPassword = await bcrypt.hash(parsed.data.password, 12);

  const newUser = await User.create({
    userId: genUserId(),
    username: parsed.data.username,
    email: parsed.data.email.toLowerCase(),
    password: hashedPassword,
    fullName: parsed.data.fullName,
    role: parsed.data.role,
    wilayaScope: parsed.data.wilayaScope,
  });

  await createAuditLog({
    actorId: user!.id,
    action: AuditAction.USER_CREATE,
    targetType: TargetType.USER,
    targetId: newUser.userId,
    payload: { role: parsed.data.role, email: parsed.data.email },
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { password: _pw, ...userResponse } = newUser.toObject() as unknown as Record<string, unknown>;

  return successResponse(userResponse, undefined, 201);
}
