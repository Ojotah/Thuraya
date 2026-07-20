export type WebMode = "search" | "browse" | "reader";

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  source?: string;
}

export interface PageContent {
  url: string;
  title: string | null;
  byline: string | null;
  text: string;
  links: { text: string; href: string }[];
  truncated?: boolean;
}

export interface Tab {
  url: string;
  title: string;
}

export interface BrowserPayload {
  mode?: WebMode;
  query?: string;
  url?: string;
  results?: SearchResult[];
  page?: PageContent;
}

export interface BrowserSessionState {
  mode: WebMode;
  omni: string;
  results: SearchResult[] | null;
  page: PageContent | null;
  browseUrl: string | null;
  tabs: Tab[];
  loading: boolean;
  error: string | null;
  readerScale: number;
  iframeLoading: boolean;
  isReaderable: boolean | null;
}

/** 
 * Framework-independent host adapter that gives the browser session 
 * access to transport APIs and translations without coupling to React or Daemon directly.
 */
export interface BrowserHost {
  callTool(name: string, args: Record<string, unknown>): Promise<{ content?: unknown; error?: string; ok?: boolean }>;
  t(key: string): string;
}
