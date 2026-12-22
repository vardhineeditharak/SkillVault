import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

// Keep in sync with src/lib/validation.ts
const SOURCE_REPO_REGEX =
  /^(?:[a-zA-Z0-9._-]{1,100}\/[a-zA-Z0-9._-]{1,100}|[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)$/;
const SKILL_SLUG_REGEX = /^[a-zA-Z0-9._:-]{1,100}$/;

const CATALOG_PATH = resolve(process.cwd(), "src/data/skills-sh-catalog.json");
const USER_AGENT =
  "SkillVault/1.0 (https://github.com/vardhineeditharak/SkillVault)";

const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

function parseArgs(argv) {
  const args = {
    dryRun: false,
    skipSitemaps: false,
    maxPages: 100,
  };
  for (const arg of argv) {
    if (arg === "--dry-run") {
      args.dryRun = true;
    } else if (arg === "--skip-sitemaps") {
      args.skipSitemaps = true;
    } else if (arg.startsWith("--max-pages=")) {
      const value = Number(arg.split("=")[1]);
      if (Number.isFinite(value) && value >= 1) {
        args.maxPages = Math.floor(value);
      }
    }
  }
  return args;
}

async function fetchWithRetry(url, expectJson = true) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(20000),
    });

    if (res.status === 429 || res.status >= 500) {
      const retryAfter = Number(res.headers.get("retry-after") || "2");
      const waitMs = Math.max(1500, retryAfter * 1000) + attempt * 1500;
      console.log(`HTTP ${res.status} on ${url}; waiting ${waitMs}ms...`);
      await sleep(waitMs);
      continue;
    }

    if (!res.ok) {
      throw new Error(`${url} -> HTTP ${res.status}`);
    }

    return expectJson ? res.json() : res.text();
  }

  throw new Error(`${url} -> failed after 6 attempts`);
}

async function fetchAllPages(view, maxPages) {
  const all = [];
  let page = 0;
  let hasMore = true;

  while (hasMore && page < maxPages) {
    const data = await fetchWithRetry(
      `https://www.skills.sh/api/skills/${view}/${page}`,
      true
    );
    if (Array.isArray(data?.skills)) {
      all.push(...data.skills);
    }
    hasMore = Boolean(data?.hasMore);
    page += 1;
    if (hasMore && page < maxPages) {
      await sleep(100);
    }
  }

  return all;
}

function isValidEntry(sourceRepo, skillSlug) {
  return SOURCE_REPO_REGEX.test(sourceRepo) && SKILL_SLUG_REGEX.test(skillSlug);
}

function loadExistingCatalog() {
  if (!existsSync(CATALOG_PATH)) {
    return { generatedAt: "", totalSkills: 0, skills: [] };
  }
  const raw = readFileSync(CATALOG_PATH, "utf8");
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed?.skills)) {
    return { generatedAt: "", totalSkills: 0, skills: [] };
  }
  return parsed;
}

