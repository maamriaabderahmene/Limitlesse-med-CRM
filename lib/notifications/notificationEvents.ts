import { NotificationType } from '@/types';
import { createNotification } from './pushNotification';

/**
 * Notification event triggers — Call these from API routes when events occur
 */

export async function notifyTaskAssigned(params: {
  assigneeId: string;
  businessName: string;
  businessId: string;
  assignedBy: string;
}) {
  return createNotification({
    userId: params.assigneeId,
    type: NotificationType.TASK_ASSIGNED,
    title: 'New Business Assigned',
    body: `You have been assigned to "${params.businessName}"`,
    link: `/businesses/${params.businessId}`,
    metadata: {
      businessId: params.businessId,
      assignedBy: params.assignedBy,
    },
  });
}

export async function notifyStatusChanged(params: {
  ownerId: string;
  businessName: string;
  businessId: string;
  oldStatus: string;
  newStatus: string;
  changedBy: string;
}) {
  return createNotification({
    userId: params.ownerId,
    type: NotificationType.STATUS_CHANGED,
    title: 'Business Status Updated',
    body: `"${params.businessName}" status changed from ${params.oldStatus} to ${params.newStatus}`,
    link: `/businesses/${params.businessId}`,
    metadata: {
      businessId: params.businessId,
      oldStatus: params.oldStatus,
      newStatus: params.newStatus,
      changedBy: params.changedBy,
    },
  });
}

export async function notifyClientAssigned(params: {
  newOwnerId: string;
  businessName: string;
  businessId: string;
  previousOwnerId?: string;
  assignedBy: string;
}) {
  return createNotification({
    userId: params.newOwnerId,
    type: NotificationType.CLIENT_ASSIGNED,
    title: 'Client Reassigned to You',
    body: `"${params.businessName}" has been assigned to you`,
    link: `/businesses/${params.businessId}`,
    metadata: {
      businessId: params.businessId,
      previousOwnerId: params.previousOwnerId,
      assignedBy: params.assignedBy,
    },
  });
}

export async function notifyAutoAbsent(params: {
  managerId: string;
  workerName: string;
  workerId: string;
  inactiveMinutes: number;
}) {
  return createNotification({
    userId: params.managerId,
    type: NotificationType.AUTO_ABSENT,
    title: 'Worker Auto-Clocked Out',
    body: `${params.workerName} was auto-clocked out after ${params.inactiveMinutes} minutes of inactivity`,
    link: `/workers/${params.workerId}`,
    metadata: {
      workerId: params.workerId,
      inactiveMinutes: params.inactiveMinutes,
    },
  });
}

export async function notifyCommentAdded(params: {
  userId: string;
  businessName: string;
  businessId: string;
  authorName: string;
  commentPreview: string;
}) {
  return createNotification({
    userId: params.userId,
    type: NotificationType.COMMENT_ADDED,
    title: 'New Comment',
    body: `${params.authorName} commented on "${params.businessName}": ${params.commentPreview.slice(0, 50)}...`,
    link: `/businesses/${params.businessId}`,
    metadata: {
      businessId: params.businessId,
      authorName: params.authorName,
    },
  });
}

export async function notifyImportComplete(params: {
  userId: string;
  batchId: string;
  fileName: string;
  imported: number;
  skipped: number;
  errors: number;
}) {
  const hasErrors = params.errors > 0;
  return createNotification({
    userId: params.userId,
    type: NotificationType.IMPORT_COMPLETE,
    title: hasErrors ? 'Import Completed with Errors' : 'Import Completed',
    body: `"${params.fileName}": ${params.imported} imported, ${params.skipped} skipped${hasErrors ? `, ${params.errors} errors` : ''}`,
    link: `/audit?batchId=${params.batchId}`,
    metadata: {
      batchId: params.batchId,
      imported: params.imported,
      skipped: params.skipped,
      errors: params.errors,
    },
  });
}

export async function notifySystemAlert(params: {
  userId: string;
  title: string;
  message: string;
  link?: string;
  metadata?: Record<string, unknown>;
}) {
  return createNotification({
    userId: params.userId,
    type: NotificationType.SYSTEM_ALERT,
    title: params.title,
    body: params.message,
    link: params.link,
    metadata: params.metadata,
  });
}

export async function notifySessionExpired(params: {
  userId: string;
}) {
  return createNotification({
    userId: params.userId,
    type: NotificationType.SESSION_EXPIRED,
    title: 'Session Expired',
    body: 'Your session has expired due to inactivity. Please sign in again.',
    link: '/sign-in',
  });
}
