import { fetchRemotive, fetchRemoteOK, fetchWWR } from "./feeds.js";
import { searchAll } from "./search.js";

// Every source is isolated: one failure never stops the run.
export async function gatherCandidates() {
  const sources = [
    ["Remotive", fetchRemotive],
    ["RemoteOK", fetchRemoteOK],
    ["WeWorkRemotely", fetchWWR],
    ["Firecrawl search", searchAll],
  ];

  const all = [];
  for (const [name, fn] of sources) {
    try {
      const items = await fn();
      console.log(`${name}: ${items.length} listing(s)`);
      all.push(...items);
    } catch (err) {
      console.error(`${name} failed: ${err.message}`);
    }
  }
  return all;
}
