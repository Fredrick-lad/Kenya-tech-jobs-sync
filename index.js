const JINA_API_KEY = process.env.JINA_API_KEY;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const NOTION_TOKEN = process.env.NOTION_TOKEN;
const NOTION_DATABASE_ID =
  process.env.NOTION_DATABASE_ID || "42e338f3e31b801caaedcf18e4ea29e4";

// Optional Gmail draft creation (requires all three OAuth2 env vars)
const GMAIL_CLIENT_ID = process.env.GMAIL_CLIENT_ID;
const GMAIL_CLIENT_SECRET = process.env.GMAIL_CLIENT_SECRET;
const GMAIL_REFRESH_TOKEN = process.env.GMAIL_REFRESH_TOKEN;
const DRAFT_TO_EMAIL = process.env.DRAFT_TO_EMAIL || "leo707679@gmail.com";

const SEARCH_QUERIES = [
  "Kenya IT internship software developer intern entry level junior 2026",
  "Kenya industrial attachment ICT computer science business IT graduate trainee 2026",
  "Kenya IT support helpdesk technician intern attachment networking LAN WAN 2026",
  "junior network technician IT support specialist entry level remote Kenya",
  "junior software engineer frontend backend data analyst intern remote Kenya",
];

const SYSTEM_INSTRUCTION = `You are a strict beginner-level technical-job filter for a candidate in Kenya (including remote roles open to Kenya) with skills in software/web/app development, business systems/data, office networks (LAN/WAN, routing/switching, IP addressing, Wi-Fi, IP telephony, hardware setup), and first-line IT/technical support.

INCLUDE ONLY BEGINNER POSTS:
- Internships, industrial attachments, graduate trainee programs, and true entry-level / junior roles (typically 0-2 years of experience, student or fresh-graduate friendly).
- Contract or full-time roles ONLY when clearly junior, trainee, or entry-level with low/no prior experience barriers.
- Relevant tracks: IT support, help desk, desktop/hardware setup, office networking/network support, systems/database/data roles, and junior software/web development.

STRICTLY EXCLUDE:
- Mid-level, senior, lead, principal, staff, manager, head of department, director, or architect roles.
- Listings requiring 3+ years of experience or heavy prior management/production leadership.
- Purely non-technical roles without meaningful IT, systems, or network duties.

Use only jobs present in the input. Do not invent listings or URLs. Return one JSON object with exactly one top-level key, listings. Each listing must have exactly these keys: company, role, category, location, deadline, link, source, notes. The category value MUST be one of: Internship, Industrial attachment, Graduate trainee, Entry-level, Contract, or Full-Time. If the source does not clearly state a category, use Entry-level (or Full-Time if explicitly a full-time junior role). Use N/A for missing values in the other fields. Put a short explanation of why it fits a beginner technical/network/support track in notes. If nothing matches, return {"listings":[]}. Output only the JSON object beginning with { and ending with }; never output Markdown, code fences, commentary, or explanatory text.`;

const ALLOWED_CATEGORIES = new Set([
  "Internship",
  "Industrial attachment",
  "Graduate trainee",
  "Entry-level",
  "Contract",
  "Full-Time",
]);

const SENIOR_TITLE_REGEX =
  /\b(senior|sr\.?|lead|principal|staff|manager|head of|director|vp|architect)\b/i;
const HIGH_EXPERIENCE_REGEX = /\b([3-9]|\d{2,})\+?\s*(years?|yrs?)\b/i;
const ENTRY_EXPERIENCE_REGEX = /\b(0[-–]2|1[-–]2|no experience|fresh graduate|intern|attachment|trainee|junior|entry[- ]level)\b/i;

function isBeginnerListing(item) {
  const role = String(item.role || "");
  const notes = String(item.notes || "");
  const category = String(item.category || "");
  const combined = `${role} ${category} ${notes}`;

  if (SENIOR_TITLE_REGEX.test(role)) {
    return false;
  }

  if (HIGH_EXPERIENCE_REGEX.test(combined) && !ENTRY_EXPERIENCE_REGEX.test(combined)) {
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
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
}

function gmailDraftsEnabled() {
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

function toBase64Url(str) {
  return Buffer.from(str, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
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
          item.content ? item.content.slice(0, 1500) : "",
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

async function filterListingsWithGemini(aggregatedText) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
    GEMINI_API_KEY
  )}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: aggregatedText.slice(0, 120000) }],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const rawText =
    data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";

  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "");

  const parsed = JSON.parse(cleaned);
  return Array.isArray(parsed.listings) ? parsed.listings : [];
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
  const link = item.link || "N/A";
  const notes = [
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

async function getGmailAccessToken() {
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
    throw new Error(`Gmail token refresh failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  if (!data.access_token) {
    throw new Error("Gmail token response did not include access_token");
  }
  return data.access_token;
}

async function createGmailDraftForListing(accessToken, item) {
  const role = item.role || "N/A";
  const company = item.company || "N/A";
  const location = item.location || "N/A";
  const link = item.link || "N/A";
  const notes = item.notes || "N/A";

  const subject = `Application opportunity: ${role} at ${company}`;
  const safeLink = isValidHttpUrl(link) ? escapeHtml(link) : escapeHtml(link);
  const linkHtml = isValidHttpUrl(link)
    ? `<a href="${safeLink}">${safeLink}</a>`
    : safeLink;

  const htmlBody = `<p>Dear Hiring Team,</p><p>I\u2019m interested in the <strong>${escapeHtml(
    role
  )}</strong> position at <strong>${escapeHtml(
    company
  )}</strong>.</p><p>The role is listed for <strong>${escapeHtml(
    location
  )}</strong>. I\u2019m reviewing the opportunity and would be glad to discuss how my technical background could contribute to your team.</p><p>Job listing: ${linkHtml}</p><p>Notes: ${escapeHtml(
    notes
  )}</p><p>Kind regards,<br>Leo</p>`;

  const rawMessage = [
    `To: ${DRAFT_TO_EMAIL}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    'Content-Type: text/html; charset="UTF-8"',
    "",
    htmlBody,
  ].join("\r\n");

  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/drafts", {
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
  });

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
  const listings = rawListings.filter(isBeginnerListing);
  console.log(
    `Gemini returned ${rawListings.length} listing(s); kept ${listings.length} beginner listing(s).`
  );

  const draftEnabled = gmailDraftsEnabled();
  const gmailAccessToken = draftEnabled ? await getGmailAccessToken() : null;

  let created = 0;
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

    if (gmailAccessToken) {
      await createGmailDraftForListing(gmailAccessToken, item);
      draftsCreated += 1;
    }
  }

  console.log(
    `Done. Notion created: ${created}, Gmail drafts: ${draftsCreated}, Skipped duplicates: ${skipped}.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
