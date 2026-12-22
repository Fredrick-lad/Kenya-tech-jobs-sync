import { env, SETTINGS, googleEnabled } from "./config.js";
import { CATEGORY_NAMES } from "./config.js";
import { todayISO, normalizeUrl } from "./utils.js";
import { gatherCandidates } from "./sources/index.js";
import { prefilter, isEligible } from "./rules.js";
import { verifyCandidate } from "./verify.js";
import { classifyCandidates } from "./classify.js";
import { generateApplicationMaterials } from "./materials.js";
import * as notion from "./notion.js";
import * as google from "./google.js";

function assertEnv() {
  const missing = ["GEMINI_API_KEY", "NOTION_TOKEN", "NOTION_DATABASE_ID"].filter(
    (k) => !env[k]
  );
  if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
}

async function main() {
  assertEnv();
  const today = todayISO();
  const stats = { fetched: 0, prefiltered: 0, closed: 0, rejected: {}, saved: 0, cvs: 0, drafts: 0 };

  await notion.ensureSchema();
  const existing = await notion.loadExistingKeys();

  // 1. Gather from every source (each isolated).
  const raw = await gatherCandidates();
  stats.fetched = raw.length;

  // 2. Dedupe + free keyword prefilter (no AI calls yet).
  const seen = new Set();
  const candidates = [];
  for (const c of raw) {
    c.url = normalizeUrl(c.url);
    if (!c.url || seen.has(c.url) || existing.has(c.url)) continue;
    seen.add(c.url);
    const categories = prefilter(c);
    if (!categories) continue;
    c.priority = Math.min(...categories.map((n) => CATEGORY_NAMES.indexOf(n)));
    candidates.push(c);
  }
  stats.prefiltered = candidates.length;

  // 3. Best categories first, then newest; cap what we send to Gemini.
  candidates.sort(
    (a, b) => a.priority - b.priority || String(b.postedISO).localeCompare(String(a.postedISO))
  );
  const shortlist = candidates.slice(0, SETTINGS.maxCandidates);

  // 4. Verify aggregator listings against their original page; feeds and ATS provide current listings.
  const open = [];
  for (const c of shortlist) {
    if (c.sourceType === "public-api") {
      const v = await verifyCandidate(c);
      if (!v.open) {
        stats.closed += 1;
        continue;
      }
      c.verified = v.verified;
      if (v.text) c.description = v.text;
    } else {
      c.verified = true;
    }
    c._id = `c${open.length}`;
    open.push(c);
  }

  // 5. Classify + score with Gemini, then enforce rules in code.
  const results = await classifyCandidates(open, today);
  const accepted = [];
  for (const c of open) {
    const r = results.get(c._id);
    const verdict = isEligible(c, r, today);
    if (!verdict.ok) {
      stats.rejected[verdict.reason] = (stats.rejected[verdict.reason] || 0) + 1;
      continue;
    }
    accepted.push({
      role: c.title,
      company: r.company || c.company || "N/A",
      category: r.category,
      location: c.location || "Remote",
      compensation: r.compensation && r.compensation !== "" ? r.compensation : c.salary || "N/A",
      deadlineISO: verdict.deadlineISO,
      deadline: verdict.deadlineISO || (r.isRolling ? "Rolling" : "N/A"),
      isRolling: r.isRolling,
      link: c.url,
      source: c.source,
      notes: r.notes,
      kenyaEligible: r.kenyaEligible,
      beginnerFriendly: r.beginnerFriendly,
      redFlags: r.redFlags || [],
      applyEmail: r.applyEmail || "",
      score: verdict.finalScore,
      verified: c.verified,
    });
  }
  accepted.sort((a, b) => b.score - a.score);

  // 6. Save to Notion; build CV + Gmail draft only for the strongest few.
  const token = googleEnabled() ? await google.getGoogleAccessToken() : null;
  if (!token) console.log("Google OAuth not fully configured: skipping CVs and Gmail drafts.");

  let materialsMade = 0;
  for (const item of accepted) {
    await notion.createJobPage(item);
    stats.saved += 1;

    if (
      token &&
      item.score >= SETTINGS.minScoreMaterials &&
      materialsMade < SETTINGS.maxMaterialsPerRun
    ) {
      materialsMade += 1;
      try {
        const materials = await generateApplicationMaterials(item);
        const file = await google.uploadCvToGoogleDrive(token, item, materials.resumeMarkdown);
        stats.cvs += 1;
        await google.createGmailDraft(token, item, materials, file);
        stats.drafts += 1;
      } catch (err) {
        console.error(`CV/draft failed for "${item.role}" at "${item.company}": ${err.message}`);
      }
    }
  }

  console.log("Run summary:", JSON.stringify(stats, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
