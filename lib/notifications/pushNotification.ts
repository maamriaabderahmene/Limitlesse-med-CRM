import { nanoid } from "nanoid";
import webpush from "web-push";
import connectDB from "@/lib/db";
import Notification from "@/models/Notification";
import PushSubscription from "@/models/PushSubscription";
import { NotificationType } from "@/types";

let vapidConfigured = false;

function ensureVapidConfig(): boolean {
  if (vapidConfigured) return true;

  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const email = process.env.VAPID_EMAIL || "admin@limitlessemed.com";

  if (!publicKey || !privateKey) {
    console.error(
      "[pushNotification] VAPID keys not configured. Set VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY in .env.local",
    );
    return false;
  }

  try {
    webpush.setVapidDetails(`mailto:${email}`, publicKey, privateKey);
    vapidConfigured = true;
    return true;
  } catch (err) {
    console.error("[pushNotification] setVapidDetails failed:", err);
    return false;
  }
}

export interface CreateNotificationParams {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Creates a notification in the database and optionally sends a push notification
 */
export async function createNotification(params: CreateNotificationParams) {
  await connectDB();

  const notification = await Notification.create({
    notificationId: `ntf_${nanoid(12)}`,
    userId: params.userId,
    type: params.type,
    title: params.title,
    body: params.body,
    link: params.link || null,
    metadata: params.metadata || {},
    read: false,
  });

  // Attempt to send push notification (non-blocking)
  sendPushNotification(params.userId, {
    title: params.title,
    body: params.body,
    icon: "/icons/notification-icon.svg",
    badge: "/icons/badge-icon.svg",
    data: {
      notificationId: notification.notificationId,
      link: params.link,
      type: params.type,
    },
  }).catch((err) => {
    console.error("Push notification failed:", err);
  });

  return notification;
}

/**
 * Sends a push notification to all of a user's subscribed devices
 */
export async function sendPushNotification(
  userId: string,
  payload: {
    title: string;
    body: string;
    icon?: string;
    badge?: string;
    data?: Record<string, unknown>;
  },
) {
  await connectDB();

  const subscriptions = await PushSubscription.find({ userId }).lean();

  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0 };
  }

  if (!ensureVapidConfig()) {
    return { sent: 0, failed: 0 };
  }

  let sent = 0;
  let failed = 0;

  const results = await Promise.allSettled(
    subscriptions.map((sub) =>
      webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: sub.keys,
        },
        JSON.stringify(payload),
      ),
    ),
  );

  for (let index = 0; index < results.length; index++) {
    const result = results[index];
    if (result.status === "fulfilled") {
      sent++;
    } else {
      failed++;
      const reason = result.reason as { statusCode?: number; message?: string; body?: string };
      console.error("[sendPushNotification] Failed for endpoint:", subscriptions[index]?.endpoint?.substring(0, 60) + "...", {
        statusCode: reason?.statusCode,
        message: reason?.message,
        body: reason?.body,
      });
      if (reason?.statusCode === 410 || reason?.statusCode === 404) {
        await PushSubscription.deleteOne({ _id: subscriptions[index]._id });
      }
    }
  }

  return { sent, failed };
}

/**
 * Batch create notifications for multiple users
 */
export async function createBulkNotifications(
  userIds: string[],
  params: Omit<CreateNotificationParams, "userId">,
) {
  await connectDB();

  const notifications = await Notification.insertMany(
    userIds.map((userId) => ({
      notificationId: `ntf_${nanoid(12)}`,
      userId,
      type: params.type,
      title: params.title,
      body: params.body,
      link: params.link || null,
      metadata: params.metadata || {},
      read: false,
    })),
  );

  // Send push notifications to all users (non-blocking)
  Promise.all(
    userIds.map((userId) =>
      sendPushNotification(userId, {
        title: params.title,
        body: params.body,
        icon: "/icons/notification-icon.svg",
        data: {
          link: params.link,
          type: params.type,
        },
      }),
    ),
  ).catch((err) => {
    console.error("Bulk push notifications failed:", err);
  });

  return notifications;
}
