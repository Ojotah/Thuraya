import WebSocket from 'ws';
const ws = new WebSocket('ws://127.0.0.1:8888');

ws.on('open', () => {
  console.log("Connected. Sending hello...");
  ws.send(JSON.stringify({ type: "hello", deviceId: "dev-1", deviceClass: "desktop", token: "dev-pairing-token" }));
});

ws.on('message', (data) => {
  const msg = JSON.parse(data.toString());
  console.log("RECEIVED:", msg);
  if (msg.channel === "session" && msg.event === "update") {
    console.log("Session opened. Sending chat...");
    ws.send(JSON.stringify({ type: "chat", text: "what is determinism", modality: "text" }));
  }
});

ws.on('error', (err) => console.error("WS ERROR:", err));
ws.on('close', () => {
  console.log("Connection closed.");
  process.exit(0);
});
