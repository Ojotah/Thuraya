const WebSocket = require('ws');
const ws = new WebSocket('ws://127.0.0.1:8888/v1/stream?skyId=demo-sky');

ws.on('open', () => {
  console.log("Connected. Sending message...");
  ws.send(JSON.stringify({ text: "hi", skyId: "demo-sky" }));
});

ws.on('message', (data) => {
  console.log("RECEIVED:", data.toString());
});

ws.on('error', (err) => {
  console.error("WS ERROR:", err);
});

ws.on('close', () => {
  console.log("Connection closed.");
});

setTimeout(() => {
  console.log("Timeout.");
  ws.close();
}, 25000);
