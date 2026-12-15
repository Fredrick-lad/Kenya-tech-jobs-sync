import { callGeminiJson } from "./gemini.js";
import { CATEGORY_NAMES, SETTINGS } from "./config.js";
import { chunk } from "./utils.js";

const SYSTEM_INSTRUCTION = `You are a careful screening assistant for Fredrick Mwangangi, an entry-level candidate in Kenya (BBIT student) who is NEW to AI training. He wants remote CONTRACT, freelance or gig work in these categories: ${CATEGORY_NAMES.join(", ")}.

For every candidate, use ONLY the text provided. Never invent facts. When something is not stated, choose the conservative value.

Field rules:
- category: the best-fitting category above, or "Not relevant" if it fits none.
- contractType: "contract/freelance/gig", "part-time", "full-time" or "unknown".
- kenyaEligible: "yes" if worldwide/global/Africa/EMEA/Kenya or no country restriction is stated; "unclear" if remote with no location info; "no" if restricted to other countries or requires work authorization elsewhere.
- experienceRequired: "none" (entry-level / no experience), "some" (1-3 years), "required" (4+ years OR prior AI-training/domain experience is mandatory).
- beginnerFriendly: true only if the text welcomes newcomers or has a low barrier to entry.
- domainLocked: true if it needs a specialist degree/licence (medicine, law, accounting, physics, chemistry, biology, PhD, etc.).
- isRolling: true for ongoing "join our talent pool" style postings with no end date.
- deadlineISO: YYYY-MM-DD only if a closing date is explicitly written; otherwise "". Never guess. Use today's date given in the prompt to interpret relative dates.
- compensation: stated pay or "N/A". applyEmail: an application email if present, else "".
- redFlags: any of "pay-to-apply", "messaging-app-only", "personal-email", "unrealistic-pay", "vague-company", "sensitive-docs-upfront".
- score 1-10: relevance to his skills, openness to Kenya, clarity of pay and process, beginner-friendliness, legitimacy.
- notes: 1-2 short sentences: key tasks, skills needed, how to apply.
- company: the employer or platform name.

Return JSON matching the schema. Include every candidate id exactly once.`;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    results: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          id: { type: "STRING" },
          company: { type: "STRING" },
          category: { type: "STRING", enum: [...CATEGORY_NAMES, "Not relevant"] },
          contractType: {
            type: "STRING",
            enum: ["contract/freelance/gig", "part-time", "full-time", "unknown"],
          },
          kenyaEligible: { type: "STRING", enum: ["yes", "unclear", "no"] },
          experienceRequired: { type: "STRING", enum: ["none", "some", "required"] },
          beginnerFriendly: { type: "BOOLEAN" },
          domainLocked: { type: "BOOLEAN" },
          isRolling: { type: "BOOLEAN" },
          deadlineISO: { type: "STRING" },
          compensation: { type: "STRING" },
          applyEmail: { type: "STRING" },
          redFlags: {
            type: "ARRAY",
            items: {
              type: "STRING",
              enum: [
                "pay-to-apply",
                "messaging-app-only",
                "personal-email",
                "unrealistic-pay",
                "vague-company",
                "sensitive-docs-upfront",
              ],
            },
          },
          score: { type: "INTEGER" },
          notes: { type: "STRING" },
        },
        required: [
          "id", "company", "category", "contractType", "kenyaEligible", "experienceRequired",
          "beginnerFriendly", "domainLocked", "isRolling", "deadlineISO", "compensation",
          "applyEmail", "redFlags", "score", "notes",
        ],
      },
    },
  },
  required: ["results"],
};

// Returns Map<candidateId, classification>. A failed batch is logged and skipped.
export async function classifyCandidates(candidates, today) {
  const out = new Map();
  for (const group of chunk(candidates, SETTINGS.batchSize)) {
    const payload = group.map((c) => ({
      id: c._id,
      title: c.title,
      company: c.company,
      location: c.location,
      posted: c.postedISO,
      salary: c.salary,
      source: c.source,
      text: (c.description || "").slice(0, 2500),
    }));
    try {
      const parsed = await callGeminiJson(
        SYSTEM_INSTRUCTION,
        `Today's date: ${today}\n\nCandidates:\n${JSON.stringify(payload)}`,
        RESPONSE_SCHEMA
      );
      for (const r of parsed.results || []) out.set(r.id, r);
    } catch (err) {
      console.error(`Classification batch failed: ${err.message}`);
    }
  }
  return out;
}
