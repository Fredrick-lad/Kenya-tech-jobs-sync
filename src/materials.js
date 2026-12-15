import { callGeminiJson } from "./gemini.js";
import { CANDIDATE_PROFILE } from "./profile.js";

const SYSTEM_INSTRUCTION = `You are a sharp career writer tailoring contract and job application materials for Fredrick Mwangangi, a Business Information Technology (BBIT) candidate in Kenya who is new to AI training.

Using ONLY the verified facts in the Candidate Profile, write a tailored introduction letter and a concise, ATS-friendly CV for the given opportunity.

ROLE ADAPTATION:
- AI Trainer / Evaluator, Data Annotation / Rater: analytical precision, rubric-based evaluation, UI/visual defect spotting, structured English writing, quality inspection work at the ICT Authority, and the Gemini-based evaluation pipeline he built. Be honest that he is newly entering AI training; present it as a strength (fresh, guideline-driven, quick learner) without claiming experience he lacks.
- Coding AI Trainer, Junior Dev Contract: Python, JavaScript, TypeScript, Java, SQL, React, Node.js; debugging and clean code; Clear View and the GitHub Actions pipeline as proof.
- Data Entry, Virtual Assistant / Ops: accuracy, SQL/MySQL hygiene, spreadsheet/CSV validation, inventory and serial-number logging.
- QA / Software Testing: acceptance testing, structured defect logs and checklists from the ICT Authority attachment; edge-case testing mindset.
- Technical Writing / Docs: clear standardized defect logs and support documentation; fluent technical English.
- Support (Remote): hardware/software troubleshooting and deployment support in schools; clear resolution documentation.

STRICT RULES:
- Never fabricate companies, degrees, certifications, paid AI-training jobs, or years of experience.
- Cover letter: 3 short paragraphs, confident, practical, ready to send.
- resumeMarkdown format:
  # Fredrick Mwangangi
  Contact line: Nakuru / Machakos, Kenya | Email | GitHub
  ## Professional Summary
  ## Core Evaluation & Technical Skills
  ## Experience
  ## Key Projects
  ## Education
- Short bullet points (- ...) starting with strong action verbs; must fit one page.
- If an application email appears in the notes, put it in recipientEmail; otherwise "N/A".

Return ONLY a JSON object with exactly these keys:
{"subject": "Application for <Role> - Fredrick Mwangangi", "recipientEmail": "string or N/A", "coverLetter": "string (use \\n\\n between paragraphs)", "resumeMarkdown": "string"}`;

export async function generateApplicationMaterials(item) {
  const prompt = [
    "=== CANDIDATE PROFILE ===",
    CANDIDATE_PROFILE,
    "",
    "=== TARGET OPPORTUNITY ===",
    `Role: ${item.role}`,
    `Company / Platform: ${item.company}`,
    `Category: ${item.category}`,
    `Location: ${item.location}`,
    `Compensation: ${item.compensation}`,
    `Deadline: ${item.deadline}`,
    `Link: ${item.link}`,
    `Notes / Requirements: ${item.notes}${item.applyEmail ? ` | Apply email: ${item.applyEmail}` : ""}`,
  ].join("\n");

  const parsed = await callGeminiJson(SYSTEM_INSTRUCTION, prompt);
  return {
    subject: parsed.subject || `Application for ${item.role} - Fredrick Mwangangi`,
    recipientEmail: parsed.recipientEmail || item.applyEmail || "N/A",
    coverLetter:
      parsed.coverLetter ||
      `Dear Hiring Team,\n\nI am writing to express my interest in the ${item.role} opportunity at ${item.company}.\n\nKind regards,\nFredrick Mwangangi`,
    resumeMarkdown: parsed.resumeMarkdown || CANDIDATE_PROFILE,
  };
}
