import { env } from "./config.js";
import { fetchWithTimeout } from "./utils.js";

export const CLOSED_REGEX =
  /(no longer accepting|no longer available|position (has been )?filled|posting (has )?(expired|closed)|job (has )?(expired|closed)|applications? (are |is )?(now )?closed|this (job|position|role|listing) (is|has been) (closed|removed|filled)|not accepting (new )?applications)/i;
const NOT_FOUND_REGEX = /(page not found|404 not found|error 404|job not found)/i;

// Opens the real job page (via Jina Reader) and checks it is still live.
// If the page cannot be checked, we keep the job but mark it unverified.
export async function verifyCandidate(candidate) {
  try {
    const res = await fetchWithTimeout(
      `https://r.jina.ai/${candidate.url}`,
      { headers: { Authorization: `Bearer ${env.JINA_API_KEY}`, Accept: "text/plain" } },
      30000
    );
    if (res.status === 404 || res.status === 410) {
      return { open: false, verified: true, reason: "page not found" };
    }
    if (!res.ok) return { open: true, verified: false, text: "" };

    const text = (await res.text()).slice(0, 8000);
    if (CLOSED_REGEX.test(text)) return { open: false, verified: true, reason: "page says closed" };
    if (NOT_FOUND_REGEX.test(text.slice(0, 500))) {
      return { open: false, verified: true, reason: "page not found" };
    }
    return { open: true, verified: true, text };
  } catch {
    return { open: true, verified: false, text: "" };
  }
}
