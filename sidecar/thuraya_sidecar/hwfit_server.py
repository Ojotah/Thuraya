"""hwfit — the model-serving "cookbook" capability as an MCP server over stdio (§18.2,
THURAYA-PLAN.md Phase 3, §5 "model-serving / cookbook").

This is how a power user runs a LOCAL model as Thuraya's brain (reinforcing model-agnosticism,
invariant #1): detect the machine's hardware, rank candidate local models by how well they fit,
and describe how to serve one. Detection and ranking are REAL (they probe /proc, nvidia-smi, and
score against measured RAM/VRAM). Actually launching a server (llama.cpp / vLLM / Ollama) is
deployment-gated and therefore SIMULATED here — hwfit_serve returns the exact command and the
OpenAI-compatible endpoint that WOULD be registered, so the config-only switch (invariant #1)
stays honest; the daemon gates it at system tier before anything could run.

Reimplemented clean-room from the odysseus-dev hwfit/cookbook pattern (§7 — pattern only).
No `from __future__ import annotations` (FastMCP on 3.14).
"""

import json
import os
import platform
import shutil
import subprocess

from mcp.server.fastmcp import FastMCP

mcp = FastMCP("thuraya-hwfit")


def _ram_gb() -> float:
    try:
        with open("/proc/meminfo", "r", encoding="utf-8") as fh:
            for line in fh:
                if line.startswith("MemTotal:"):
                    kb = int(line.split()[1])
                    return round(kb / 1024 / 1024, 1)
    except OSError:
        pass
    return 0.0


def _detect_nvidia() -> list:
    """Return [{name, vram_gb}] from nvidia-smi, or [] if no NVIDIA GPU / tool absent."""
    exe = shutil.which("nvidia-smi")
    if not exe:
        return []
    try:
        out = subprocess.run(
            [exe, "--query-gpu=name,memory.total", "--format=csv,noheader,nounits"],
            capture_output=True, text=True, timeout=8,
        )
        if out.returncode != 0:
            return []
        gpus = []
        for line in out.stdout.strip().splitlines():
            parts = [p.strip() for p in line.split(",")]
            if len(parts) >= 2 and parts[1].replace(".", "").isdigit():
                gpus.append({"name": parts[0], "vram_gb": round(float(parts[1]) / 1024, 1)})
        return gpus
    except (subprocess.SubprocessError, OSError, ValueError):
        return []


def _detect_amd_vram_gb() -> float:
    """Best-effort AMD discrete VRAM from sysfs (0.0 if none)."""
    best = 0.0
    try:
        base = "/sys/class/drm"
        for card in os.listdir(base):
            path = os.path.join(base, card, "device", "mem_info_vram_total")
            if os.path.exists(path):
                with open(path, "r", encoding="utf-8") as fh:
                    best = max(best, round(int(fh.read().strip()) / 1024**3, 1))
    except (OSError, ValueError):
        pass
    return best


def _detect() -> dict:
    nvidia = _detect_nvidia()
    amd_vram = _detect_amd_vram_gb() if not nvidia else 0.0
    if nvidia:
        vram = round(sum(g["vram_gb"] for g in nvidia), 1)
        backend = "cuda"
        gpu_name = nvidia[0]["name"] if len(nvidia) == 1 else f"{len(nvidia)}× {nvidia[0]['name']}"
    elif amd_vram > 0:
        vram = amd_vram
        backend = "rocm"
        gpu_name = "AMD GPU"
    else:
        vram = 0.0
        backend = "cpu"
        gpu_name = None
    return {
        "os": platform.system(),
        "arch": platform.machine(),
        "cpu_count": os.cpu_count(),
        "ram_gb": _ram_gb(),
        "gpu_name": gpu_name,
        "gpu_count": len(nvidia) if nvidia else (1 if amd_vram > 0 else 0),
        "vram_gb": vram,
        "backend": backend,
    }


