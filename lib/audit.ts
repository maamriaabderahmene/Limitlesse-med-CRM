import connectDB from '@/lib/db';
import AuditLog from '@/models/AuditLog';
import { AuditAction, TargetType } from '@/types';

interface CreateAuditLogParams {
  actorId: string;
  action: AuditAction;
  targetType: TargetType;
  targetId: string;
  payload?: Record<string, unknown>;
  ip?: string;
}

export async function createAuditLog(params: CreateAuditLogParams): Promise<void> {
  await connectDB();
  await AuditLog.create({
    actorId: params.actorId,
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId,
    payload: params.payload ?? {},
    ip: params.ip ?? '',
  });
}
