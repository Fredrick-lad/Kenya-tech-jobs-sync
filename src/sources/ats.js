import { ATS_BOARDS } from "../config.js";
import { fetchWithTimeout, stripHtml, toISODate } from "../utils.js";

async function getJson(url) {
  const res = await fetchWithTimeout(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const base = { sourceType: "ats", authoritative: true, salary: "" };

async function greenhouse(slug) {
  const data = await getJson(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`);
  return (data.jobs || []).map((j) => ({
    ...base,
    title: j.title,
    company: slug,
    url: j.absolute_url,
    location: j.location?.name || "",
    postedISO: toISODate(j.updated_at),
    description: stripHtml(j.content).slice(0, 3000),
    source: `Greenhouse:${slug}`,
  }));
}

async function lever(slug) {
  const data = await getJson(`https://api.lever.co/v0/postings/${slug}?mode=json`);
  return (Array.isArray(data) ? data : []).map((j) => ({
    ...base,
    title: j.text,
    company: slug,
    url: j.hostedUrl,
    location: [j.categories?.location, j.workplaceType].filter(Boolean).join(" / "),
    postedISO: toISODate(j.createdAt),
    description: String(j.descriptionPlain || "").slice(0, 3000),
    source: `Lever:${slug}`,
  }));
}

async function ashby(slug) {
  const data = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${slug}`);
  return (data.jobs || []).map((j) => ({
    ...base,
    title: j.title,
    company: slug,
    url: j.jobUrl,
    location: [j.location, j.isRemote ? "Remote" : ""].filter(Boolean).join(" / "),
    postedISO: toISODate(j.publishedAt),
    description: String(j.descriptionPlain || "").slice(0, 3000),
    source: `Ashby:${slug}`,
  }));
}

const FETCHERS = { greenhouse, lever, ashby };

export async function fetchAllAts() {
  const all = [];
  for (const [platform, slugs] of Object.entries(ATS_BOARDS)) {
    for (const slug of slugs) {
      try {
        all.push(...(await FETCHERS[platform](slug)));
      } catch (err) {
        console.warn(`${platform}/${slug} skipped: ${err.message}`);
      }
    }
  }
  return all;
}
