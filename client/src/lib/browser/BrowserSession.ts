import { BrowserHost, BrowserPayload, BrowserSessionState, PageContent, SearchResult, WebMode } from "./types";

function looksLikeUrl(s: string): boolean {
  const t = s.trim();
  return /^https?:\/\//i.test(t) || /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(t);
}

function normalizeUrl(s: string): string {
  const t = s.trim();
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

export class BrowserSession {
  public id: string;
  private host: BrowserHost;
  private state: BrowserSessionState;
  private listeners: Set<() => void> = new Set();
  private lastPayloadSig: string = "";

  constructor(id: string, host: BrowserHost) {
    this.id = id;
    this.host = host;
    this.state = {
      mode: "search",
      omni: "",
      results: null,
      page: null,
      browseUrl: null,
      tabs: [],
      loading: false,
      error: null,
      readerScale: 0,
      iframeLoading: false,
      isReaderable: null,
    };
  }

  public getState(): BrowserSessionState {
    return this.state;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit() {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private updateState(patch: Partial<BrowserSessionState>) {
    this.state = { ...this.state, ...patch };
    this.emit();
  }

  public async doSearch(query: string) {
    this.updateState({ mode: "search", loading: true, error: null, page: null, browseUrl: null });
    
    try {
      const res = await this.host.callTool("web_search", { query, limit: 10 });
      const content = res.content as { ok?: boolean; results?: SearchResult[]; error?: string } | undefined;
      
      this.updateState({ loading: false });
      
      if (!content || content.ok === false) {
        this.updateState({ error: content?.error ?? this.host.t("web.errSearch"), results: [] });
        return;
      }
      this.updateState({ results: content.results ?? [] });
    } catch (err) {
      this.updateState({ loading: false, error: this.host.t("web.errSearch"), results: [] });
    }
  }

  public async doRead(url: string) {
    this.updateState({ mode: "reader", loading: true, error: null });
    
    try {
      const res = await this.host.callTool("read_page", { url });
      const content = res.content as (PageContent & { ok?: boolean; error?: string }) | undefined;
      
      this.updateState({ loading: false });
      
      if (!content || content.ok === false) {
        this.updateState({ error: content?.error ?? this.host.t("web.errRead") });
        return;
      }
      
      const pc: PageContent = { 
        url: content.url, 
        title: content.title, 
        byline: content.byline, 
        text: content.text, 
        links: content.links ?? [], 
        truncated: content.truncated 
      };
      
      const currentTabs = this.state.tabs;
      const newTabs = currentTabs.some((x) => x.url === content.url) 
        ? currentTabs 
        : [...currentTabs.slice(-7), { url: content.url, title: content.title ?? content.url }];

      this.updateState({ page: pc, omni: content.url, tabs: newTabs });
    } catch (err) {
      this.updateState({ loading: false, error: this.host.t("web.errRead") });
    }
  }

  public doBrowse(url: string) {
    const currentTabs = this.state.tabs;
    const newTabs = currentTabs.some((x) => x.url === url) 
      ? currentTabs 
      : [...currentTabs.slice(-7), { url, title: url }];

    this.updateState({
      mode: "browse",
      error: null,
      iframeLoading: true,
      isReaderable: null,
      browseUrl: url,
      omni: url,
      tabs: newTabs
    });
  }

  public submitOmni(value: string) {
    const v = value.trim();
    if (!v) return;
    if (looksLikeUrl(v)) {
      this.doBrowse(normalizeUrl(v));
    } else {
      this.doSearch(v);
    }
  }

  public setOmni(value: string) {
    this.updateState({ omni: value });
  }

  public setMode(mode: WebMode) {
    this.updateState({ mode });
  }

  public setReaderable(value: boolean) {
    this.updateState({ isReaderable: value });
  }

  public setReaderScale(scale: number) {
    this.updateState({ readerScale: scale });
  }

  public setIframeLoading(loading: boolean) {
    this.updateState({ iframeLoading: loading });
  }

  public syncPayload(p: BrowserPayload) {
    const sig = JSON.stringify({ m: p.mode, q: p.query, u: p.url, r: !!p.results, pg: !!p.page });
    if (sig === this.lastPayloadSig) return;
    this.lastPayloadSig = sig;

    if (p.page) { 
      this.updateState({ page: p.page, mode: "reader", omni: p.page.url }); 
      return; 
    }
    if (p.results) { 
      this.updateState({ results: p.results, mode: "search" }); 
      if (p.query) this.updateState({ omni: p.query }); 
      return; 
    }
    if (p.url) { 
      void this.doBrowse(p.url); 
      return; 
    }
    if (p.query) { 
      void this.doSearch(p.query); 
      return; 
    }
  }
}
