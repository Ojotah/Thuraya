import { describe, it, expect, vi } from "vitest";
import { SessionStore, getInitialState } from "./store.ts";

describe("SessionStore", () => {
  it("provides initial state via getSnapshot", () => {
    const store = new SessionStore(getInitialState());
    expect(store.getSnapshot().status).toBe("connecting");
    expect(store.getSnapshot().messages).toEqual([]);
  });

  it("updates state and notifies subscribers", () => {
    const store = new SessionStore(getInitialState());
    const listener = vi.fn();
    store.subscribe(listener);

    store.setState({ status: "open" });

    expect(store.getSnapshot().status).toBe("open");
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("supports functional updates", () => {
    const store = new SessionStore(getInitialState());
    store.setState((prev) => ({ historyLength: prev.historyLength + 5 }));
    expect(store.getSnapshot().historyLength).toBe(5);
  });

  it("prevents unnecessary updates if state values are identical", () => {
    const store = new SessionStore(getInitialState());
    const listener = vi.fn();
    store.subscribe(listener);

    // Initial value is "connecting", so this should not fire
    store.setState({ status: "connecting" });
    expect(listener).not.toHaveBeenCalled();
  });

  it("allows unsubscription", () => {
    const store = new SessionStore(getInitialState());
    const listener = vi.fn();
    const unsub = store.subscribe(listener);

    unsub();
    store.setState({ status: "open" });
    expect(listener).not.toHaveBeenCalled();
  });
});
