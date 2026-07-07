"""pty — a REAL pseudo-terminal capability exposed as an MCP server over stdio (§18.2,
THURAYA-PLAN.md Phase 3).

This closes the daemon's "pipe-only" terminal limitation (see daemon/src/terminal/session.ts):
node-pty is a native addon and unavailable in the no-new-deps Node workspace, so the genuine PTY
lives here, in Python's stdlib. A program launched through pty_open runs under a real controlling
terminal: os.isatty() is true, curses / full-screen TUIs work, and pty_resize performs an actual
TIOCSWINSZ ioctl (a real SIGWINCH-driving resize, not the bookkeeping the piped path could only
fake). Node and Python tools are indistinguishable to the model — same registry, same envelope.

Reimplemented clean-room from the odysseus-dev shell pattern (§7 — pattern only, no copied source).

Sessions persist for the life of this server process; the daemon polls pty_read between the
model's turns (and the WS transport can relay it to a live terminal star). No
`from __future__ import annotations` — FastMCP introspects real annotation classes on 3.14.
"""

import errno
import fcntl
import json
import os
import pty
import select
import shlex
import signal
import struct
import termios
import time

from mcp.server.fastmcp import FastMCP

mcp = FastMCP("thuraya-pty")

# session_id -> {"fd": master fd, "pid": child pid, "cmd": str, "buffer": bytes, "exit": int|None}
_SESSIONS: dict = {}
_COUNTER = {"n": 0}
_MAX_BUFFER = 200_000  # cap retained unread output per session


def _set_winsize(fd: int, cols: int, rows: int) -> None:
    """Real TIOCSWINSZ ioctl on the PTY master — the kernel delivers SIGWINCH to the child."""
    winsize = struct.pack("HHHH", rows, cols, 0, 0)
    fcntl.ioctl(fd, termios.TIOCSWINSZ, winsize)


def _drain(fd: int, timeout_s: float) -> bytes:
    """Read whatever is available on the master fd within timeout_s (non-blocking select loop)."""
    chunks = []
    deadline = time.monotonic() + timeout_s
    while True:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            break
        r, _, _ = select.select([fd], [], [], max(0.0, remaining))
        if not r:
            break
        try:
            data = os.read(fd, 65536)
        except OSError as e:
            # EIO on Linux == the child closed the slave side (process exited).
            if e.errno == errno.EIO:
                break
            raise
        if not data:
            break
        chunks.append(data)
        # Once we've grabbed something, only keep draining what's instantly ready.
        deadline = min(deadline, time.monotonic() + 0.05)
    return b"".join(chunks)


def _reap(session_id: str) -> None:
    """Non-blocking waitpid to detect child exit and record the code."""
    sess = _SESSIONS.get(session_id)
    if not sess or sess["exit"] is not None:
        return
    try:
        pid, status = os.waitpid(sess["pid"], os.WNOHANG)
    except ChildProcessError:
        sess["exit"] = sess["exit"] if sess["exit"] is not None else 0
        return
    if pid == 0:
        return  # still running
    if os.WIFEXITED(status):
        sess["exit"] = os.WEXITSTATUS(status)
    elif os.WIFSIGNALED(status):
        sess["exit"] = -os.WTERMSIG(status)


@mcp.tool()
def pty_open(command: str, cwd: str = "", cols: int = 80, rows: int = 24) -> str:
    """Open a REAL pseudo-terminal running `command` (via /bin/sh -c) and return its session id.

    The program runs under a controlling TTY: isatty() is true, so interactive and full-screen
    programs behave as in a real terminal. Use pty_read to get output, pty_write to send input,
    pty_resize to change dimensions, pty_close to end it.
    """
    pid, master_fd = pty.fork()
    if pid == 0:  # child
        try:
            if cwd:
                os.chdir(cwd)
            os.environ["TERM"] = os.environ.get("TERM", "xterm-256color")
            os.execvp("/bin/sh", ["/bin/sh", "-c", command])
        except Exception:  # pragma: no cover - exec failure path
            os._exit(127)
    # parent
    _set_winsize(master_fd, cols, rows)
    _COUNTER["n"] += 1
    session_id = f"pty-{_COUNTER['n']:04d}-{pid}"
    _SESSIONS[session_id] = {"fd": master_fd, "pid": pid, "cmd": command, "buffer": b"", "exit": None}
    return json.dumps({"ok": True, "session_id": session_id, "pid": pid, "cols": cols, "rows": rows})


