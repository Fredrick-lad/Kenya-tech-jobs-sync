import { env } from "./config.js";
import { isValidHttpUrl, normalizeUrl, sleep } from "./utils.js";

const BASE = "https://api.notion.com/v1";
let schema = null;

async function notion(path, method = "GET", body) {
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    await sleep(350); // Notion allows ~3 requests/second
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${env.NOTION_TOKEN}`,
        "Notion-Version": "2022-06-28",
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 429) {
      await sleep((Number(res.headers.get("retry-after")) || 2) * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`Notion ${method} ${path} failed (${res.status}): ${await res.text()}`);
    return res.json();
  }
  throw new Error(`Notion ${method} ${path} kept hitting rate limits`);
}

const rt = (value) => ({ rich_text: [{ text: { content: String(value ?? "").slice(0, 2000) } }] });
const titleEntry = () => Object.entries(schema).find(([, p]) => p?.type === "title");

export async function ensureSchema() {
  const db = await notion(`/databases/${env.NOTION_DATABASE_ID}`);
  schema = db.properties || {};
  const patch = {};

  const title = titleEntry();
  if (title && title[0] !== "Role") patch[title[0]] = { name: "Role" };

  const wanted = {
    "Platform / Company": { rich_text: {} },
    Category: { select: {} },
    Compensation: { rich_text: {} },
    Location: { rich_text: {} },
    Status: {
      select: {
        options: [
          { name: "New", color: "blue" },
          { name: "Applied", color: "yellow" },
          { name: "Assessment / AI Interview", color: "orange" },
          { name: "Active Contract", color: "green" },
          { name: "Rejected / Closed", color: "red" },
        ],
      },
    },
    Link: { url: {} },
    "Unique Key": { rich_text: {} },
    "Eligibility & Notes": { rich_text: {} },
    "Date Found": { date: {} },
    Deadline: { date: {} },
    Rolling: { checkbox: {} },
    Score: { number: { format: "number" } },
    "Kenya Eligible": {
      select: {
        options: [
          { name: "Yes", color: "green" },
          { name: "Unclear", color: "yellow" },
          { name: "No", color: "red" },
        ],
      },
    },
    "Beginner Friendly": { checkbox: {} },
    "Red Flags": { rich_text: {} },
  };
  for (const [name, def] of Object.entries(wanted)) {
    if (!schema[name]) patch[name] = def;
  }

  if (Object.keys(patch).length > 0) {
    const updated = await notion(`/databases/${env.NOTION_DATABASE_ID}`, "PATCH", { properties: patch });
    schema = updated.properties || schema;
  }
  return schema;
}

// Loads every saved link once, so duplicate checks are free and in-memory.
export async function loadExistingKeys() {
  const keys = new Set();
  let cursor;
  do {
    const data = await notion(`/databases/${env.NOTION_DATABASE_ID}/query`, "POST", {
      page_size: 100,
      start_cursor: cursor,
    });
    for (const page of data.results || []) {
      const link = page.properties?.Link?.url;
      const unique = page.properties?.["Unique Key"]?.rich_text?.[0]?.plain_text;
      if (link) keys.add(normalizeUrl(link));
      if (unique) keys.add(normalizeUrl(unique));
    }
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);
  return keys;
}

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "Unclear");

export async function createJobPage(item) {
  const today = new Date().toISOString().slice(0, 10);
  const notes = [
    item.notes || "N/A",
    item.verified === false ? "Link could not be verified - check it is still open." : "",
    item.applyEmail ? `Apply email: ${item.applyEmail}` : "",
    item.isRolling && !item.deadlineISO ? "Rolling / no deadline." : "",
    item.source ? `Source: ${item.source}` : "",
  ]
    .filter(Boolean)
    .join(" | ");

  const p = {};
  const title = titleEntry();
  if (title) p[title[0]] = { title: [{ text: { content: (item.role || "Untitled").slice(0, 200) } }] };

  const set = (name, type, value) => {
    if (schema[name]?.type === type) p[name] = value;
  };
  set("Platform / Company", "rich_text", rt(item.company || "N/A"));
  set("Category", "select", { select: { name: item.category } });
  set("Compensation", "rich_text", rt(item.compensation || "N/A"));
  set("Location", "rich_text", rt(item.location || "N/A"));
  set("Unique Key", "rich_text", rt(item.link));
  set("Eligibility & Notes", "rich_text", rt(notes));
  set("Date Found", "date", { date: { start: today } });
  if (item.deadlineISO) set("Deadline", "date", { date: { start: item.deadlineISO } });
  set("Rolling", "checkbox", { checkbox: Boolean(item.isRolling) });
  set("Score", "number", { number: item.score });
  set("Kenya Eligible", "select", { select: { name: cap(item.kenyaEligible) } });
  set("Beginner Friendly", "checkbox", { checkbox: Boolean(item.beginnerFriendly) });
  set("Red Flags", "rich_text", rt((item.redFlags || []).join(", ") || "None"));
  if (isValidHttpUrl(item.link)) set("Link", "url", { url: item.link });

  if (schema.Status?.type === "status") p.Status = { status: { name: "New" } };
  else if (schema.Status?.type === "select") p.Status = { select: { name: "New" } };

  await notion("/pages", "POST", { parent: { database_id: env.NOTION_DATABASE_ID }, properties: p });
}

const statusValue = (name) =>
  schema.Status?.type === "status" ? { status: { name } } : { select: { name } };

export async function listOpenRows(limit = 100) {
  const filter = { property: "Status", [schema.Status?.type === "status" ? "status" : "select"]: { equals: "New" } };
  const body = { page_size: Math.min(limit, 100), filter };
  if (schema["Date Found"]) body.sorts = [{ property: "Date Found", direction: "ascending" }];
  const data = await notion(`/databases/${env.NOTION_DATABASE_ID}/query`, "POST", body);
  return (data.results || []).map((page) => ({
    id: page.id,
    link: page.properties?.Link?.url || "",
    deadline: (page.properties?.Deadline?.date?.start || "").slice(0, 10),
  }));
}

export async function markClosed(pageId) {
  await notion(`/pages/${pageId}`, "PATCH", {
    properties: { Status: statusValue("Rejected / Closed") },
  });
}
