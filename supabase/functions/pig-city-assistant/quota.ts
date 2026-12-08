export function resolveServiceApiKey(secretKeysJson: string | undefined, legacyServiceRoleKey: string | undefined): string | null {
  if (secretKeysJson) {
    const keys: unknown = JSON.parse(secretKeysJson);
    if (typeof keys !== "object" || keys === null || Array.isArray(keys)) {
      throw new Error("SUPABASE_SECRET_KEYS must be a JSON object.");
    }
    const defaultKey = (keys as Record<string, unknown>).default;
    if (typeof defaultKey !== "string" || !defaultKey.startsWith("sb_secret_")) {
      throw new Error("SUPABASE_SECRET_KEYS must contain a default secret key.");
    }
    return defaultKey;
  }
  if (legacyServiceRoleKey && legacyServiceRoleKey.split(".").length === 3) {
    return legacyServiceRoleKey;
  }
  return null;
}

export async function consumeAssistantQuota(
  supabaseUrl: string,
  serviceApiKey: string,
  subjectHash: string,
  requestLimit: number,
  fetcher: typeof fetch = fetch
): Promise<boolean> {
  const response = await fetcher(`${supabaseUrl}/rest/v1/rpc/consume_pigcity_assistant_quota`, {
    method: "POST",
    headers: {
      apikey: serviceApiKey,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      p_subject_hash: subjectHash,
      p_request_limit: requestLimit,
      p_window_seconds: 3600
    })
  });
  if (!response.ok) {
    throw new Error(`Quota RPC returned HTTP ${response.status}: ${await response.text()}`);
  }
  const result: unknown = await response.json();
  if (typeof result !== "boolean") {
    throw new Error("Quota RPC returned an invalid response.");
  }
  return result;
}
