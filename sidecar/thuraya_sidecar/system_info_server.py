"""system_info — a Python capability exposed as an MCP server over stdio (§18.2).

This proves the Node<->Python boundary: the daemon launches this as a child process
and speaks MCP over stdio, so the tool is indistinguishable from a native Node tool in
the registry. No bespoke RPC. Uses only the stdlib for the actual system probe.

Note: no `from __future__ import annotations` — FastMCP (mcp 1.7.x) introspects real
annotation classes, and stringized annotations break its tool registration on 3.14.
"""

import json
import os
import platform
import shutil
import time

from mcp.server.fastmcp import FastMCP

mcp = FastMCP("thuraya-system-info")

_STARTED = time.time()


def _mem_info() -> dict:
    """Best-effort memory info from /proc/meminfo (Linux); empty dict elsewhere."""
    info: dict[str, int] = {}
    try:
        with open("/proc/meminfo", "r", encoding="utf-8") as fh:
            for line in fh:
                key, _, rest = line.partition(":")
                kb = rest.strip().split(" ", 1)[0]
                if kb.isdigit():
                    info[key.strip()] = int(kb)
        total = info.get("MemTotal", 0)
        avail = info.get("MemAvailable", 0)
        return {
            "total_mb": round(total / 1024),
            "available_mb": round(avail / 1024),
            "used_mb": round((total - avail) / 1024),
        }
    except OSError:
        return {}


@mcp.tool()
def system_info(verbose: bool = False) -> str:
    """Report host system information (OS, CPU count, memory, disk).

    Args:
        verbose: when true, include extra fields (kernel, python, env sample).

    Returns a JSON string (structured, model-facing — never raw binary).
    """
    du = shutil.disk_usage("/")
    result: dict = {
        "os": platform.system(),
        "release": platform.release(),
        "arch": platform.machine(),
        "hostname": platform.node(),
        "cpu_count": os.cpu_count(),
        "memory": _mem_info(),
        "disk": {
            "total_gb": round(du.total / 1024**3, 1),
            "free_gb": round(du.free / 1024**3, 1),
        },
        "uptime_s": round(time.time() - _STARTED, 3),
    }
    if verbose:
        result["kernel"] = platform.version()
        result["python"] = platform.python_version()
        result["cwd"] = os.getcwd()
    return json.dumps(result)


def main() -> None:
    # Default transport is stdio — exactly what the daemon's MCP host expects.
    mcp.run()


if __name__ == "__main__":
    main()
