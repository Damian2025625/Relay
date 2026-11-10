import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis;

/* Neon (Free plan) suspends the compute after ~5 minutes of inactivity and wakes it
   again on the next query. The wake-up can take a few seconds, which is longer than
   Prisma's default connect timeout, so the first query after an idle period fails with
   "Can't reach database server" (P1001).

   These codes are all transient connection problems, never logic errors, so it is safe
   to wait a moment and run the exact same query again. */
/* Transient connection problems, never logic errors, so it is safe to wait a
   moment and run the exact same query again. */
const RETRYABLE_CODES = new Set([
  "P1001", // Can't reach database server (compute waking up)
  "P1002", // Connection timed out
  "P1008", // Operation timed out
  "P1017", // Server has closed the connection
  "P2024", // Timed out fetching a new connection from the pool
  "P2028", // Transaction API error (connection dropped mid-transaction)
]);

/* A waking Neon compute usually surfaces as PrismaClientInitializationError with
   no errorCode at all, so we also match on the message. */
const RETRYABLE_MESSAGES = [
  "can't reach database server",
  "server was closed",
  "connection timed out",
  "operation timed out",
  "timed out fetching a new connection",
  "eof detected",
  "connection reset",
  "socket hang up",
  "terminating connection",
];

function isRetryable(error) {
  if (!error) return false;

  // P1010 (user denied) is an auth problem, not a transient one
  const code = error.code || error.errorCode;
  if (code === "P1010") return false;
  if (code && RETRYABLE_CODES.has(code)) return true;

  const message = String(error.message || "").toLowerCase();
  if (message && RETRYABLE_MESSAGES.some((m) => message.includes(m))) return true;

  // Initialization errors during a cold start are always connection related
  if (error.name === "PrismaClientInitializationError") return true;

  return false;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* Retry budget for a single query.
   Without a hard deadline a cold start plus connect_timeout could park a request
   (and its slot in the server) for minutes, which then starves every other request.
   A Neon wake-up only ever takes a few seconds, so anything past this is a real outage
   and the request should fail fast. */
const RETRY_BUDGET_MS = 12_000;
const MAX_ATTEMPTS = 5;
const BACKOFF_MS = [500, 1000, 2000, 4000];

/* Shared cold-start gate: when the database is unreachable every in-flight query fails
   the same way. Let one of them probe for recovery instead of opening five connections
   per request. Set when a failure starts, cleared once it expires. */
let coldUntil = 0;

function createClient() {
  const client = new PrismaClient();

  const withRetry = async (run) => {
    const started = Date.now();
    let attempt = 0;

    // Queue behind a probe that is already waiting for the database to come back
    while (coldUntil > Date.now()) {
      if (Date.now() - started >= RETRY_BUDGET_MS) break;
      await sleep(Math.min(coldUntil - Date.now(), 500));
    }

    // eslint-disable-next-line no-constant-condition
    while (true) {
      try {
        return await run();
      } catch (error) {
        attempt += 1;
        const spent = Date.now() - started;
        if (attempt >= MAX_ATTEMPTS || spent >= RETRY_BUDGET_MS || !isRetryable(error)) {
          throw error;
        }

        const wait = Math.min(BACKOFF_MS[attempt - 1] ?? 4000, RETRY_BUDGET_MS - spent);
        // Open the gate so concurrent requests wait for us rather than each retrying
        coldUntil = Date.now() + wait;
        await sleep(Math.max(0, wait));
      }
    }
  };

  return client.$extends({
    name: "relay-cold-start-retry",
    query: {
      $allModels: {
        $allOperations: async ({ args, query }) => withRetry(() => query(args)),
      },
    },
    // Raw queries bypass the model hooks, so wrap them explicitly
    client: {
      $queryRaw: (...args) => withRetry(() => client.$queryRaw(...args)),
      $queryRawUnsafe: (...args) => withRetry(() => client.$queryRawUnsafe(...args)),
    },
  });
}

const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
