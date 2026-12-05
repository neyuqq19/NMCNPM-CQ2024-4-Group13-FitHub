import { HttpException, HttpStatus, Injectable } from "@nestjs/common";
import { getAppConfig } from "../../config/configuration";

const IN_FLIGHT_TTL_MS = 60_000;
const MAX_TRACKED_KEYS = 1000;

/**
 * Single-instance in-memory rate limiter & concurrency guard cho các endpoint AI.
 * Lưu ý triển khai: chỉ áp dụng cho kiến trúc single-instance; nếu scale ngang nhiều
 * node backend cần chuyển bộ đếm sang Redis hoặc bảng đếm tập trung trong DB.
 */
@Injectable()
export class AiRateLimiter {
  private readonly windows = new Map<string, number[]>();
  private readonly inFlight = new Map<string, number>();

  private pruneStaleWindows(now: number, windowMs: number) {
    if (this.windows.size <= MAX_TRACKED_KEYS) return;
    for (const [k, ts] of this.windows.entries()) {
      const fresh = ts.filter((t) => now - t < windowMs);
      if (fresh.length === 0) {
        this.windows.delete(k);
      } else {
        this.windows.set(k, fresh);
      }
    }
  }

  acquire(memberId: string, routeKey: string): () => void {
    const key = `${memberId}:${routeKey}`;
    const now = Date.now();
    const activeSince = this.inFlight.get(key);
    if (activeSince !== undefined && now - activeSince < IN_FLIGHT_TTL_MS) {
      throw new HttpException(
        {
          code: "AI_RATE_LIMITED",
          message: "Yêu cầu AI trước đó đang được xử lý. Vui lòng chờ hoàn tất.",
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const { rateLimitMax, rateLimitWindowMs } = getAppConfig().ai;
    const timestamps = (this.windows.get(key) ?? []).filter(
      (t) => now - t < rateLimitWindowMs,
    );

    if (timestamps.length >= rateLimitMax) {
      this.windows.set(key, timestamps);
      throw new HttpException(
        {
          code: "AI_RATE_LIMITED",
          message: "Bạn đã gửi quá nhiều yêu cầu AI trong thời gian ngắn. Vui lòng thử lại sau.",
          retryAt: new Date(timestamps[0] + rateLimitWindowMs).toISOString(),
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    timestamps.push(now);
    this.windows.set(key, timestamps);
    this.pruneStaleWindows(now, rateLimitWindowMs);
    this.inFlight.set(key, now);

    return () => {
      if (this.inFlight.get(key) === now) {
        this.inFlight.delete(key);
      }
    };
  }
}