@mcp.tool()
def pty_read(session_id: str, timeout_ms: int = 400) -> str:
    """Read new output from a PTY session (waits up to timeout_ms for output to appear).

    Returns {output, running, exit_code}. Output is UTF-8 (invalid bytes replaced).
    """
    sess = _SESSIONS.get(session_id)
    if not sess:
        return json.dumps({"ok": False, "error": f"No PTY session {session_id}"})
    data = b""
    if sess["exit"] is None:
        try:
            data = _drain(sess["fd"], max(0.0, timeout_ms / 1000.0))
        except OSError:
            data = b""
    _reap(session_id)
    buffered = sess["buffer"] + data
    if len(buffered) > _MAX_BUFFER:
        buffered = b"...[truncated]...".join([buffered[: _MAX_BUFFER // 2], buffered[-_MAX_BUFFER // 2 :]])
    sess["buffer"] = b""
    return json.dumps(
        {
            "ok": True,
            "session_id": session_id,
            "output": buffered.decode("utf-8", "replace"),
            "running": sess["exit"] is None,
            "exit_code": sess["exit"],
        }
    )


@mcp.tool()
def pty_write(session_id: str, data: str) -> str:
    """Write text to a PTY session's input. Include a trailing newline to submit a line."""
    sess = _SESSIONS.get(session_id)
    if not sess:
        return json.dumps({"ok": False, "error": f"No PTY session {session_id}"})
    if sess["exit"] is not None:
        return json.dumps({"ok": False, "error": "Session has exited."})
    try:
        os.write(sess["fd"], data.encode("utf-8"))
        return json.dumps({"ok": True, "session_id": session_id, "wrote": len(data)})
    except OSError as e:
        return json.dumps({"ok": False, "error": str(e)})


@mcp.tool()
def pty_resize(session_id: str, cols: int, rows: int) -> str:
    """Resize a PTY (real TIOCSWINSZ ioctl → the child receives SIGWINCH and redraws)."""
    sess = _SESSIONS.get(session_id)
    if not sess:
        return json.dumps({"ok": False, "error": f"No PTY session {session_id}"})
    try:
        _set_winsize(sess["fd"], cols, rows)
        return json.dumps({"ok": True, "session_id": session_id, "cols": cols, "rows": rows})
    except OSError as e:
        return json.dumps({"ok": False, "error": str(e)})


@mcp.tool()
def pty_close(session_id: str) -> str:
    """Close a PTY session (SIGHUP the child, close the master fd)."""
    sess = _SESSIONS.pop(session_id, None)
    if not sess:
        return json.dumps({"ok": False, "error": f"No PTY session {session_id}"})
    if sess["exit"] is None:
        try:
            os.kill(sess["pid"], signal.SIGHUP)
        except ProcessLookupError:
            pass
    try:
        os.close(sess["fd"])
    except OSError:
        pass
    return json.dumps({"ok": True, "session_id": session_id})


@mcp.tool()
def pty_list() -> str:
    """List open PTY sessions with their commands and running state."""
    for sid in list(_SESSIONS):
        _reap(sid)
    out = [
        {"session_id": sid, "cmd": s["cmd"], "pid": s["pid"], "running": s["exit"] is None, "exit_code": s["exit"]}
        for sid, s in _SESSIONS.items()
    ]
    return json.dumps({"ok": True, "sessions": out})


def main() -> None:
    mcp.run()


if __name__ == "__main__":
    main()
