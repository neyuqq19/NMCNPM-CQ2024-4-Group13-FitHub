import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { Injectable, Logger } from "@nestjs/common";
import { cert, getApps, initializeApp, type ServiceAccount } from "firebase-admin/app";
import { getMessaging, type Messaging } from "firebase-admin/messaging";

// PushAdapter hides the push provider (FCM in production) behind one method.
export const PUSH_ADAPTER = Symbol("PUSH_ADAPTER");

export interface PushMessage {
  token: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}
export interface PushSendOptions {
  // Demo / test switch to exercise the E1 path (push fails, inbox row stays).
  simulateFailure?: boolean;
}
export interface PushAdapter {
  readonly mode?: "SIMULATED" | "FCM";
  sendPush(message: PushMessage, options?: PushSendOptions): Promise<void>;
}

const fcmLogger = new Logger("FcmPushAdapter");
let cachedMessaging: Messaging | null = null;
let cachedCredentialKey: string | null = null;

function resolveCredentialKey(): string | null {
  const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (inlineJson) return `json:${inlineJson}`;
  const rawPath =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim() ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (!rawPath) return null;
  const candidates = path.isAbsolute(rawPath)
    ? [rawPath]
    : [
        path.resolve(process.cwd(), rawPath),
        path.resolve(__dirname, "../../..", rawPath),
      ];
  const resolved = candidates.find((candidate) => existsSync(candidate));
  return resolved ? `file:${resolved}` : null;
}

export function isFcmConfigured(): boolean {
  return resolveCredentialKey() !== null;
}

function getFirebaseMessaging(): Messaging | null {
  const key = resolveCredentialKey();
  if (!key) return null;
  if (cachedMessaging && cachedCredentialKey === key) return cachedMessaging;

  try {
    const rawJson = key.startsWith("json:")
      ? key.slice(5)
      : readFileSync(key.slice(5), "utf8");
    const serviceAccount = JSON.parse(rawJson) as ServiceAccount;
    const app =
      getApps()[0] ?? initializeApp({ credential: cert(serviceAccount) });
    cachedMessaging = getMessaging(app);
    cachedCredentialKey = key;
    return cachedMessaging;
  } catch (error) {
    fcmLogger.warn(
      `Failed to initialize Firebase Admin SDK; falling back to simulated push (${error instanceof Error ? error.message : "unknown error"}).`,
    );
    return null;
  }
}

/**
 * Sends real FCM push messages when a Firebase service account is configured,
 * and otherwise simulates delivery while supporting on-demand failure testing (BR04, E1).
 */
@Injectable()
export class SimulatedPushAdapter implements PushAdapter {
  async sendPush(message: PushMessage, options: PushSendOptions = {}) {
    if (options.simulateFailure || message.token.startsWith("invalid"))
      throw new Error(
        "Simulated FCM error: UNREGISTERED (thiết bị không nhận được thông báo đẩy).",
      );

    const messaging = getFirebaseMessaging();
    if (!messaging) return;

    await messaging.send({
      token: message.token,
      notification: {
        title: message.title,
        body: message.body,
      },
      data: message.data,
      android: {
        priority: "high",
      },
    });
  }
}
