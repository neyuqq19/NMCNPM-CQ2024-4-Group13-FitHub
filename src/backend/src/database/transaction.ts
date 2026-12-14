import { Prisma, PrismaClient } from "@prisma/client";
import { ServiceUnavailableException } from "@nestjs/common";

type TransactionOptions = {
  maxWait?: number;
  timeout?: number;
  isolationLevel?: Prisma.TransactionIsolationLevel;
};

// Allow short request bursts to drain, but stop persistent contention with a safe 503.
const MAX_START_ATTEMPTS = 5;

/** Retry acquisition only, before the business callback ever ran.
 * Never replay writes, an execution timeout, or a failed commit.
 */
export async function transactionWithStartRetry<T>(
  db: PrismaClient,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
  options?: TransactionOptions,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    let started = false;
    try {
      return await db.$transaction(async tx => {
        started = true;
        return work(tx);
      }, options);
    } catch (error) {
      const acquisitionTimeout = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2028" &&
        /Unable to start a transaction/.test(String(error.meta?.error ?? error.message));
      if (started || !acquisitionTimeout) throw error;
      if (attempt + 1 >= MAX_START_ATTEMPTS) throw new ServiceUnavailableException({
        code: "TRANSACTION_BUSY",
        message: "Hệ thống đang bận xử lý yêu cầu khác. Vui lòng thử lại sau.",
      });
      // Give the contending transaction time to commit/release its connection.
      await new Promise(resolve => setTimeout(resolve, 50 * (attempt + 1)));
    }
  }
}
