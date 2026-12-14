const JINA_API_KEY = process.env.JINA_API_KEY;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const NOTION_TOKEN = process.env.NOTION_TOKEN;
const NOTION_DATABASE_ID =
  process.env.NOTION_DATABASE_ID || "42e338f3e31b801caaedcf18e4ea29e4";

// Google OAuth2 credentials (used for both Gmail drafts & Google Drive CV uploads)
const GMAIL_CLIENT_ID = process.env.GMAIL_CLIENT_ID;
const GMAIL_CLIENT_SECRET = process.env.GMAIL_CLIENT_SECRET;
const GMAIL_REFRESH_TOKEN = process.env.GMAIL_REFRESH_TOKEN;
const DRAFT_TO_EMAIL = process.env.DRAFT_TO_EMAIL || "leo707679@gmail.com";
const DRIVE_FOLDER_ID = process.env.DRIVE_FOLDER_ID || "";

// Gemini models tried in order (with retries on transient 503/429 errors)
const GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-2.5-flash"];

// Grounded candidate profile used by Gemini to tailor resumes & cover letters
const CANDIDATE_PROFILE = `
Name: Fredrick Mwangangi
Location: Nakuru / Machakos, Kenya (Available for Global Remote Contracts & Kenyan On-site/Hybrid Roles)
Email: ${DRAFT_TO_EMAIL}
GitHub: https://github.com/Fredrick-lad

EDUCATION:
- Bachelor of Business Information Technology (BBIT), Kabarak University, Nakuru (2022 – Expected Dec 2027)
- Kenya Certificate of Secondary Education (KCSE), Mukaa Boys High School (2017 – 2021)

EXPERIENCE:
- ICT Attaché (Industrial Attachment), ICT Authority (ICTA), Nyeri County (Sep 2026 – Nov 2026)
  - Executed structured hardware/software quality inspections, technical acceptance testing, and deployment of laptops and interactive boards across schools in Mathira East, Mathira West, and Nyeri Town under the Digital Literacy Programme (DLP).
  - Diagnosed and resolved office IP-PBX/VoIP telephony issues, LAN/WAN connectivity, and end-user workstation problems.
  - Authored clear, standardized technical acceptance checklists, asset inventories, and defect/resolution logs.

TECHNICAL & ANALYTICAL SKILLS:
- AI & Technical Evaluation: LLM response & code evaluation, rubric-based quality assurance, visual/UI consistency inspection, structured defect reporting, technical prompt/edge-case testing, English technical writing.
- Software & Web Development: JavaScript (ES6+), TypeScript, Python, Java, SQL, HTML5, CSS3, React.js, Next.js, Node.js, Express.js, Bootstrap 5, Tailwind CSS, Capacitor.
- Databases, Cloud & Automation: MySQL, MariaDB, PocketBase, Docker, Git/GitHub, GitHub Actions, REST APIs, Gemini API, Notion API, Make.com.
- Networking & IT Support: LAN/WAN troubleshooting, IP addressing, Wi-Fi configuration, IP-PBX/VoIP telephony, Linux (Ubuntu/Fedora) & Windows 10/11 administration.

KEY PROJECTS:
- Automated Technical Job & AI Evaluation Pipeline: Built a Node.js and GitHub Actions automation integrating Jina Search API, Gemini structured JSON evaluation, Notion API, and Gmail/Drive OAuth2.
- Clear View (Personal Finance & Envelope Budgeting App): Full-stack web and Android application built with React, TypeScript, Node.js, Express.js, MySQL, and Capacitor with M-Pesa transaction parsing and JWT cookie authentication.
- Dockerized Inventory CRUD Microservice: Containerized Python Flask and MySQL backend service deployed on Linux.
`.trim();

