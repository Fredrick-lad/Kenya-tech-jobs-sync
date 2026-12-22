import { fetchRemotive, fetchRemoteOK, fetchWWR, fetchJobicy, fetchHimalayas } from "./feeds.js";
import { fetchAllAts } from "./ats.js";

// Every source is isolated: one failure never stops the run.
export async function gatherCandidates() {
  const sources = [
    ["Remotive", fetchRemotive],
    ["RemoteOK", fetchRemoteOK],
    ["WeWorkRemotely", fetchWWR],
    ["Jobicy", fetchJobicy],
    ["Himalayas", fetchHimalayas],
    ["ATS boards", fetchAllAts],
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
