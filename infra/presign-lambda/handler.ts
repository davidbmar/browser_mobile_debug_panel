import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const BUCKET = process.env.BUCKET_NAME || "";
const REGION = process.env.AWS_REGION || "us-east-1";
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*";
const PRESIGN_EXPIRES = 300; // 5 minutes

const s3 = new S3Client({ region: REGION });

interface APIGatewayEvent {
  httpMethod: string;
  body: string | null;
  headers: Record<string, string>;
}

interface APIGatewayResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

/** Sanitize input to alphanumeric, hyphens, and underscores only. */
function sanitize(input: string): string {
  return input.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
}

/** Format current date/time for S3 key. */
function dateKey(): { dateFolder: string; timePrefix: string } {
  const now = new Date();
  const dateFolder = now.toISOString().slice(0, 10); // YYYY-MM-DD
  const timePrefix = now.toISOString().slice(11, 19).replace(/:/g, ""); // HHMMSS
  return { dateFolder, timePrefix };
}

function corsHeaders(): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  };
}

function respond(statusCode: number, body: unknown): APIGatewayResponse {
  return {
    statusCode,
    headers: corsHeaders(),
    body: JSON.stringify(body),
  };
}

export async function handler(event: APIGatewayEvent): Promise<APIGatewayResponse> {
  // Handle CORS preflight
  if (event.httpMethod === "OPTIONS") {
    return respond(200, {});
  }

  if (event.httpMethod !== "POST") {
    return respond(405, { error: "Method not allowed" });
  }

  if (!BUCKET) {
    return respond(500, { error: "BUCKET_NAME not configured" });
  }

  // Parse body
  let projectName: string;
  let platform: string;
  let reportId: string;

  try {
    const body = JSON.parse(event.body || "{}");
    projectName = sanitize(String(body.projectName || "unknown"));
    platform = sanitize(String(body.platform || "unknown"));
    reportId = sanitize(String(body.reportId || "unknown"));
  } catch {
    return respond(400, { error: "Invalid JSON body" });
  }

  // Build S3 key
  const { dateFolder, timePrefix } = dateKey();
  const key = `reports/${projectName}/${dateFolder}/${timePrefix}-${platform}-${reportId}.json`;

  try {
    const command = new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      ContentType: "application/json",
    });

    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: PRESIGN_EXPIRES });

    return respond(200, { uploadUrl, key });
  } catch (err) {
    console.error("Failed to generate presigned URL:", err);
    return respond(500, { error: "Failed to generate upload URL" });
  }
}
