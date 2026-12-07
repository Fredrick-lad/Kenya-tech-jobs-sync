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

const SEARCH_QUERY =
  "Kenya technical jobs IT support software cybersecurity networking data systems internships graduate trainee entry level remote";

const SYSTEM_INSTRUCTION = `You are a practical technical-job filter. Review the aggregated job-feed items and keep roles that are technical or tech-adjacent, including IT support, help desk, systems administration, networking, hardware, field or site operations, cybersecurity, software or web development, databases, data analysis, business systems, digital operations, technical project coordination, QA/testing, technical sales or customer support, and roles involving meaningful use of technical systems or tools.

Include internships, industrial attachments, apprenticeships, graduate trainee roles, entry-level roles, contract roles, and full-time roles. Include remote, hybrid, office, lab, data-center, field, and on-site roles. Do not require the job to mention BIT specifically or to be located in Kenya when the feed provides a relevant technical role.

Exclude roles that are purely non-technical, such as general sales, basic retail cashiering, pure accounting or HR, general reception, or administrative work without meaningful technical or systems duties.

Use only jobs present in the input. Do not invent listings or URLs. Return one JSON object with exactly one top-level key, listings. Each listing must have exactly these keys: company, role, category, location, deadline, link, source, notes. The category value MUST be exactly one of: Internship, Industrial attachment, Graduate trainee, Entry-level, Contract, or Full-Time. If the source does not clearly state a category, use Full-Time. Use N/A for missing values in the other fields. Put a short explanation of the technical relevance in notes. If nothing matches, return {"listings":[]}. Output only the JSON object beginning with { and ending with }; never output Markdown, code fences, commentary, or explanatory text.`;

const ALLOWED_CATEGORIES = new Set([
  "Internship",
  "Industrial attachment",
  "Graduate trainee",
  "Entry-level",
  "Contract",
  "Full-Time",
]);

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

async function searchJobsWithJina(query, count = 10) {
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
          item.content || "",
        ]
          .filter(Boolean)
          .join("\n")
      )
      .join("\n\n---\n\n");
  }

  return typeof data === "string" ? data : JSON.stringify(data);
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
          parts: [{ text: aggregatedText }],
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
  return "Full-Time";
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

  // 1. Find the database's actual title property ("Role", "Name", etc.)
  const titleEntry = Object.entries(schema).find(
    ([, prop]) => prop?.type === "title"
  );
  if (titleEntry) {
    properties[titleEntry[0]] = {
      title: [{ text: { content: role } }],
    };
  }

  // 2. Map optional/standard fields only if they exist and match type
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

  // Rename the default title column (e.g., "Name") to "Role" if needed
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

  // Only create Status as a select if it doesn't exist yet (Notion API cannot create status-type columns directly)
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

  
  const aggregated = await searchJobsWithJina(SEARCH_QUERY, 10);
  if (!aggregated || !aggregated.trim()) {
    console.log("No search results returned from Jina; exiting cleanly.");
    return;
  }

  const listings = await filterListingsWithGemini(aggregated);
  console.log(`Gemini returned ${listings.length} technical listing(s).`);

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
