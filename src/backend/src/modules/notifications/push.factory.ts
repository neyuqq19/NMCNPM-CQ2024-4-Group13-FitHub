import type { ServiceAccount } from "firebase-admin/app";
import { FcmPushAdapter } from "./fcm-push.adapter";
import { SimulatedPushAdapter, type PushAdapter } from "./push.adapter";

/** Railway can supply JSON directly; local development can use a private file. */
export function createPushAdapter(env: NodeJS.ProcessEnv = process.env): PushAdapter {
  const json = env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  const path = env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim();
  if (!json && !path) return new SimulatedPushAdapter();
  try {
    if (json) {
      const account = JSON.parse(json);
      if (!account || account.type !== "service_account" ||
          ![account.project_id, account.client_email, account.private_key].every(v => typeof v === "string" && v.trim()))
        throw new Error("Invalid account");
      return new FcmPushAdapter(account as ServiceAccount);
    }
    return new FcmPushAdapter(path!);
  } catch {
    // SDK/JSON errors may contain credential fragments. Never propagate those bodies.
    throw new Error("Firebase push configuration is invalid. Check FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_SERVICE_ACCOUNT_PATH.");
  }
}
