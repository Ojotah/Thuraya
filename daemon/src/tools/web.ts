// web_search tool (§12, §3.5). Read tier — searching never needs a permission gate.
// Uses the DuckDuckGo Instant Answer API (no API key required) plus a DuckDuckGo HTML scrape
// fallback for richer results. This is what the orchestrator calls automatically when
// manage_package lookup fails to find a package (the auto-resolve-unknown flow, §12).
import { execFileSync } from "node:child_process";
import type { Tool } from "./registry.ts";

interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  source?: string;
}

/** Call DuckDuckGo Instant Answer API (JSON, no key required). */
async function ddgInstant(query: string): Promise<{ abstract: string; source: string; results: SearchResult[] }> {
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const raw = execFileSync("curl", ["-sL", "--max-time", "15", url], {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 20000,
    });
    const data = JSON.parse(raw) as {
      AbstractText?: string;
      AbstractSource?: string;
      AbstractURL?: string;
      RelatedTopics?: Array<{ Text?: string; FirstURL?: string; Name?: string }>;
    };

    const results: SearchResult[] = [];
    if (data.AbstractText) {
      results.push({
        title: data.AbstractSource ?? query,
        url: data.AbstractURL ?? "",
        snippet: data.AbstractText,
        source: "ddg-instant",
      });
    }
    for (const t of data.RelatedTopics ?? []) {
      if (t.Text && t.FirstURL) {
        results.push({ title: t.Text.slice(0, 80), url: t.FirstURL, snippet: t.Text, source: "ddg-related" });
      }
    }
    return { abstract: data.AbstractText ?? "", source: data.AbstractSource ?? "", results };
  } catch {
    return { abstract: "", source: "", results: [] };
  }
}

/** DuckDuckGo HTML scrape for richer link results (rate-limit friendly — no key). */
async function ddgHtml(query: string): Promise<SearchResult[]> {
  try {
    const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    const raw = execFileSync(
      "curl",
      ["-sL", "--max-time", "15", "-A", "Mozilla/5.0 (compatible; Thuraya/0.3)", url],
      { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 20000 },
    );
    // DDG HTML has class="result__a" BEFORE href= in the attribute list.
    // e.g. <a class="result__a" href="//duckduckgo.com/l/?uddg=...">Title</a>
    const linkRe = /class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
    const snippetRe = /class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
    const snippets: string[] = [];
    let sm: RegExpExecArray | null;
    while ((sm = snippetRe.exec(raw)) !== null) {
      snippets.push(sm[1].replace(/<[^>]+>/g, "").trim());
    }
    const results: SearchResult[] = [];
    let m: RegExpExecArray | null;
    let i = 0;
    while ((m = linkRe.exec(raw)) !== null && results.length < 10) {
      const rawHref = m[1];
      const title = m[2].replace(/<[^>]+>/g, "").trim();
      if (!title || !rawHref) continue;
      // DDG wraps the real URL: //duckduckgo.com/l/?uddg=<percent-encoded-url>
      let realUrl = rawHref;
      const uddg = rawHref.match(/[?&]uddg=([^&]+)/);
      if (uddg) {
        try { realUrl = decodeURIComponent(uddg[1]); } catch { realUrl = uddg[1]; }
      } else if (rawHref.startsWith("//")) {
        realUrl = "https:" + rawHref;
      }
      results.push({ title, url: realUrl, snippet: snippets[i] ?? "", source: "ddg-html" });
      i++;
    }
    return results;
  } catch {
    return [];
  }
}

export const webSearchTool: Tool = {
  name: "web_search",
  description:
    "Search the web for any query. Read-only — searching never requires a permission gate. " +
    "Returns a list of results with titles, URLs, and snippets. " +
    "Used automatically by the agent when manage_package lookup fails (§12), to find the " +
    "official install source for unknown software before proposing an install method.",
  parameters: {
    type: "object",
    required: ["query"],
    additionalProperties: false,
    properties: {
      query: { type: "string", description: "Search query." },
      limit: { type: "number", description: "Max results to return (default 10)." },
    },
  },
  tier: "read",
  async execute(args: unknown) {
    const { query, limit = 10 } = args as { query: string; limit?: number };
    if (!query.trim()) return { ok: false, error: "Empty query" };

    // Attempt both sources in parallel; merge results.
    const [instant, html] = await Promise.all([ddgInstant(query), ddgHtml(query)]);

    // Merge, dedupe by URL, prefer instant's abstract first.
    const seen = new Set<string>();
    const merged: SearchResult[] = [];
    for (const r of [...instant.results, ...html]) {
      if (!seen.has(r.url) && r.url) {
        seen.add(r.url);
        merged.push(r);
      }
    }

    const results = merged.slice(0, limit);
    return {
      ok: true,
      query,
      results,
      count: results.length,
      abstract: instant.abstract || undefined,
      abstract_source: instant.source || undefined,
    };
  },
};