function serializeSkills(skills) {
  return JSON.stringify(skills);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const existing = loadExistingCatalog();
  const previousMap = new Map();
  const mergedMap = new Map();

  for (const tuple of existing.skills) {
    if (!Array.isArray(tuple) || tuple.length < 5) continue;
    const [sourceRepo, skillSlug, name, installs, officialFlag] = tuple;
    if (!isValidEntry(sourceRepo, skillSlug)) continue;
    const key = `${sourceRepo}::${skillSlug}`;
    const entry = [
      sourceRepo,
      skillSlug,
      String(name || skillSlug).trim() || skillSlug,
      Number.isFinite(Number(installs)) ? Math.max(0, Math.floor(Number(installs))) : 0,
      officialFlag ? 1 : 0,
    ];
    previousMap.set(key, entry);
    mergedMap.set(key, [...entry]);
  }

  let fetchedApiCount = 0;
  for (const view of ["all-time", "trending", "hot"]) {
    try {
      const items = await fetchAllPages(view, options.maxPages);
      fetchedApiCount += items.length;
      console.log(`Fetched ${view}: ${items.length} entries`);

      for (const s of items) {
        const sourceRepo = String(s?.source ?? "").trim();
        const skillSlug = String(s?.skillId ?? "").trim();
        if (!isValidEntry(sourceRepo, skillSlug)) continue;

        const key = `${sourceRepo}::${skillSlug}`;
        const name = String(s?.name ?? skillSlug).trim() || skillSlug;
        const installs = Number.isFinite(Number(s?.installs))
          ? Math.max(0, Math.floor(Number(s.installs)))
          : 0;
        const isOfficial = s?.isOfficial ? 1 : 0;

        const prev = mergedMap.get(key);
        if (!prev) {
          mergedMap.set(key, [sourceRepo, skillSlug, name, installs, isOfficial]);
        } else {
          if (installs > prev[3]) prev[3] = installs;
          if (isOfficial) prev[4] = 1;
          if ((!prev[2] || prev[2] === prev[1]) && name && name !== prev[1]) {
            prev[2] = name;
          }
        }
      }
    } catch (error) {
      console.warn(
        `Warning: failed to fetch "${view}" view:`,
        error instanceof Error ? error.message : String(error)
      );
    }
  }

  let fetchedSitemapCount = 0;
  if (!options.skipSitemaps) {
    for (const url of [
      "https://www.skills.sh/sitemap-skills-1.xml",
      "https://www.skills.sh/sitemap-skills-2.xml",
    ]) {
      try {
        const xml = await fetchWithRetry(url, false);
        const matches = xml.matchAll(
          /<loc>https:\/\/www\.skills\.sh\/([^/]+)\/([^/]+)\/([^/<]+)<\/loc>/g
        );
        for (const match of matches) {
          const sourceRepo =
            match[1] === "site" ? match[2].trim() : `${match[1]}/${match[2]}`.trim();
          const skillSlug = match[3].trim();
          if (!isValidEntry(sourceRepo, skillSlug)) continue;

          fetchedSitemapCount += 1;
          const key = `${sourceRepo}::${skillSlug}`;
          if (!mergedMap.has(key)) {
            mergedMap.set(key, [sourceRepo, skillSlug, skillSlug, 0, 0]);
          }
        }
      } catch (error) {
        console.warn(
          `Warning: failed to fetch ${url}:`,
          error instanceof Error ? error.message : String(error)
        );
      }
    }
    console.log(`Parsed sitemap URLs: ${fetchedSitemapCount}`);
  }

  if (fetchedApiCount === 0 && fetchedSitemapCount === 0) {
    throw new Error(
      "Could not fetch any entries from skills.sh APIs or sitemaps."
    );
  }

  const nextSkills = Array.from(mergedMap.values()).sort(
    (a, b) =>
      b[3] - a[3] || a[0].localeCompare(b[0]) || a[1].localeCompare(b[1])
  );

  let added = 0;
  let updated = 0;
  for (const entry of nextSkills) {
    const key = `${entry[0]}::${entry[1]}`;
    const prev = previousMap.get(key);
    if (!prev) {
      added += 1;
    } else if (
      prev[2] !== entry[2] ||
      prev[3] !== entry[3] ||
      prev[4] !== entry[4]
    ) {
      updated += 1;
    }
  }

  const hasChanges =
    serializeSkills(existing.skills) !== serializeSkills(nextSkills);

  console.log("Sync summary:", {
    previousSkills: previousMap.size,
    nextSkills: nextSkills.length,
    added,
    updated,
    hasChanges,
    dryRun: options.dryRun,
  });

  if (!hasChanges) {
    console.log("Catalog is already up to date.");
    return;
  }

  if (options.dryRun) {
    console.log("Dry run complete; catalog file was not modified.");
    return;
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    totalSkills: nextSkills.length,
    skills: nextSkills,
  };

  writeFileSync(CATALOG_PATH, `${JSON.stringify(payload)}\n`, "utf8");
  console.log(`Updated ${CATALOG_PATH} with ${nextSkills.length} skills.`);
}

main().catch((error) => {
  console.error(
    "skills.sh sync failed:",
    error instanceof Error ? error.message : String(error)
  );
  process.exit(1);
});
