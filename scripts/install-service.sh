#!/usr/bin/env bash
# Install the Thuraya daemon as a systemd --user service (§14, P1).
# Run once after cloning/moving the repo. Safe to re-run — idempotent.
# Never runs as root; the service runs under your own user account.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
THURAYA_DIR="$(dirname "$SCRIPT_DIR")"
DAEMON_MAIN="$THURAYA_DIR/daemon/src/main.ts"
CONFIG_PATH="$THURAYA_DIR/config/thuraya.config.json"
UNIT_SRC="$THURAYA_DIR/deploy/thuraya-daemon.service"
UNIT_DIR="$HOME/.config/systemd/user"
UNIT_DEST="$UNIT_DIR/thuraya-daemon.service"

# Resolve node (prefer nvm-managed) and tsx.
NODE_BIN="$(which node)"
TSX_BIN="$(which tsx 2>/dev/null || echo "$THURAYA_DIR/node_modules/.bin/tsx")"

echo "==> Installing Thuraya daemon service"
echo "    Daemon main : $DAEMON_MAIN"
echo "    Config      : $CONFIG_PATH"
echo "    Node        : $NODE_BIN"

mkdir -p "$UNIT_DIR"

# Substitute real paths into the template.
sed \
  -e "s|DAEMON_MAIN|$DAEMON_MAIN|g" \
  -e "s|CONFIG_PATH|$CONFIG_PATH|g" \
  -e "s|/usr/bin/node|$NODE_BIN|g" \
  -e "s|tsx |$TSX_BIN |g" \
  "$UNIT_SRC" > "$UNIT_DEST"

systemctl --user daemon-reload
systemctl --user enable thuraya-daemon
echo "==> Service installed. Start with:"
echo "    systemctl --user start thuraya-daemon"
echo "    systemctl --user status thuraya-daemon"
echo "    journalctl --user -u thuraya-daemon -f"