const SEARCH_QUERIES = [
  // Track 1: Kenyan Entry-Level, Internships & Industrial Attachments
  "Kenya IT internship software developer intern entry level junior 2026",
  "Kenya industrial attachment ICT computer science business IT graduate trainee 2026",
  "Kenya IT support helpdesk technician intern attachment networking LAN WAN 2026",
  "junior software engineer frontend backend data analyst intern remote Kenya",

  // Track 2: Global Remote AI Training, LLM/Code Evaluation & Data Annotation Contracts
  'site:micro1.ai/jobs ("AI Trainer" OR "Evaluator" OR "Coding" OR "Generalist" OR "Software") "Global" OR "Remote"',
  '("AI Trainer" OR "Visual Evaluator" OR "RLHF" OR "AI Data Trainer") ("Global" OR "Worldwide" OR "Kenya") remote contractor',
  '("Coding AI Trainer" OR "AI Code Evaluator" OR "LLM Evaluator" OR "Software Engineering" AI trainer) ("Global" OR "Worldwide" OR "Remote")',
  '(site:outlier.ai OR site:dataannotation.tech OR site:mindrift.ai OR site:alignerr.com OR site:mercor.com) ("Coding" OR "Generalist" OR "Evaluator" OR "Software" OR "IT") remote',
];

const SYSTEM_INSTRUCTION = `You are a practical technical-job and remote-contract filter for Fredrick Mwangangi, a Business Information Technology (BBIT) candidate based in Kenya with skills in software/web/app development (JavaScript, TypeScript, Python, Java, SQL, React, Node.js), AI/LLM/visual/code evaluation, data/systems analysis, office networking (LAN/WAN, VoIP), and IT support.

INCLUDE:
1. Traditional Early-Career Tech Roles (Kenya or Remote open to Kenya):
   - Internships, industrial attachments, graduate trainee programs, and entry-level, junior, associate, or assistant roles in IT support, help desk, networking, databases/data, QA/testing, automation, and software/web development (0–3 years experience).
2. AI Training, Evaluation & Annotation Contracts (MUST be Global, Worldwide, EMEA/Africa, or explicitly open to Kenya):
   - Generalist AI Trainer, Visual/Image Content Evaluator, Multimodal Evaluator, Data Annotator, Quality Rater, Prompt/Response Evaluator.
   - Coding / Software Engineering / Python / JavaScript / SQL / IT Support AI Trainers & Model Evaluators (even if listed as "Contractor", "Part-time", or "Freelance" with hourly rates).

EXCLUDE STRICTLY:
1. Geo-Locked Roles Not Open to Kenya:
   - Any listing stating "United States only", "US only", "Must be based in the US", "UK only", "Canada only", "EU only", or requiring US/UK/EU residency or work authorization.
2. Specialized Non-IT Domain Locks:
   - AI Trainer or specialist roles requiring degrees/expertise in Physics, Chemistry, Physical Sciences, Biology, Medicine/Healthcare (MD/RN), Law (JD), Accounting/CPA, or PhD-only academic research.
3. Senior / Management Locks:
   - Clear senior, lead, principal, staff, manager, head of department, director, or VP roles, or traditional roles explicitly demanding 4+ years of experience.
4. Non-technical sales, marketing, or customer-call-center roles with no IT, data, software, or AI-evaluation relevance.

Use only jobs present in the input. Do not invent listings or URLs. Return one JSON object with one top-level key: "listings".
Each listing object MUST have:
- company (string)
- role (string)
- category (one of: "AI Trainer / Evaluator", "Internship", "Industrial attachment", "Graduate trainee", "Entry-level", "Contract", "Full-Time")
- location (string, e.g., "Global, Fully Remote" or "Nairobi, Kenya")
- compensation (string, e.g., "$21 - $45/hr" or "N/A")
- deadline (string or "N/A")
- link (string)
- source (string, e.g., "micro1", "LinkedIn", "MyJobMag")
- notes (string: include why it fits, key requirements, remote eligibility confirmation, and any application email found)

If nothing matches, return {"listings":[]}. Output only valid JSON with no Markdown fences or extra text.`;

