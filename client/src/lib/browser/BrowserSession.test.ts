import { describe, it, expect, vi } from "vitest";
import { BrowserSession } from "./BrowserSession";
import { BrowserHost } from "./types";

describe("BrowserSession", () => {
  const mockHost: BrowserHost = {
    callTool: vi.fn(),
    t: (k: string) => k,
  };

  it("initializes with default state", () => {
    const session = new BrowserSession("test-1", mockHost);
    const state = session.getState();
    expect(state.mode).toBe("search");
    expect(state.omni).toBe("");
    expect(state.results).toBeNull();
    expect(state.tabs).toEqual([]);
  });

  it("doBrowse updates tabs and mode", () => {
    const session = new BrowserSession("test-1", mockHost);
    session.doBrowse("https://example.com");
    
    const state = session.getState();
    expect(state.mode).toBe("browse");
    expect(state.browseUrl).toBe("https://example.com");
    expect(state.tabs.length).toBe(1);
    expect(state.tabs[0].url).toBe("https://example.com");
  });

  it("doBrowse truncates tabs to 7 items", () => {
    const session = new BrowserSession("test-1", mockHost);
    for (let i = 0; i < 10; i++) {
      session.doBrowse(`https://example.com/${i}`);
    }
    
    const state = session.getState();
    expect(state.tabs.length).toBe(8);
    expect(state.tabs[0].url).toBe("https://example.com/2");
    expect(state.tabs[7].url).toBe("https://example.com/9");
  });

  it("syncPayload updates state correctly based on signature diffing", () => {
    const session = new BrowserSession("test-1", mockHost);
    
    // Simulating model sending a page payload
    session.syncPayload({
      page: {
        url: "https://example.com/read",
        title: "Test Page",
        byline: null,
        text: "Content...",
        links: []
      }
    });

    const state = session.getState();
    expect(state.mode).toBe("reader");
    expect(state.omni).toBe("https://example.com/read");
    expect(state.page?.title).toBe("Test Page");
  });
});
