import type { Request } from "express";
import { parse as parseCookieHeader } from "cookie";
import { COOKIE_NAME } from "@shared/const";
import { createHeartbeatJob, deleteHeartbeatJob } from "../_core/heartbeat";

export function sessionToken(req: Request): string | null {
  const cookie = req.headers.cookie
    ? parseCookieHeader(req.headers.cookie)[COOKIE_NAME]
    : undefined;
  if (cookie) return cookie;
  const authorization = req.headers.authorization;
  return authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;
}
export async function createHeartbeatForUser(
  req: Request,
  userId: number
): Promise<{ taskUid: string }> {
  const token = sessionToken(req);
  if (!token)
    throw new Error(
      "An authenticated end-user session is required to enable reminders"
    );
  return createHeartbeatJob(
    {
      name: `mindmate-reminders-${userId}`,
      cron: "0 */5 * * * *",
      path: "/api/scheduled/reminders",
      description:
        "Create idempotent in-app notifications for due MindMate reminders",
    },
    token
  );
}
export async function removeHeartbeatForUser(
  req: Request,
  taskUid: string
): Promise<void> {
  const token = sessionToken(req);
  if (!token)
    throw new Error(
      "An authenticated end-user session is required to remove the reminder schedule"
    );
  await deleteHeartbeatJob(taskUid, token);
}
