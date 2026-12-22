import { WWR_FEEDS } from "../config.js";
import { fetchWithTimeout, stripHtml, toISODate } from "../utils.js";

const UA = "Mozilla/5.0 (compatible; kenya-tech-jobs-sync/2.0)";

// Remotive asks API users to be gentle (data is delayed and rate-limited): one request per run.
export async function fetchRemotive() {
  const res = await fetchWithTimeout("https://remotive.com/api/remote-jobs?limit=300", {
    headers: { "User-Agent": UA },
  });
  if (!res.ok) throw new Error(`Remotive ${res.status}`);
  const data = await res.json();
  return (data.jobs || []).map((j) => ({
    title: j.title,
    company: j.company_name,
    url: j.url,
    location: j.candidate_required_location || "",
    postedISO: toISODate(j.publication_date),
    description: stripHtml(j.description).slice(0, 3000),
    salary: j.salary || "",
    source: "Remotive",
    sourceType: "feed",
    authoritative: false,
  }));
}

export async function fetchRemoteOK() {
  const res = await fetchWithTimeout("https://remoteok.com/api", { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`RemoteOK ${res.status}`);
  const data = await res.json();
  return (Array.isArray(data) ? data : [])
    .filter((j) => j && j.position)
    .map((j) => ({
      title: j.position,
      company: j.company,
      url: j.url || `https://remoteok.com/remote-jobs/${j.slug}`,
      location: j.location || "",
      postedISO: toISODate(j.date),
      description: stripHtml(j.description).slice(0, 3000),
      salary: j.salary_min ? `$${j.salary_min} - $${j.salary_max}` : "",
      source: "RemoteOK",
      sourceType: "feed",
      authoritative: false,
    }));
}

// Public remote-job APIs; both work without credentials and return structured listings.
export async function fetchJobicy() {
  const url = new URL("https://jobicy.com/api/jobs");
  url.searchParams.set("count", "50");
  const res = await fetchWithTimeout(url.toString(), { headers: { Accept: "application/json", "User-Agent": UA } });
  if (!res.ok) throw new Error(`Jobicy ${res.status}`);
  const data = await res.json();
  return (data.jobs || []).map((j) => ({
    title: j.jobTitle,
    company: j.companyName || "",
    url: j.url,
    location: j.jobGeo || "",
    postedISO: toISODate(j.pubDate),
    description: stripHtml(j.jobDescription || j.jobExcerpt || "").slice(0, 3000),
    salary: [j.salaryMin, j.salaryMax].filter(Boolean).join(" - ") || "",
    source: "Jobicy",
    sourceType: "public-api",
    authoritative: false,
  })).filter((j) => j.title && j.url);
}

export async function fetchHimalayas() {
  const url = new URL("https://himalayas.app/jobs/api");
  url.searchParams.set("limit", "20");
  const res = await fetchWithTimeout(url.toString(), { headers: { Accept: "application/json", "User-Agent": UA } });
  if (!res.ok) throw new Error(`Himalayas ${res.status}`);
  const data = await res.json();
  return (data.jobs || []).map((j) => ({
    title: j.title,
    company: j.companyName || "",
    url: j.applicationLink || j.url,
    location: [j.location, j.locationRestrictions, j.timezoneRestrictions].flat().filter(Boolean).join(" / "),
    postedISO: toISODate(j.pubDate ? new Date(j.pubDate * 1000).toISOString() : ""),
    description: stripHtml(j.description || "").slice(0, 3000),
    salary: [j.currency, j.minSalary, j.maxSalary].filter(Boolean).join(" "),
    source: "Himalayas",
    sourceType: "public-api",
    authoritative: false,
  })).filter((j) => j.title && j.url);
}

function xmlTag(block, tag) {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  return m ? m[1].replace(/^<!\[CDATA\[|\]\]>$/g, "").trim() : "";
}

function parseRss(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => {
    const block = m[1];
    const rawTitle = stripHtml(xmlTag(block, "title"));
    const idx = rawTitle.indexOf(": ");
    return {
      title: idx > -1 ? rawTitle.slice(idx + 2) : rawTitle,
      company: idx > -1 ? rawTitle.slice(0, idx) : "",
      url: xmlTag(block, "link"),
      location: xmlTag(block, "region"),
      postedISO: toISODate(xmlTag(block, "pubDate")),
      description: stripHtml(xmlTag(block, "description")).slice(0, 3000),
    };
  });
}

export async function fetchWWR() {
  const all = [];
  for (const feed of WWR_FEEDS) {
    try {
      const res = await fetchWithTimeout(`https://weworkremotely.com/categories/${feed}.rss`, {
        headers: { "User-Agent": UA },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const items = parseRss(await res.text());
      all.push(
        ...items.map((i) => ({
          ...i,
          salary: "",
          source: "WeWorkRemotely",
          sourceType: "feed",
          authoritative: false,
        }))
      );
    } catch (err) {
      console.warn(`WWR feed "${feed}" skipped: ${err.message}`);
    }
  }
  return all;
}