const APPLICATION_SYSTEM_INSTRUCTION = `You are a sharp technical career writer tailoring job and contract application materials for Fredrick Mwangangi, a Business Information Technology (BBIT) candidate in Kenya.

Using ONLY the verified facts in the Candidate Profile provided, write a tailored introduction letter and a tailored, concise, ATS-friendly CV for the given opportunity.

ROLE-ADAPTATION STRATEGY:
- If the role is an **AI Trainer, Visual Evaluator, LLM Evaluator, or Data/Code Annotation Contract**:
  - Emphasize analytical precision, attention to visual/textual detail, structured rubric adherence, experience inspecting hardware/UI/software defects at the ICT Authority, building automated LLM evaluation pipelines (Gemini API + Jina), and strong written English communication.
  - Frame the cover letter around reliability, fast guideline adoption, reproducible edge-case testing, and remote self-management.
- If the role is **Software/Web Development, IT Support, Networking, or Data/Systems**:
  - Emphasize full-stack builds (Clear View React/Node/MySQL/Capacitor app, Dockerized Python/MySQL microservice) and hands-on ICT Authority enterprise support (DLP hardware deployment, LAN/WAN, IP-PBX/VoIP, Linux/Windows).

STRICT RULES:
- Never fabricate companies, degrees, certifications, paid AI-training jobs, or years of experience not in the Candidate Profile.
- Keep the cover letter to 3 short paragraphs (clear, confident, practical, ready to send).
- Format resumeMarkdown cleanly using:
  # Fredrick Mwangangi
  Contact line: Nakuru / Machakos, Kenya | Email | GitHub
  ## Professional Summary
  ## Core Technical Skills
  ## Experience
  ## Key Projects
  ## Education
- Use short, punchy bullet points (- ...) starting with strong action verbs; keep the CV concise enough to fit cleanly on one page in Google Docs.
- If an application email appears in the job notes, extract it into recipientEmail; otherwise set recipientEmail to "N/A".

Return ONLY a single valid JSON object with these exact keys:
{
  "subject": "Application for <Role> - Fredrick Mwangangi",
  "recipientEmail": "string or N/A",
  "coverLetter": "string (use \\n\\n between paragraphs)",
  "resumeMarkdown": "string"
}
Output only the JSON object beginning with { and ending with }; never output Markdown code fences or extra commentary.`;

const ALLOWED_CATEGORIES = new Set([
  "AI Trainer / Evaluator",
  "Internship",
  "Industrial attachment",
  "Graduate trainee",
  "Entry-level",
  "Contract",
  "Full-Time",
]);

const SENIOR_TITLE_REGEX =
  /\b(sr\.?|principal|staff|head of|director|vp|vice president|chief|architect)\b/i;
const STRICT_SENIOR_OR_MANAGER_REGEX = /\b(senior|manager|lead)\b/i;
const JUNIOR_OVERRIDE_REGEX =
  /\b(junior|jr\.?|intern|internship|attachment|trainee|graduate|entry[- ]level|assistant|associate|evaluator|annotator)\b/i;
const HIGH_EXPERIENCE_REGEX = /\b([4-9]|\d{2,})\+?\s*(years?|yrs?)\b/i;
const ENTRY_EXPERIENCE_REGEX =
  /\b(0[-–]3|1[-–]3|2[-–]3|no experience|prior ai experience is not required|fresh graduate|intern|attachment|trainee|junior|entry[- ]level|assistant|associate)\b/i;

// Hard safety guards against US-only locks and non-IT PhD/domain locks
const GEO_RESTRICTED_REGEX =
  /\b(united states only|us only|u\.s\. only|must be based in the united states|must reside in the us|uk only|united kingdom only|canada only|europe only|eu only|us citizens only)\b/i;
const EXCLUDED_DOMAIN_REGEX =
  /\b(physical sciences?|physics|astrophysics|cosmology|chemistry|materials science|biology|medical|physician|nurse|healthcare|legal|lawyer|attorney|juris doctor|phd required)\b/i;

function isEligibleListing(item) {
  const role = String(item.role || "");
  const notes = String(item.notes || "");
  const location = String(item.location || "");
  const category = String(item.category || "");
  const combined = `${role} ${category} ${location} ${notes}`;

  // 1. Block geo-restricted roles (e.g., "Remote, United States only")
  if (GEO_RESTRICTED_REGEX.test(combined)) {
    return false;
  }

  // 2. Block specialized non-IT domain roles (e.g., "AI Trainer (Physical Sciences)")
  if (EXCLUDED_DOMAIN_REGEX.test(role) || EXCLUDED_DOMAIN_REGEX.test(notes)) {
    return false;
  }

  // 3. Block senior/executive leadership titles
  if (SENIOR_TITLE_REGEX.test(role)) {
    return false;
  }

  if (
    STRICT_SENIOR_OR_MANAGER_REGEX.test(role) &&
    !JUNIOR_OVERRIDE_REGEX.test(role)
  ) {
    return false;
  }

  // 4. Block 4+ years experience unless framed as entry/trainer/junior
  if (
    HIGH_EXPERIENCE_REGEX.test(combined) &&
    !ENTRY_EXPERIENCE_REGEX.test(combined)
  ) {
    return false;
  }

  return true;
}

