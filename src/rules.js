import { CATEGORIES, CATEGORY_NAMES, SETTINGS } from "./config.js";
import { daysBetween, isISODate } from "./utils.js";

const HARD_SENIOR = /\b(sr\.?|principal|staff|head of|director|vp|vice president|chief|architect)\b/i;
const SOFT_SENIOR = /\b(senior|manager|lead)\b/i;
const JUNIOR_OVERRIDE =
  /\b(junior|jr\.?|intern|trainee|entry[- ]level|assistant|associate|evaluator|annotator|rater|trainer|data entry)\b/i;
const JUNIOR_SIGNAL =
  /\b(junior|jr\.?|entry[- ]level|intern|graduate|trainee|associate|contract|contractor|freelance|part[- ]time|gig)\b/i;

const GEO_RESTRICTED =
  /\b(united states only|(?:usa?|u\.s\.a?\.?|uk|canada|europe|eu)\s+only|(?:us|uk|eu|canada)[- ]based only|must (?:be based|reside|live) in (?:the )?(?:us|u\.s\.|united states|uk|canada|eu)\b|us citizens? only|north america only|americas only)\b/i;
const EXCLUDED_DOMAIN_TITLE =
  /\b(physical sciences?|physics|astrophysics|chemistry|materials science|biology|medical|physician|nurse|healthcare|legal|lawyer|attorney|juris doctor|phd)\b/i;

export function isSeniorTitle(title = "") {
  if (HARD_SENIOR.test(title)) return true;
  return SOFT_SENIOR.test(title) && !JUNIOR_OVERRIDE.test(title);
}

export function matchCategories(text = "") {
  return CATEGORIES.filter((c) => c.keywords.test(text)).map((c) => c.name);
}

// Cheap, free gate that runs BEFORE any Gemini call. Returns matched categories or null.
export function prefilter(candidate) {
  const title = candidate.title || "";
  const description = candidate.description || "";
  if (!title) return null;
  if (isSeniorTitle(title)) return null;
  if (EXCLUDED_DOMAIN_TITLE.test(title)) return null;
  if (GEO_RESTRICTED.test(`${title} ${candidate.location || ""} ${description.slice(0, 1500)}`)) {
    return null;
  }

  const haystack =
    candidate.sourceType === "search" ? `${title} ${description.slice(0, 600)}` : title;
  const categories = matchCategories(haystack);
  if (categories.length === 0) return null;

  // Plain "developer" titles are everywhere: only keep entry-level / contract-style ones.
  const onlyDev = categories.every((c) => c === "Junior Dev Contract");
  if (onlyDev && !JUNIOR_SIGNAL.test(`${title} ${description.slice(0, 400)}`)) return null;

  return categories;
}

// Final decision after Gemini classification. Dates and eligibility are enforced here, in code.
export function isEligible(candidate, result, today) {
  if (!result) return { ok: false, reason: "unclassified" };
  if (!CATEGORY_NAMES.includes(result.category)) return { ok: false, reason: "not a target category" };
  if (result.domainLocked) return { ok: false, reason: "needs specialist domain/degree" };
  if (result.kenyaEligible === "no") return { ok: false, reason: "not open to Kenya" };
  if (result.experienceRequired === "required") return { ok: false, reason: "experience required" };
  if (!SETTINGS.allowFullTime && result.contractType === "full-time") {
    return { ok: false, reason: "full-time role" };
  }

  const flags = result.redFlags || [];
  if (flags.includes("pay-to-apply") || flags.includes("sensitive-docs-upfront")) {
    return { ok: false, reason: "scam red flag" };
  }

  const deadlineISO = isISODate(result.deadlineISO) ? result.deadlineISO : "";
  if (deadlineISO && deadlineISO < today) return { ok: false, reason: "deadline passed" };

  if (
    !deadlineISO &&
    !result.isRolling &&
    !candidate.authoritative &&
    candidate.postedISO &&
    daysBetween(candidate.postedISO, today) > SETTINGS.maxPostingAgeDays
  ) {
    return { ok: false, reason: "posting too old" };
  }

  const finalScore = Math.min(10, Number(result.score || 0) + (result.beginnerFriendly ? 1 : 0));
  if (finalScore < SETTINGS.minScoreSave) return { ok: false, reason: "score too low" };

  return { ok: true, deadlineISO, finalScore };
}
