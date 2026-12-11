import { readFileSync } from "node:fs";
import { cert, getApps, initializeApp, type ServiceAccount } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import type { PushAdapter, PushMessage, PushSendOptions } from "./push.adapter";

/** Provider acceptance means FCM accepted the message, not that a handset displayed it. */
export class FcmPushAdapter implements PushAdapter {
  readonly mode = "FCM" as const;
  private readonly send: (message: PushMessage) => Promise<unknown>;
  constructor(source: string | ServiceAccount, send?: (message: PushMessage) => Promise<unknown>) {
    if (send) { this.send = send; return; }
    const name = "fithub-push";
    const app = getApps().find(a => a.name === name) ?? initializeApp({
      credential: cert(typeof source === "string" ? JSON.parse(readFileSync(source, "utf8")) : source),
    }, name);
    const messaging = getMessaging(app);
    this.send = message => messaging.send({ token: message.token,
      notification: { title: message.title, body: message.body }, data: message.data });
  }
  async sendPush(message: PushMessage, options: PushSendOptions = {}) {
    if (options.simulateFailure) throw new Error("PUSH_UNAVAILABLE");
    try { await this.send(message); }
    catch { throw new Error("PUSH_UNAVAILABLE"); }
  }
}
