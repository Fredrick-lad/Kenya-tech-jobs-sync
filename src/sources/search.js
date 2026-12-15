import { env, SETTINGS } from "../config.js";
import { fetchWithTimeout, sleep } from "../utils.js";

async function searchOne(label, query) {
  const url = new URL("https://s.jina.ai/");
  url.searchParams.set("q", query);
  url.searchParams.set("count", String(SETTINGS.jinaResultsPerQuery));

  const res = await fetchWithTimeout(
    url.toString(),
    {
      headers: {
        Authorization: `Bearer ${env.JINA_API_KEY}`,
        Accept: "application/json",
        "X-Return-Format": "markdown",
      },
    },
    45000
  );
  if (!res.ok) throw new Error(`Jina search ${res.status}: ${(await res.text()).slice(0, 200)}`);

  const data = await res.json();
  return (Array.isArray(data.data) ? data.data : [])
    .filter((item) => item.url && item.title)
    .map((item) => ({
      title: item.title,
      company: "",
      url: item.url,
      location: "",
      postedISO: "",
      description: [item.description, item.content ? item.content.slice(0, 2000) : ""]
        .filter(Boolean)
        .join("\n"),
      salary: "",
      source: label,
      sourceType: "search",
      authoritative: false,
    }));
}

export async function searchAll(queries) {
  const all = [];
  for (const { label, q } of queries) {
    try {
      all.push(...(await searchOne(label, q)));
    } catch (err) {
      console.warn(`Search "${label}" skipped: ${err.message}`);
    }
    await sleep(600);
  }
  return all;
}