function assertEnv() {
  const missing = [
    ["JINA_API_KEY", JINA_API_KEY],
    ["GEMINI_API_KEY", GEMINI_API_KEY],
    ["NOTION_TOKEN", NOTION_TOKEN],
  ]
    .filter(([, val]) => !val)
    .map(([key]) => key);

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}`
    );
  }
}

function googleOAuthEnabled() {
  return Boolean(GMAIL_CLIENT_ID && GMAIL_CLIENT_SECRET && GMAIL_REFRESH_TOKEN);
}

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatTextBlockToHtml(text = "") {
  return escapeHtml(text)
    .split(/\n{2,}/)
    .map(
      (para) =>
        `<p style="margin: 0 0 12px 0; line-height: 1.55;">${para.replace(
          /\n/g,
          "<br>"
        )}</p>`
    )
    .join("");
}

function formatInlineMarkdown(text = "") {
  return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

function markdownResumeToDocHtml(markdown = "") {
  const lines = String(markdown).split(/\r?\n/);
  const htmlParts = [];
  let inList = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      if (inList) {
        htmlParts.push("</ul>");
        inList = false;
      }
      continue;
    }

    if (/^[-*•]\s+/.test(line)) {
      if (!inList) {
        htmlParts.push('<ul style="margin: 4px 0 10px 20px; padding: 0;">');
        inList = true;
      }
      const itemText = line.replace(/^[-*•]\s+/, "");
      htmlParts.push(
        `<li style="margin-bottom: 4px; line-height: 1.4;">${formatInlineMarkdown(
          itemText
        )}</li>`
      );
      continue;
    }

    if (inList) {
      htmlParts.push("</ul>");
      inList = false;
    }

    if (line.startsWith("### ")) {
      htmlParts.push(
        `<h3 style="margin: 10px 0 3px 0; font-size: 11.5pt; color: #111827;">${formatInlineMarkdown(
          line.slice(4)
        )}</h3>`
      );
    } else if (line.startsWith("## ")) {
      htmlParts.push(
        `<h2 style="margin: 14px 0 6px 0; font-size: 12pt; text-transform: uppercase; letter-spacing: 0.4px; border-bottom: 1px solid #9ca3af; padding-bottom: 2px; color: #111827;">${formatInlineMarkdown(
          line.slice(3)
        )}</h2>`
      );
    } else if (line.startsWith("# ")) {
      htmlParts.push(
        `<h1 style="margin: 0 0 4px 0; font-size: 18pt; color: #111827;">${formatInlineMarkdown(
          line.slice(2)
        )}</h1>`
      );
    } else {
      htmlParts.push(
        `<p style="margin: 3px 0 6px 0; line-height: 1.45;">${formatInlineMarkdown(
          line
        )}</p>`
      );
    }
  }

  if (inList) {
    htmlParts.push("</ul>");
  }

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10.5pt;
      color: #1f2937;
      line-height: 1.45;
    }
  </style>
</head>
<body>
${htmlParts.join("\n")}
</body>
</html>`;
}

