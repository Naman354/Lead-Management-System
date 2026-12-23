import crypto from "node:crypto";

export const TEST_TOOLS_SECRET_HEADER = "x-test-tools-secret";

export function verifyTestToolsRequest(request: Request): Response | null {
  const configuredSecret = process.env.TEST_TOOLS_SECRET;
  if (!configuredSecret || !configuredSecret.trim()) {
    return Response.json(
      { error: "TEST_TOOLS_SECRET is not configured on the server." },
      { status: 500 }
    );
  }

  const providedSecret = request.headers.get(TEST_TOOLS_SECRET_HEADER);
  if (!providedSecret) {
    return Response.json(
      { error: "Missing test tools access secret." },
      { status: 401 }
    );
  }

  // Hash both sides before timingSafeEqual so differing lengths do not leak timing info.
  const expectedHash = crypto
    .createHash("sha256")
    .update(configuredSecret, "utf8")
    .digest();
  const providedHash = crypto
    .createHash("sha256")
    .update(providedSecret, "utf8")
    .digest();

  if (!crypto.timingSafeEqual(expectedHash, providedHash)) {
    return Response.json(
      { error: "Invalid test tools access secret." },
      { status: 401 }
    );
  }

  return null;
}
