import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";
import { NotificationsService } from "./notifications.service";

export const DEFAULT_REMINDER_INTERVAL_MS = 60_000;
const MIN_REMINDER_INTERVAL_MS = 10_000;

/** Bật khi REMINDER_DISPATCH_ENABLED=true (mặc định tắt để test unit/tích hợp không bị chạy nền). */
export function reminderSchedulerConfig(env: NodeJS.ProcessEnv = process.env) {
  const enabled = env.REMINDER_DISPATCH_ENABLED?.trim().toLowerCase() === "true";
  const raw = Number(env.REMINDER_DISPATCH_INTERVAL_MS);
  const intervalMs =
    Number.isInteger(raw) && raw > 0 ? Math.max(raw, MIN_REMINDER_INTERVAL_MS) : DEFAULT_REMINDER_INTERVAL_MS;
  return { enabled, intervalMs };
}

/**
 * UC16 — chạy nền định kỳ: bổ sung nhắc hạn gói 7d/3d còn thiếu rồi gửi các lịch nhắc đến hạn
 * (cả nhắc lịch PT 24h/2h). Admin vẫn có thể gọi tay POST /api/notifications/dispatch-due.
 */
@Injectable()
export class ReminderScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReminderScheduler.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(@Inject(NotificationsService) private readonly notifications: NotificationsService) {}

  onModuleInit() {
    const { enabled, intervalMs } = reminderSchedulerConfig();
    if (!enabled) return;
    this.timer = setInterval(() => void this.tick(), intervalMs);
    this.timer.unref?.();
    this.logger.log(`Reminder dispatcher every ${intervalMs / 1000}s`);
    void this.tick();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Một lượt quét; bỏ qua nếu lượt trước chưa xong. Không bao giờ ném lỗi ra ngoài. */
  async tick(now = new Date()) {
    if (this.running) return null;
    this.running = true;
    try {
      const sync = await this.notifications.syncMembershipExpiryReminders(now);
      const result = await this.notifications.processDueReminders({ now });
      if (sync.scheduled || result.due)
        this.logger.log(
          `expiry reminders created ${sync.scheduled}; due ${result.due}, sent ${result.sent}, ` +
            `deferred ${result.deferred}, skipped ${result.skipped}, cancelled ${result.cancelled}`,
        );
      return { sync, result };
    } catch (error) {
      this.logger.error(`Reminder dispatch failed: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    } finally {
      this.running = false;
    }
  }
}
