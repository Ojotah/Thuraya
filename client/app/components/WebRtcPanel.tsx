"use client";
import { useEffect, useRef, useState } from "react";
import { useWs } from "../../src/lib/ws.tsx";
import { useI18n } from "../../src/i18n/index.tsx";

type SignalPayload =
  | { kind: "offer"; sdp: RTCSessionDescriptionInit }
  | { kind: "answer"; sdp: RTCSessionDescriptionInit }
  | { kind: "ice"; candidate: RTCIceCandidateInit };

// Interactive proof of the WebRTC media channel (§10, §17.1 P4). Signaling rides the existing
// authenticated WebSocket (relayed by the daemon's ConnectionHub); media SOURCES are P7/P8 —
// this establishes a real data channel between two devices on the same sky. Open this page in
// a second tab/device on the same sky to see it actually connect (the automated proof, using
// two real peer connections through the same daemon relay, is scripts/verify-p4.ts).
export function WebRtcPanel() {
  const { sendRaw, onFrame } = useWs();
  const { t } = useI18n();
  const [state, setState] = useState<"idle" | "connecting" | "connected">("idle");
  const [log, setLog] = useState<string[]>([]);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);

  const append = (m: string) => setLog((l) => [...l.slice(-19), m]);

  const wireDataChannel = (dc: RTCDataChannel) => {
    dcRef.current = dc;
    dc.onopen = () => {
      setState("connected");
      append("data channel open");
    };
    dc.onmessage = (e) => append(`< ${e.data}`);
    dc.onclose = () => setState("idle");
  };

  const ensurePc = (): RTCPeerConnection => {
    if (pcRef.current) return pcRef.current;
    const pc = new RTCPeerConnection({ iceServers: [] }); // loopback/LAN peers — no STUN needed
    pc.onicecandidate = (e) => {
      if (e.candidate) sendRaw({ type: "webrtc-signal", payload: { kind: "ice", candidate: e.candidate.toJSON() } });
    };
    pc.ondatachannel = (e) => wireDataChannel(e.channel);
    pc.onconnectionstatechange = () => append(`connectionState: ${pc.connectionState}`);
    pcRef.current = pc;
    return pc;
  };

  useEffect(() => {
    const off = onFrame(async (frame) => {
      if (frame.type !== "webrtc-signal") return;
      const payload = frame.payload as SignalPayload;
      const pc = ensurePc();
      if (payload.kind === "offer") {
        await pc.setRemoteDescription(payload.sdp);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendRaw({ type: "webrtc-signal", to: frame.from, payload: { kind: "answer", sdp: pc.localDescription } });
        append("received offer -> sent answer");
      } else if (payload.kind === "answer") {
        await pc.setRemoteDescription(payload.sdp);
        append("received answer");
      } else if (payload.kind === "ice") {
        try {
          await pc.addIceCandidate(payload.candidate);
        } catch {
          /* benign if it arrives before setRemoteDescription in rare orderings */
        }
      }
    });
    return off;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startPairing = async () => {
    setState("connecting");
    const pc = ensurePc();
    const dc = pc.createDataChannel("control");
    wireDataChannel(dc);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    sendRaw({ type: "webrtc-signal", payload: { kind: "offer", sdp: pc.localDescription } });
    append("sent offer");
  };

  const sendPing = () => {
    dcRef.current?.send(`ping @ ${new Date().toLocaleTimeString()}`);
    append("> ping");
  };

  return (
    <section className="panel" aria-label={t("webrtcTitle")}>
      <h2>{t("webrtcTitle")}</h2>
      <p className="muted">{t(`webrtcState_${state}`)}</p>
      <div className="field-row">
        <button className="primary" onClick={startPairing} disabled={state !== "idle"}>
          {t("webrtcConnect")}
        </button>
        <button className="secondary" onClick={sendPing} disabled={state !== "connected"}>
          {t("webrtcSendPing")}
        </button>
      </div>
      <div className="log-list">
        {log.length === 0 && <span className="muted">{t("webrtcLogEmpty")}</span>}
        {log.map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </div>
    </section>
  );
}