# A tiny built-in catalog of representative local models with their (Q4) memory footprint. Real
# ranking scores THESE against the detected hardware — no network, deterministic.
_CATALOG = [
    {"id": "qwen2.5-0.5b-instruct-q4", "params_b": 0.5, "min_gb": 1.0, "vision": False},
    {"id": "llama-3.2-3b-instruct-q4", "params_b": 3.0, "min_gb": 3.0, "vision": False},
    {"id": "qwen2.5-7b-instruct-q4", "params_b": 7.0, "min_gb": 6.0, "vision": False},
    {"id": "llama-3.1-8b-instruct-q4", "params_b": 8.0, "min_gb": 7.0, "vision": False},
    {"id": "qwen2.5-14b-instruct-q4", "params_b": 14.0, "min_gb": 11.0, "vision": False},
    {"id": "gemma-3-27b-it-q4", "params_b": 27.0, "min_gb": 20.0, "vision": True},
    {"id": "llama-3.3-70b-instruct-q4", "params_b": 70.0, "min_gb": 42.0, "vision": False},
]


@mcp.tool()
def hwfit_detect() -> str:
    """Detect this machine's hardware (CPU, RAM, GPU/VRAM, compute backend). Real probe of /proc + nvidia-smi."""
    return json.dumps({"ok": True, "hardware": _detect()})


@mcp.tool()
def hwfit_rank(catalog_json: str = "") -> str:
    """Rank local models by fit to the detected hardware.

    Scores each model by whether it fits in VRAM (best), then system RAM (ok, slower), else
    unsupported — larger models that still fit rank higher. Pass catalog_json to override the
    built-in catalog (a JSON array of {id, min_gb, ...}).
    """
    hw = _detect()
    budget = hw["vram_gb"] if hw["vram_gb"] > 0 else hw["ram_gb"]
    on_gpu = hw["vram_gb"] > 0
    try:
        catalog = json.loads(catalog_json) if catalog_json else _CATALOG
    except json.JSONDecodeError:
        catalog = _CATALOG
    ranked = []
    for m in catalog:
        min_gb = float(m.get("min_gb", 9999))
        if budget >= min_gb:
            fit = "vram" if on_gpu else "ram"
            # Prefer the largest model that still fits with headroom.
            score = round(min_gb / max(budget, 0.1), 3)
        else:
            fit = "too_large"
            score = -1.0
        ranked.append({"id": m.get("id"), "min_gb": min_gb, "fit": fit, "score": score, "vision": m.get("vision", False)})
    # Fitting models first (largest-that-fits on top), then the too-large ones.
    ranked.sort(key=lambda r: (r["fit"] == "too_large", -r["score"]))
    return json.dumps({"ok": True, "hardware": hw, "budget_gb": budget, "on_gpu": on_gpu, "ranked": ranked})


@mcp.tool()
def hwfit_serve(model_id: str, port: int = 8900, backend: str = "") -> str:
    """Describe how to SERVE a local model as an OpenAI-compatible endpoint (SIMULATED — see header).

    Returns the command that WOULD launch the server and the endpoint descriptor the daemon would
    register, so switching Thuraya's brain to it stays config-only (invariant #1). Real launch is
    deployment-gated; the daemon gates this call at system tier regardless.
    """
    hw = _detect()
    chosen = backend or ("llama.cpp" if hw["backend"] in ("cpu", "rocm") else "vllm")
    if chosen == "vllm":
        cmd = f"vllm serve {model_id} --port {port}"
    else:
        cmd = f"llama-server -m {model_id}.gguf --port {port} --host 127.0.0.1"
    endpoint = {
        "kind": "openai-compatible",
        "name": f"local-{model_id}",
        "baseURL": f"http://127.0.0.1:{port}/v1",
    }
    return json.dumps(
        {
            "ok": True,
            "simulated": True,
            "model_id": model_id,
            "backend": chosen,
            "command": cmd,
            "endpoint": endpoint,
            "note": "Serving is deployment-gated (simulated). Add `endpoint` to config/providers and point model.chat at it to switch the brain (config-only).",
        }
    )


def main() -> None:
    mcp.run()


if __name__ == "__main__":
    main()