function toBase64Url(str) {
  return Buffer.from(str, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableGeminiError(status, errText = "") {
  return (
    status === 503 ||
    status === 429 ||
    /UNAVAILABLE|high demand|overloaded|RESOURCE_EXHAUSTED/i.test(errText)
  );
}

async function searchJobsWithJina(query, count = 8) {
  const url = new URL("https://s.jina.ai/");
  url.searchParams.set("q", query);
  url.searchParams.set("count", String(count));

  const res = await fetch(url.toString(), {
    method: "GET",
    headers: {
      Authorization: `Bearer ${JINA_API_KEY}`,
      Accept: "application/json",
      "X-Return-Format": "markdown",
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Jina search failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  if (Array.isArray(data.data)) {
    return data.data
      .map((item) =>
        [
          item.title ? `### ${item.title}` : "",
          item.url ? `URL: ${item.url}` : "",
          item.description || "",
          item.content ? item.content.slice(0, 2000) : "",
        ]
          .filter(Boolean)
          .join("\n")
      )
      .join("\n\n---\n\n");
  }

  return typeof data === "string" ? data : JSON.stringify(data);
}

async function searchAllQueriesWithJina(queries, countPerQuery = 8) {
  const sections = [];

  for (const query of queries) {
    const resultText = await searchJobsWithJina(query, countPerQuery);
    if (resultText && resultText.trim()) {
      sections.push(`=== QUERY: ${query} ===\n${resultText}`);
    }
  }

  return sections.join("\n\n==============================\n\n");
}

async function callGeminiJson(systemInstruction, userPrompt) {
  let lastError = null;

  for (const model of GEMINI_MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      GEMINI_API_KEY
    )}`;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          system_instruction: {
            parts: [{ text: systemInstruction }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: userPrompt }],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const rawText =
          data?.candidates?.[0]?.content?.parts
            ?.map((p) => p.text || "")
            .join("") || "";

        const cleaned = rawText
          .trim()
          .replace(/^```(?:json)?\s*/i, "")
          .replace(/\s*```$/i, "");

        return JSON.parse(cleaned);
      }

      const errText = await res.text();
      lastError = new Error(
        `Gemini API failed on ${model} (${res.status}): ${errText}`
      );

      if (!isRetryableGeminiError(res.status, errText)) {
        throw lastError;
      }

      if (attempt < 3) {
        const delayMs = 1500 * 2 ** (attempt - 1);
        console.warn(
          `Transient Gemini error (${res.status}) on ${model}; retrying in ${delayMs}ms (attempt ${attempt}/3)...`
        );
        await sleep(delayMs);
      }
    }

    console.warn(
      `Model ${model} remained unavailable after retries; trying fallback model if available.`
    );
  }

  throw lastError || new Error("Gemini API failed across all configured models.");
}

async function filterListingsWithGemini(aggregatedText) {
  const parsed = await callGeminiJson(
    SYSTEM_INSTRUCTION,
    aggregatedText.slice(0, 140000)
  );
  return Array.isArray(parsed.listings) ? parsed.listings : [];
}

async function generateApplicationMaterialsWithGemini(item) {
  const prompt = [
    "=== CANDIDATE PROFILE ===",
    CANDIDATE_PROFILE,
    "",
    "=== TARGET JOB / CONTRACT LISTING ===",
    `Role: ${item.role || "N/A"}`,
    `Company: ${item.company || "N/A"}`,
    `Category: ${item.category || "N/A"}`,
    `Location: ${item.location || "N/A"}`,
    `Compensation: ${item.compensation || "N/A"}`,
    `Deadline: ${item.deadline || "N/A"}`,
    `Source: ${item.source || "N/A"}`,
    `Link: ${item.link || "N/A"}`,
    `Notes / Requirements: ${item.notes || "N/A"}`,
  ].join("\n");

  const parsed = await callGeminiJson(APPLICATION_SYSTEM_INSTRUCTION, prompt);
  return {
    subject:
      parsed.subject ||
      `Application for ${item.role || "Technical Role"} - Fredrick Mwangangi`,
    recipientEmail: parsed.recipientEmail || "N/A",
    coverLetter:
      parsed.coverLetter ||
      `Dear Hiring Team,\n\nI am writing to express my interest in the ${item.role} opportunity at ${item.company}.\n\nKind regards,\nFredrick Mwangangi`,
    resumeMarkdown: parsed.resumeMarkdown || CANDIDATE_PROFILE,
  };
}

function notionHeaders() {
  return {
    Authorization: `Bearer ${NOTION_TOKEN}`,
    "Notion-Version": "2022-06-28",
    "Content-Type": "application/json",
  };
}

async function listingExistsInNotion(link) {
  if (!link || link === "N/A") return false;

  const res = await fetch(
    `https://api.notion.com/v1/databases/${NOTION_DATABASE_ID}/query`,
    {
      method: "POST",
      headers: notionHeaders(),
      body: JSON.stringify({
        page_size: 1,
        filter: {
          or: [
            { property: "Link", url: { equals: link } },
            { property: "Unique Key", rich_text: { equals: link } },
          ],
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Notion query failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  return Array.isArray(data.results) && data.results.length > 0;
}

function normalizeCategory(category) {
  if (category && ALLOWED_CATEGORIES.has(category)) {
    return category;
  }
  return "Entry-level";
}

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

let cachedDatabaseSchema = null;

async function getDatabaseSchema(databaseId) {
  if (cachedDatabaseSchema) return cachedDatabaseSchema;

  const res = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, {
    method: "GET",
    headers: notionHeaders(),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Notion database fetch failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  cachedDatabaseSchema = data.properties || {};
  return cachedDatabaseSchema;
}

async function createNotionJobPage(item) {
  const schema = await getDatabaseSchema(NOTION_DATABASE_ID);
  const todayIso = new Date().toISOString().slice(0, 10);
  const role = (item.role || "Untitled Technical Role").slice(0, 200);
  const company = item.company || "N/A";
  const category = normalizeCategory(item.category);
  const location = item.location || "N/A";
  const compensation = item.compensation || "N/A";
  const link = item.link || "N/A";
  const notes = [
    compensation !== "N/A" ? `Pay: ${compensation}` : "",
    item.notes || "N/A",
    item.source && item.source !== "N/A" ? `Source: ${item.source}` : "",
    item.deadline && item.deadline !== "N/A" ? `Deadline: ${item.deadline}` : "",
  ]
    .filter(Boolean)
    .join(" | ");

  const properties = {};

  const titleEntry = Object.entries(schema).find(
    ([, prop]) => prop?.type === "title"
  );
  if (titleEntry) {
    properties[titleEntry[0]] = {
      title: [{ text: { content: role } }],
    };
  }

  if (schema.Company?.type === "rich_text") {
    properties.Company = {
      rich_text: [{ text: { content: String(company).slice(0, 2000) } }],
    };
  }

  if (schema.Category?.type === "select") {
    properties.Category = {
      select: { name: category },
    };
  } else if (schema.Category?.type === "rich_text") {
    properties.Category = {
      rich_text: [{ text: { content: category } }],
    };
  }

  if (schema.Compensation?.type === "rich_text") {
    properties.Compensation = {
      rich_text: [{ text: { content: String(compensation).slice(0, 2000) } }],
    };
  }

  if (schema.Status?.type === "status") {
    properties.Status = {
      status: { name: "New" },
    };
  } else if (schema.Status?.type === "select") {
    properties.Status = {
      select: { name: "New" },
    };
  }

  if (schema["Unique Key"]?.type === "rich_text") {
    properties["Unique Key"] = {
      rich_text: [{ text: { content: String(link).slice(0, 2000) } }],
    };
  }

  if (schema.Location?.type === "rich_text") {
    properties.Location = {
      rich_text: [{ text: { content: String(location).slice(0, 2000) } }],
    };
  }

  if (schema.Eligibility?.type === "rich_text") {
    properties.Eligibility = {
      rich_text: [{ text: { content: String(notes).slice(0, 2000) } }],
    };
  }

  if (schema["Date Found"]?.type === "date") {
    properties["Date Found"] = {
      date: { start: todayIso },
    };
  }

  if (schema.Link?.type === "url" && isValidHttpUrl(link)) {
    properties.Link = { url: link };
  }

  const res = await fetch("https://api.notion.com/v1/pages", {
    method: "POST",
    headers: notionHeaders(),
    body: JSON.stringify({
      parent: { database_id: NOTION_DATABASE_ID },
      properties,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Notion page create failed (${res.status}): ${errText}`);
  }
}

async function getGoogleAccessToken() {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: GMAIL_CLIENT_ID,
      client_secret: GMAIL_CLIENT_SECRET,
      refresh_token: GMAIL_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google OAuth token refresh failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  if (!data.access_token) {
    throw new Error("Google OAuth token response did not include access_token");
  }
  return data.access_token;
}

function sanitizeFileName(value = "") {
  return String(value)
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

async function uploadCvToGoogleDrive(accessToken, item, resumeMarkdown) {
  const safeRole = sanitizeFileName(item.role || "Technical Role");
  const safeCompany = sanitizeFileName(item.company || "Company");
  const docTitle = `Fredrick_Mwangangi_CV - ${safeRole} (${safeCompany})`.slice(
    0,
    180
  );

  const metadata = {
    name: docTitle,
    mimeType: "application/vnd.google-apps.document",
  };
  if (DRIVE_FOLDER_ID) {
    metadata.parents = [DRIVE_FOLDER_ID];
  }

  const htmlContent = markdownResumeToDocHtml(resumeMarkdown);
  const boundary = `boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;

  const multipartBody = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    JSON.stringify(metadata),
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "",
    htmlContent,
    `--${boundary}--`,
  ].join("\r\n");

  const res = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Drive CV upload failed (${res.status}): ${errText}`);
  }

  return res.json();
}

async function createGmailDraftForListing(accessToken, item, materials, driveFile) {
  const role = item.role || "N/A";
  const company = item.company || "N/A";
  const category = item.category || "N/A";
  const location = item.location || "N/A";
  const compensation = item.compensation || "N/A";
  const deadline = item.deadline || "N/A";
  const link = item.link || "N/A";
  const notes = item.notes || "N/A";

  const draftSubject = `[REVIEW APPLICATION] ${role} at ${company}`;
  const safeLink = escapeHtml(link);
  const linkHtml = isValidHttpUrl(link)
    ? `<a href="${safeLink}">${safeLink}</a>`
    : safeLink;

  const cvUrl = driveFile?.webViewLink || "";
  const cvName = driveFile?.name || "Tailored CV (Google Drive)";
  const cvDriveHtml = isValidHttpUrl(cvUrl)
    ? `<a href="${escapeHtml(cvUrl)}" style="color: #2563eb; font-weight: 600;">${escapeHtml(
        cvName
      )}</a>`
    : escapeHtml(cvName);

  const htmlBody = `
<div style="font-family: Arial, sans-serif; color: #1f2937; max-width: 760px;">
  <div style="background: #f3f4f6; border-left: 4px solid #2563eb; padding: 14px 16px; margin-bottom: 20px;">
    <h2 style="margin: 0 0 8px 0; font-size: 16px; color: #111827;">Application Packet Ready for Your Review</h2>
    <p style="margin: 4px 0; font-size: 13px;"><strong>Role:</strong> ${escapeHtml(
      role
    )} | <strong>Company:</strong> ${escapeHtml(company)}</p>
    <p style="margin: 4px 0; font-size: 13px;"><strong>Category:</strong> ${escapeHtml(
      category
    )} | <strong>Compensation:</strong> ${escapeHtml(compensation)}</p>
    <p style="margin: 4px 0; font-size: 13px;"><strong>Location:</strong> ${escapeHtml(
      location
    )} | <strong>Deadline:</strong> ${escapeHtml(deadline)}</p>
    <p style="margin: 4px 0; font-size: 13px;"><strong>Detected Employer Email:</strong> ${escapeHtml(
      materials.recipientEmail
    )}</p>
    <p style="margin: 4px 0; font-size: 13px;"><strong>Recommended Email Subject:</strong> ${escapeHtml(
      materials.subject
    )}</p>
    <p style="margin: 4px 0; font-size: 13px;"><strong>Tailored CV in Google Drive:</strong> ${cvDriveHtml}</p>
    <p style="margin: 4px 0; font-size: 13px;"><strong>Job Link:</strong> ${linkHtml}</p>
    <p style="margin: 4px 0; font-size: 13px;"><strong>Match Notes:</strong> ${escapeHtml(
      notes
    )}</p>
  </div>

  <h3 style="border-bottom: 1px solid #d1d5db; padding-bottom: 6px; color: #111827;">Tailored Introduction Letter</h3>
  <div style="margin-bottom: 20px; font-size: 14px;">
    ${formatTextBlockToHtml(materials.coverLetter)}
  </div>

  <p style="font-size: 13px; color: #4b5563; background: #eff6ff; border: 1px solid #bfdbfe; padding: 10px 12px; border-radius: 6px;">
    Your tailored CV has been saved to Google Drive as <strong>${escapeHtml(
      cvName
    )}</strong> (${cvDriveHtml}). Open or export it as PDF/DOCX, or insert it directly using the Google Drive icon when composing your email.
  </p>
</div>`.trim();

  const rawMessage = [
    `To: ${DRAFT_TO_EMAIL}`,
    `Subject: ${draftSubject}`,
    "MIME-Version: 1.0",
    'Content-Type: text/html; charset="UTF-8"',
    "",
    htmlBody,
  ].join("\r\n");

  const res = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/drafts",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          raw: toBase64Url(rawMessage),
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gmail draft creation failed (${res.status}): ${errText}`);
  }
}

async function ensureDatabaseSchema(databaseId) {
  const schema = await getDatabaseSchema(databaseId);
  const propertiesPatch = {};

  const titleEntry = Object.entries(schema).find(
    ([, prop]) => prop?.type === "title"
  );
  if (titleEntry && titleEntry[0] !== "Role") {
    propertiesPatch[titleEntry[0]] = { name: "Role" };
  }

  if (!schema.Company) {
    propertiesPatch.Company = { rich_text: {} };
  }

  if (!schema.Category) {
    propertiesPatch.Category = {
      select: {
        options: [
          { name: "AI Trainer / Evaluator", color: "pink" },
          { name: "Internship", color: "blue" },
          { name: "Industrial attachment", color: "purple" },
          { name: "Graduate trainee", color: "green" },
          { name: "Entry-level", color: "yellow" },
          { name: "Contract", color: "orange" },
          { name: "Full-Time", color: "red" },
        ],
      },
    };
  }

  if (!schema.Compensation) {
    propertiesPatch.Compensation = { rich_text: {} };
  }

  if (!schema.Status) {
    propertiesPatch.Status = {
      select: {
        options: [{ name: "New", color: "blue" }],
      },
    };
  }

  if (!schema.Link) {
    propertiesPatch.Link = { url: {} };
  }

  if (!schema["Unique Key"]) {
    propertiesPatch["Unique Key"] = { rich_text: {} };
  }

  if (!schema.Location) {
    propertiesPatch.Location = { rich_text: {} };
  }

  if (!schema.Eligibility) {
    propertiesPatch.Eligibility = { rich_text: {} };
  }

  if (!schema["Date Found"]) {
    propertiesPatch["Date Found"] = { date: {} };
  }

  if (Object.keys(propertiesPatch).length === 0) {
    return schema;
  }

  const res = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, {
    method: "PATCH",
    headers: notionHeaders(),
    body: JSON.stringify({
      properties: propertiesPatch,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Notion schema sync failed (${res.status}): ${errText}`);
  }

  const updated = await res.json();
  cachedDatabaseSchema = updated.properties || null;
  return cachedDatabaseSchema;
}

async function main() {
  assertEnv();

  const aggregated = await searchAllQueriesWithJina(SEARCH_QUERIES, 8);
  if (!aggregated || !aggregated.trim()) {
    console.log("No search results returned from Jina; exiting cleanly.");
    return;
  }

  const rawListings = await filterListingsWithGemini(aggregated);
  const listings = rawListings.filter(isEligibleListing);
  console.log(
    `Gemini returned ${rawListings.length} listing(s); kept ${listings.length} eligible listing(s).`
  );

  const oauthEnabled = googleOAuthEnabled();
  const googleAccessToken = oauthEnabled ? await getGoogleAccessToken() : null;

  let created = 0;
  let cvsUploaded = 0;
  let draftsCreated = 0;
  let skipped = 0;

  await ensureDatabaseSchema(NOTION_DATABASE_ID);
  for (const item of listings) {
    const exists = await listingExistsInNotion(item.link);
    if (exists) {
      skipped += 1;
      continue;
    }

    await createNotionJobPage(item);
    created += 1;

    if (googleAccessToken) {
      try {
        const materials = await generateApplicationMaterialsWithGemini(item);
        const driveFile = await uploadCvToGoogleDrive(
          googleAccessToken,
          item,
          materials.resumeMarkdown
        );
        cvsUploaded += 1;

        await createGmailDraftForListing(
          googleAccessToken,
          item,
          materials,
          driveFile
        );
        draftsCreated += 1;
      } catch (err) {
        console.error(
          `Failed to create Drive CV / Gmail draft for "${item.role}" at "${item.company}":`,
          err.message
        );
      }
    }
  }

  console.log(
    `Done. Notion created: ${created}, Drive CVs: ${cvsUploaded}, Gmail drafts: ${draftsCreated}, Skipped duplicates: ${skipped}.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
