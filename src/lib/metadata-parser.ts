import dns from "node:dns/promises";
import net from "node:net";
import { load } from "cheerio";

export interface ParsedSkillUrl {
  normalizedUrl: string;
  sourceType: "skills_sh" | "github" | "directory";
  sourceRepo: string;
  skillSlug: string;
  suggestedName: string;
  defaultFaviconUrl: string;
  rawSkillMdCandidates: string[];
}

export interface ExtractedSkillMetadata {
  url: string;
  name: string;
  description: string;
  sourceRepo: string;
  skillSlug: string;
  sourceType: "skills_sh" | "github" | "directory";
  faviconUrl: string;
  fetchedFromRemote: boolean;
}

export type DnsLookupFn = (
  hostname: string
) => Promise<Array<{ address: string; family: number }>>;

const MAX_REDIRECTS = 3;
const MAX_BODY_BYTES = 1_048_576; // 1 MB
const FETCH_TIMEOUT_MS = 5_000;

function slugToTitle(slug: string): string {
  return slug
    .replace(/\.[a-zA-Z0-9]+$/, "")
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function sanitizeSlugCandidate(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/\.md$/i, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (cleaned || "custom-skill").slice(0, 100);
}

function sanitizeRepoSegment(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return (cleaned || "community").slice(0, 100);
}

/**
 * Checks whether an IPv4 address belongs to any loopback, private, link-local,
 * CGNAT, multicast, or reserved block.
 */
export function isRestrictedIpv4(ip: string): boolean {
  const octets = ip.split(".").map((part) => Number.parseInt(part, 10));
  if (octets.length !== 4 || octets.some((o) => Number.isNaN(o) || o < 0 || o > 255)) {
    return true;
  }

  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && octets[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmarking
  if (a >= 224) return true; // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved
  return false;
}

/**
 * Checks whether an IPv6 address (including IPv4-mapped forms) is restricted.
 */
export function isRestrictedIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().split("%")[0];
  if (ip === "::" || ip === "::1") return true;

  // Dotted IPv4-mapped (e.g. ::ffff:127.0.0.1)
  if (ip.startsWith("::ffff:")) {
    const suffix = ip.slice("::ffff:".length);
    if (net.isIPv4(suffix)) {
      return isRestrictedIpv4(suffix);
    }
    const hexGroups = suffix.split(":");
    if (hexGroups.length === 2) {
      const high = Number.parseInt(hexGroups[0], 16);
      const low = Number.parseInt(hexGroups[1], 16);
      if (!Number.isNaN(high) && !Number.isNaN(low)) {
        const ipv4 = [
          (high >> 8) & 0xff,
          high & 0xff,
          (low >> 8) & 0xff,
          low & 0xff,
        ].join(".");
        return isRestrictedIpv4(ipv4);
      }
    }
    return true;
  }

  // Unique local fc00::/7 (fc.. or fd..)
  if (ip.startsWith("fc") || ip.startsWith("fd")) return true;
  // Link-local fe80::/10 (fe80..febf)
  if (/^fe[89ab][0-9a-f]:/.test(ip) || ip.startsWith("fe80")) return true;
  // Multicast ff00::/8
  if (ip.startsWith("ff")) return true;

  return false;
}

export function isRestrictedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) return isRestrictedIpv4(ip);
  if (version === 6) return isRestrictedIpv6(ip);
  return true;
}

/**
 * Validates that a URL is strictly public HTTPS with no credentials, custom
 * ports, localhost hostnames, or private/reserved DNS resolutions.
 */
export async function assertPublicHttpsUrl(
  rawUrl: string,
  lookupFn: DnsLookupFn = (hostname) => dns.lookup(hostname, { all: true })
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL format.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Only https:// URLs are supported.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("URLs with embedded credentials are not allowed.");
  }
  if (parsed.port !== "" && parsed.port !== "443") {
    throw new Error("Custom ports are not allowed.");
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new Error("Local or internal hostnames are not allowed.");
  }

  if (net.isIP(hostname) !== 0) {
    if (isRestrictedIp(hostname)) {
      throw new Error("Direct private or loopback IP addresses are not allowed.");
    }
    return parsed;
  }

  const records = await lookupFn(hostname);
  if (!records || records.length === 0) {
    throw new Error("Could not resolve target hostname.");
  }

  for (const record of records) {
    if (isRestrictedIp(record.address)) {
      throw new Error("Target resolves to a restricted network address.");
    }
  }

  return parsed;
}

/**
 * Extracts repository, slug, source type, and candidate SKILL.md URLs from
 * skills.sh, GitHub, and generic skill directory URLs.
 */
