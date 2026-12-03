import { HttpException, HttpStatus, Injectable } from "@nestjs/common";
import { getAppConfig } from "../../config/configuration";

@Injectable()
export class AiRateLimiter {
  private readonly windows = new Map<string, number[]>();
  private readonly inFlight = new Set<string>();

  acquire(memberId: string, routeKey: string): () => void {
    const key = `${memberId}:${routeKey}`;
    if (this.inFlight.has(key)) {
      throw new HttpException(
        {
          code: "AI_RATE_LIMITED",
          message: "Yêu cầu AI trước đó đang được xử lý. Vui lòng chờ hoàn tất.",
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const { rateLimitMax, rateLimitWindowMs } = getAppConfig().ai;
    const now = Date.now();
    const timestamps = (this.windows.get(key) ?? []).filter(
      (t) => now - t < rateLimitWindowMs,
    );

    if (timestamps.length >= rateLimitMax) {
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
    this.inFlight.add(key);

    return () => {
      this.inFlight.delete(key);
    };
  }
}
