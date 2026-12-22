import { fetchWithTimeout } from "./utils.js";

export const CLOSED_REGEX =
  /(no longer accepting|no longer available|position (has been )?filled|posting (has )?(expired|closed)|job (has )?(expired|closed)|applications? (are |is )?(now )?closed|this (job|position|role|listing) (is|has been) (closed|removed|filled)|not accepting (new )?applications)/i;
const NOT_FOUND_REGEX = /(page not found|404 not found|error 404|job not found)/i;

// Opens the original job page directly. If it cannot be checked, keep it unverified.
export async function verifyCandidate(candidate) {
  try {
    const res = await fetchWithTimeout(candidate.url, { headers: { Accept: "text/html,application/xhtml+xml,text/plain" } }, 20000);
    if (res.status === 404 || res.status === 410) {
      return { open: false, verified: true, reason: "page not found" };
    }
    if (!res.ok) return { open: true, verified: false, text: "" };

    const text = (await res.text()).replace(/<[^>]*>/g, " ").slice(0, 8000);
    if (CLOSED_REGEX.test(text)) return { open: false, verified: true, reason: "page says closed" };
    if (NOT_FOUND_REGEX.test(text.slice(0, 500))) {
      return { open: false, verified: true, reason: "page not found" };
    }
    return { open: true, verified: true, text };
  } catch {
    return { open: true, verified: false, text: "" };
  }
}