export function parseSkillUrl(rawUrl: string): ParsedSkillUrl {
  const parsed = new URL(rawUrl);
  const host = parsed.hostname.toLowerCase();
  const segments = parsed.pathname.split("/").filter(Boolean);

  if (host === "skills.sh" || host === "www.skills.sh") {
    const owner = sanitizeRepoSegment(segments[0] ?? "community");
    const repo = sanitizeRepoSegment(segments[1] ?? "skills");
    const slug = sanitizeSlugCandidate(segments[2] ?? repo);
    const sourceRepo = `${owner}/${repo}`;

    return {
      normalizedUrl: parsed.toString(),
      sourceType: "skills_sh",
      sourceRepo,
      skillSlug: slug,
      suggestedName: slugToTitle(slug),
      defaultFaviconUrl: `https://github.com/${encodeURIComponent(owner)}.png?size=64`,
      rawSkillMdCandidates: [
        `https://raw.githubusercontent.com/${owner}/${repo}/main/skills/${slug}/SKILL.md`,
        `https://raw.githubusercontent.com/${owner}/${repo}/main/.agents/skills/${slug}/SKILL.md`,
        `https://raw.githubusercontent.com/${owner}/${repo}/main/${slug}/SKILL.md`,
        `https://raw.githubusercontent.com/${owner}/${repo}/master/skills/${slug}/SKILL.md`,
      ],
    };
  }

  if (host === "github.com" || host === "www.github.com") {
    const owner = sanitizeRepoSegment(segments[0] ?? "community");
    const repo = sanitizeRepoSegment((segments[1] ?? "skills").replace(/\.git$/i, ""));
    const sourceRepo = `${owner}/${repo}`;

    let branch = "main";
    let subSegments: string[] = [];

    if ((segments[2] === "tree" || segments[2] === "blob") && segments[3]) {
      branch = segments[3];
      subSegments = segments.slice(4);
    }

    const filteredSub = subSegments.filter((s) => s.toUpperCase() !== "SKILL.MD");
    const rawSlug = filteredSub[filteredSub.length - 1] ?? repo;
    const skillSlug = sanitizeSlugCandidate(rawSlug);

    const rawSkillMdCandidates: string[] = [];
    if (subSegments.length > 0) {
      const joined = filteredSub.join("/");
      if (joined) {
        rawSkillMdCandidates.push(
          `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(branch)}/${joined}/SKILL.md`
        );
      }
    }
    rawSkillMdCandidates.push(
      `https://raw.githubusercontent.com/${owner}/${repo}/main/skills/${skillSlug}/SKILL.md`,
      `https://raw.githubusercontent.com/${owner}/${repo}/main/SKILL.md`,
      `https://raw.githubusercontent.com/${owner}/${repo}/master/SKILL.md`
    );

    return {
      normalizedUrl: parsed.toString(),
      sourceType: "github",
      sourceRepo,
      skillSlug,
      suggestedName: slugToTitle(skillSlug),
      defaultFaviconUrl: `https://github.com/${encodeURIComponent(owner)}.png?size=64`,
      rawSkillMdCandidates,
    };
  }

  // Generic directory / documentation URL
  const hostLabel = sanitizeRepoSegment(host.replace(/^www\./, "").split(".")[0] ?? "web");
  const lastSeg = segments[segments.length - 1] ?? hostLabel;
  const skillSlug = sanitizeSlugCandidate(lastSeg);

  return {
    normalizedUrl: parsed.toString(),
    sourceType: "directory",
    sourceRepo: `${hostLabel}/skills`,
    skillSlug,
    suggestedName: slugToTitle(skillSlug),
    defaultFaviconUrl: `${parsed.origin}/favicon.ico`,
    rawSkillMdCandidates: [],
  };
}

export function parseSkillMdFrontmatter(markdown: string): {
  name?: string;
  description?: string;
} {
  const match = markdown.match(/^---\s*\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};

  const block = match[1];
  const lines = block.split(/\r?\n/);
  const fields: Record<string, string> = {};

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const keyMatch = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (!keyMatch) continue;

    const key = keyMatch[1].toLowerCase();
    let value = keyMatch[2].trim();

    // Handle multi-line YAML scalars (> or |)
    if (value === ">" || value === "|") {
      const collected: string[] = [];
      while (i + 1 < lines.length && /^\s+/.test(lines[i + 1])) {
        i += 1;
        collected.push(lines[i].trim());
      }
      value = collected.join(" ").trim();
    } else {
      value = value.replace(/^["']|["']$/g, "").trim();
    }

    if (value) {
      fields[key] = value;
    }
  }

  return {
    name: fields.name ? fields.name.slice(0, 120) : undefined,
    description: fields.description ? fields.description.slice(0, 500) : undefined,
  };
}

async function readLimitedText(response: Response): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > MAX_BODY_BYTES) {
          chunks.push(value.slice(0, MAX_BODY_BYTES - (total - value.byteLength)));
          break;
        }
        chunks.push(value);
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }

  const combined = new Uint8Array(
    chunks.reduce((acc, chunk) => acc + chunk.byteLength, 0)
  );
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder("utf-8", { fatal: false }).decode(combined);
}

