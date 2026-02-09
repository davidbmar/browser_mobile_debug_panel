import type { DebugReport, PresignResponse } from "./types";

/**
 * Upload a debug report to S3 via two-step presigned URL flow.
 *
 * Step 1: POST to Lambda proxy to get presigned S3 PUT URL.
 * Step 2: PUT the JSON report directly to S3.
 *
 * @returns The S3 key where the report was stored.
 * @throws On network errors or non-OK responses.
 */
export async function uploadDebugReport(
  proxyUrl: string,
  report: DebugReport
): Promise<string> {
  // Step 1: Get presigned URL from Lambda
  const presignRes = await fetch(proxyUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      projectName: report.projectName,
      platform: report.platform,
      reportId: report.reportId,
    }),
  });

  if (!presignRes.ok) {
    const text = await presignRes.text().catch(() => "");
    throw new Error(`Presign request failed (${presignRes.status}): ${text}`);
  }

  const { uploadUrl, key } = (await presignRes.json()) as PresignResponse;

  // Step 2: PUT JSON report directly to S3
  const uploadRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(report),
  });

  if (!uploadRes.ok) {
    const text = await uploadRes.text().catch(() => "");
    throw new Error(`S3 upload failed (${uploadRes.status}): ${text}`);
  }

  return key;
}
