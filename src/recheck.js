import { env } from "./config.js";
import { fetchWithTimeout, todayISO } from "./utils.js";
import { CLOSED_REGEX } from "./verify.js";
import * as notion from "./notion.js";

// Re-checks rows still marked "New": closes expired deadlines and dead links.
async function main() {
  if (!env.NOTION_TOKEN || !env.NOTION_DATABASE_ID) {
    throw new Error("NOTION_TOKEN and NOTION_DATABASE_ID are required");
  }
  await notion.ensureSchema();
  const rows = await notion.listOpenRows(100);
  const today = todayISO();
  let closed = 0;

  for (const row of rows) {
    let reason = "";
    if (row.deadline && row.deadline < today) {
      reason = "deadline passed";
    } else if (row.link) {
      try {
        const res = await fetchWithTimeout(
          row.link,
          { redirect: "follow", headers: { "User-Agent": "Mozilla/5.0 (compatible; kenya-tech-jobs-sync/2.0)" } },
          20000
        );
        if (res.status === 404 || res.status === 410) reason = `HTTP ${res.status}`;
        else if (res.ok && CLOSED_REGEX.test((await res.text()).slice(0, 200000))) reason = "page says closed";
      } catch {
        // Network hiccup: leave the row alone.
      }
    }
    if (reason) {
      try {
        await notion.markClosed(row.id);
        closed += 1;
        console.log(`Closed ${row.link || row.id}: ${reason}`);
      } catch (err) {
        console.error(`Could not close ${row.id}: ${err.message}`);
      }
    }
  }
  console.log(`Recheck done. Checked ${rows.length}, closed ${closed}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