async function safeFetchText(
  initialUrl: string,
  lookupFn?: DnsLookupFn
): Promise<{ finalUrl: string; text: string; contentType: string } | null> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const validated = await assertPublicHttpsUrl(currentUrl, lookupFn);
    const response = await fetch(validated.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent": "SkillVault-MetadataFetcher/1.0 (+https://github.com)",
        Accept: "text/html,text/markdown,text/plain;q=0.9,*/*;q=0.1",
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) return null;
      currentUrl = new URL(location, validated.toString()).toString();
      continue;
    }

    if (!response.ok) {
      return null;
    }

    const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
    const text = await readLimitedText(response);
    return { finalUrl: validated.toString(), text, contentType };
  }

  return null;
}

function extractHtmlMetadata(
  html: string,
  finalUrl: string,
  fallbackFavicon: string
): { title?: string; description?: string; faviconUrl: string } {
  const $ = load(html);

  const ogTitle = $('meta[property="og:title"]').attr("content")?.trim();
  const titleTag = $("title").first().text().trim();
  const h1Text = $("h1").first().text().trim();
  const title = (ogTitle || titleTag || h1Text || "").slice(0, 120) || undefined;

  const ogDesc = $('meta[property="og:description"]').attr("content")?.trim();
  const metaDesc = $('meta[name="description"]').attr("content")?.trim();
  const description = (ogDesc || metaDesc || "").slice(0, 500) || undefined;

  const iconHref =
    $('link[rel="icon"]').attr("href") ||
    $('link[rel="shortcut icon"]').attr("href") ||
    $('link[rel="apple-touch-icon"]').attr("href");

  let faviconUrl = fallbackFavicon;
  if (iconHref) {
    try {
      const resolved = new URL(iconHref.trim(), finalUrl);
      if (resolved.protocol === "https:") {
        faviconUrl = resolved.toString();
      }
    } catch {
      // Keep fallback
    }
  }

  return { title, description, faviconUrl };
}

/**
 * Fetches metadata safely for a skill URL using SSRF checks, frontmatter
 * parsing for GitHub / skills.sh, and HTML meta tag extraction.
 */
export async function fetchSafeMetadata(
  rawUrl: string,
  lookupFn?: DnsLookupFn
): Promise<ExtractedSkillMetadata> {
  const validated = await assertPublicHttpsUrl(rawUrl, lookupFn);
  const parsed = parseSkillUrl(validated.toString());

  let name = parsed.suggestedName;
  let description = "";
  let faviconUrl = parsed.defaultFaviconUrl;
  let fetchedFromRemote = false;

  // 1. Try SKILL.md raw frontmatter first for GitHub / skills.sh sources
  for (const candidateUrl of parsed.rawSkillMdCandidates) {
    try {
      const rawResult = await safeFetchText(candidateUrl, lookupFn);
      if (rawResult && rawResult.text) {
        const frontmatter = parseSkillMdFrontmatter(rawResult.text);
        if (frontmatter.name) {
          name = slugToTitle(frontmatter.name);
        }
        if (frontmatter.description) {
          description = frontmatter.description;
        }
        fetchedFromRemote = true;
        break;
      }
    } catch {
      // Continue trying fallback candidates or main page
    }
  }

  // 2. Fetch page HTML metadata (for favicon, or name/description if missing)
  try {
    const pageResult = await safeFetchText(parsed.normalizedUrl, lookupFn);
    if (pageResult && pageResult.text) {
      fetchedFromRemote = true;
      if (
        pageResult.contentType.includes("text/html") ||
        pageResult.text.trimStart().startsWith("<")
      ) {
        const htmlMeta = extractHtmlMetadata(
          pageResult.text,
          pageResult.finalUrl,
          parsed.defaultFaviconUrl
        );
        if (!description && htmlMeta.description) {
          description = htmlMeta.description;
        }
        if (parsed.sourceType === "directory" && htmlMeta.title) {
          name = htmlMeta.title;
        }
        faviconUrl = htmlMeta.faviconUrl;
      }
    }
  } catch {
    // Still return structured URL fallback metadata
  }

  return {
    url: parsed.normalizedUrl,
    name: name || parsed.skillSlug,
    description,
    sourceRepo: parsed.sourceRepo,
    skillSlug: parsed.skillSlug,
    sourceType: parsed.sourceType,
    faviconUrl,
    fetchedFromRemote,
  };
}
