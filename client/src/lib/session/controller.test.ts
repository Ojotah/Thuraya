import { describe, it, expect, vi, beforeEach } from "vitest";
import { SessionController } from "./controller.ts";
import { SessionStore, getInitialState } from "./store.ts";
import type { ITransportService, TransportStatus } from "../transport/types.ts";

vi.mock("../device.ts", () => ({
  getOrCreateDeviceId: () => "test-device-id",
  detectDeviceClass: () => "desktop",
  detectSensors: () => ({ camera: false, mic: false })
}));

class MockTransport implements ITransportService {
  private statusCb: ((s: TransportStatus) => void) | null = null;
  private msgCb: ((f: any) => void) | null = null;
  private status: TransportStatus = "closed";

  public onStatusChange(cb: (status: any) => void) {
    this.statusCb = cb;
    return () => { this.statusCb = null; };
  }
  public subscribe(cb: (frame: any) => void) {
    this.msgCb = cb;
    return () => { this.msgCb = null; };
  }
  public async connect(url: string, token: string, hs: () => any) {
    this.status = "open";
    if (this.statusCb) this.statusCb("open");
  }
  public disconnect() {
    this.status = "closed";
    if (this.statusCb) this.statusCb("closed");
  }
  public send = vi.fn();
  public getStatus = () => this.status;
  
  // Test helper
  public triggerFrame(frame: any) {
    if (this.msgCb) this.msgCb(frame);
  }
}

describe("SessionController", () => {
  let transport: MockTransport;
  let store: SessionStore;
  let controller: SessionController;

  beforeEach(() => {
    transport = new MockTransport();
    store = new SessionStore(getInitialState());
    controller = new SessionController(transport, store);
  });

  it("connects and updates transport status", async () => {
    controller.connect("ws://localhost", "token");
    expect(store.getSnapshot().status).toBe("open");
  });

  it("handles session initialization frames", () => {
    controller.connect("ws://localhost", "token");
    transport.triggerFrame({
      channel: "session",
      event: "update",
      payload: {
        skyId: "sky-123",
        skies: [{ id: "sky-123", created_at: "now" }],
        history: [{ role: "user", content: "hello" }]
      }
    });

    const state = store.getSnapshot();
    expect(state.skyId).toBe("sky-123");
    expect(state.skies[0].id).toBe("sky-123");
    expect(state.messages).toEqual([{ role: "user", text: "hello" }]);
  });

  it("handles incoming turn events", () => {
    controller.connect("ws://localhost", "token");
    
    // Fake the user sending a message first so there's history
    store.setState({ messages: [{ role: "user", text: "hello" }] });
    
    transport.triggerFrame({
      channel: "turn",
      event: "update",
      payload: {
        speech: { spokenText: "hello there" }
      }
    });

    expect(store.getSnapshot().lastSpeech?.spokenText).toBe("hello there");

    transport.triggerFrame({
      channel: "turn",
      event: "done",
      payload: { text: "world" }
    });

    expect(store.getSnapshot().messages).toEqual([
      { role: "user", text: "hello" },
      { role: "assistant", text: "world" }
    ]);
  });

  it("sends chat and updates local state optimistically", () => {
    controller.connect("ws://localhost", "token");
    controller.sendChat("test message");
    
    expect(store.getSnapshot().messages).toEqual([{ role: "user", text: "test message" }]);
    expect(store.getSnapshot().turnActive).toBe(true);
    expect(transport.send).toHaveBeenCalledWith(expect.objectContaining({
      type: "chat",
      text: "test message"
    }));
  });

  it("handles tool calls with timeouts", async () => {
    controller.connect("ws://localhost", "token");
    
    const promise = controller.callTool("test_tool", { arg: 1 }, { timeoutMs: 50 });
    
    expect(transport.send).toHaveBeenCalledWith(expect.objectContaining({
      type: "ui-tool",
      tool: "test_tool"
    }));

    // Should timeout
    const result = await promise;
    expect(result.ok).toBe(false);
    expect(result.error).toBe("timeout");
  });

  it("resolves tool calls when ui/update frame arrives", async () => {
    controller.connect("ws://localhost", "token");
    
    const promise = controller.callTool("test_tool", { arg: 1 });
    
    // Extract the requestId from the send call
    const call = transport.send.mock.calls[0][0];
    const requestId = call.requestId;

    transport.triggerFrame({
      channel: "ui",
      event: "update",
      payload: {
        requestId,
        ok: true,
        content: { foo: "bar" }
      }
    });

    const result = await promise;
    expect(result.ok).toBe(true);
    expect(result.content).toEqual({ foo: "bar" });
  });
});
