import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");

function getConfig() {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3 || "";
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID || "";
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY || "";
  const region = process.env.AWS_REGION || "";
  const bucket = process.env.AWS_S3_BUCKET_NAME || "";
  return { endpoint, accessKeyId, secretAccessKey, region, bucket };
}

export function isObjectStorageConfigured() {
  const { endpoint, accessKeyId, secretAccessKey, region, bucket } = getConfig();
  return Boolean(endpoint && accessKeyId && secretAccessKey && region && bucket);
}

let cachedClient = null;
function getS3Client() {
  if (cachedClient) return cachedClient;
  const { endpoint, accessKeyId, secretAccessKey, region } = getConfig();
  cachedClient = new S3Client({
    region,
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true, // Needed by most S3-compatible stores (B2, R2, Wasabi)
  });
  return cachedClient;
}

function safeLocalPath(key) {
  const normalized = key.replace(/^\/+/, "").replace(/\.\./g, "");
  const resolved = path.resolve(UPLOAD_DIR, normalized);
  if (!resolved.startsWith(path.resolve(UPLOAD_DIR) + path.sep)) {
    throw new Error("Invalid storage key");
  }
  return resolved;
}

// --- Transient-failure retry -------------------------------------------------
// DNS lookups are not reliable on every network (multi-homed machines, mobile
// tethering, fresh CNAMEs). getaddrinfo failures come back as ENOTFOUND /
// EAI_AGAIN and the AWS SDK treats them as non-retryable, so a single dropped
// lookup used to surface as an immediate 500. Retry those ourselves.
const TRANSIENT_CODES = new Set([
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "EPIPE",
  "EHOSTUNREACH",
  "ENETUNREACH",
]);
const RETRY_DELAYS_MS = [300, 900, 2000];

function isTransient(err) {
  if (!err) return false;
  if (TRANSIENT_CODES.has(err.code) || TRANSIENT_CODES.has(err.errno)) return true;
  const text = `${err.name || ""} ${err.message || ""}`;
  return /TimeoutError|RequestTimeout|SlowDown|Throttling|ServiceUnavailable|getaddrinfo|socket hang up/i.test(
    text
  );
}

/** Marks a failure the caller can translate into a friendly "storage unreachable" message. */
export class StorageUnavailableError extends Error {
  constructor(cause) {
    super(cause?.message || "Object storage unreachable");
    this.name = "StorageUnavailableError";
    this.cause = cause;
    this.status = 502;
  }
}

async function withRetries(label, run) {
  let lastErr;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      return await run();
    } catch (err) {
      lastErr = err;
      if (attempt === RETRY_DELAYS_MS.length || !isTransient(err)) break;
      const delay = RETRY_DELAYS_MS[attempt];
      console.warn(
        `[storage] ${label} failed (${err.code || err.name || "error"}), ` +
          `retry ${attempt + 1}/${RETRY_DELAYS_MS.length} in ${delay}ms`
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  if (isTransient(lastErr)) throw new StorageUnavailableError(lastErr);
  throw lastErr;
}

export async function putStoredFile(key, buffer, contentType = "application/octet-stream") {
  if (isObjectStorageConfigured()) {
    const { bucket } = getConfig();
    await withRetries(`put ${key}`, () =>
      getS3Client().send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: buffer,
          ContentType: contentType,
        })
      )
    );
    return;
  }

  const localPath = safeLocalPath(key);
  await mkdir(path.dirname(localPath), { recursive: true });
  await writeFile(localPath, buffer);
}

export async function getStoredFile(key) {
  if (isObjectStorageConfigured()) {
    const { bucket } = getConfig();
    try {
      const res = await withRetries(`get ${key}`, () =>
        getS3Client().send(
          new GetObjectCommand({
            Bucket: bucket,
            Key: key,
          })
        )
      );
      if (res.Body) {
        const bytes = await res.Body.transformToByteArray();
        return Buffer.from(bytes);
      }
    } catch (err) {
      if (err?.name !== "NoSuchKey" && err?.$metadata?.httpStatusCode !== 404) {
        console.warn("Object storage get failed, checking local fallback:", err?.message || err);
      }
    }
  }

  try {
    const localPath = safeLocalPath(key);
    return await readFile(localPath);
  } catch {
    return null;
  }
}

export async function deleteStoredFile(key) {
  if (isObjectStorageConfigured()) {
    const { bucket } = getConfig();
    try {
      await withRetries(`delete ${key}`, () =>
        getS3Client().send(
          new DeleteObjectCommand({
            Bucket: bucket,
            Key: key,
          })
        )
      );
    } catch {}
    return;
  }

  try {
    const localPath = safeLocalPath(key);
    await unlink(localPath);
  } catch {}
}
