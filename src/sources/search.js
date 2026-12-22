import { env, FIRECRAWL_SEARCHES } from "../config.js";
import { CLOSED_REGEX } from "../verify.js";
import { fetchWithTimeout, toISODate } from "../utils.js";

const API_URL = "https://api.firecrawl.dev/v2/search";

async function searchOne({ label, query }) {
  const res = await fetchWithTimeout(
    API_URL,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.FIRECRAWL_API_KEY}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        query,
        limit: 5,
        tbs: "qdr:m",
        scrapeOptions: { formats: ["markdown"] },
      }),
    },
    60000
  );

  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    throw new Error(`Firecrawl ${res.status}: ${detail}`);
  }

  const payload = await res.json();
  if (payload.success === false) throw new Error(payload.error || "Firecrawl search failed");
  if (Number.isFinite(payload.creditsUsed)) {
    console.log(`Firecrawl ${label}: ${payload.creditsUsed} credit(s) used`);
  }
  const items = Array.isArray(payload.data) ? payload.data : payload.data?.web || [];

  return items
    .filter((item) => item?.url && item?.title)
    .map((item) => {
      const description = String(item.markdown || item.description || "").slice(0, 3000);
      return {
        title: item.title,
        company: item.metadata?.ogSiteName || "",
        url: item.url,
        location: "",
        postedISO: toISODate(
          item.metadata?.publishedTime || item.metadata?.articlePublishedTime || item.metadata?.date
        ),
        description,
        salary: "",
        source: `Firecrawl: ${label}`,
        sourceType: "search",
        authoritative: false,
        verified: Number(item.metadata?.statusCode || 200) < 400,
      };
    })
    .filter((item) => item.verified && !CLOSED_REGEX.test(item.description));
}

export async function searchAll() {
  if (!env.FIRECRAWL_API_KEY) throw new Error("FIRECRAWL_API_KEY is not configured");

  const all = [];
  for (const query of FIRECRAWL_SEARCHES) {
    try {
      const items = await searchOne(query);
      console.log(`Firecrawl ${query.label}: ${items.length} listing(s)`);
      all.push(...items);
    } catch (err) {
      console.warn(`Firecrawl search "${query.label}" skipped: ${err.message}`);
    }
  }
  return all;
}
