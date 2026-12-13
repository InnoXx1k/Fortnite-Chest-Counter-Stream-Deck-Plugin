// Day summary to Discord through the user's own webhook.

export function cleanWebhook(v) {
  const s = String(v || "").trim();
  return /^https:\/\/(discord\.com|discordapp\.com|canary\.discord\.com|ptb\.discord\.com)\/api\/webhooks\/\d+\/[\w-]+$/.test(s) ? s : "";
}

/** Posts the day summary image to the webhook. */
export async function postDiscord(url, png, text) {
  const fd = new FormData();
  fd.append("payload_json", JSON.stringify({ content: text || "", allowed_mentions: { parse: [] } }));
  fd.append("files[0]", new Blob([png], { type: "image/png" }), "chest-counter.png");
  const r = await fetch(url, { method: "POST", body: fd });
  return r.ok;
}
