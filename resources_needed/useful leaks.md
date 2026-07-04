# Useful System Prompt Leaks for Thuraya

This document analyzes the leaked system prompts from `system_prompts_leaks-main` to determine **which** files are useful, **what** they contain, and **how** they can be integrated into the specific subsystems of the Thuraya project.

## System & Computer Use (Phase 1, 3)
> **How to use in Thuraya:** Provides exact system prompt structures for controlling desktop environments, manipulating files, and interacting with the browser securely. Use to refine Thuraya's synthetic input and tool layer.

**Useful Files:**
- **`Anthropic/Claude Code/bundled-skills/claude-api.md`**: General instructions for this capability.
- **`Anthropic/claude-design.md`**: General instructions for this capability.
- **`Anthropic/Official/all.md`**: General instructions for this capability.
- **`OpenAI/Codex/gpt-5.5.md`**: General instructions for this capability.
- **`Anthropic/claude-cowork.md`**: General instructions for this capability.
- **`Anthropic/raw/claude-sonnet-4.6-raw.md`**: General instructions for this capability.
- **`Anthropic/raw/claude-opus-4.6-raw.md`**: General instructions for this capability.
- **`Anthropic/claude-sonnet-5.md`**: General instructions for this capability.
- **`Anthropic/claude-fable-5.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.8.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.7.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.6.md`**: General instructions for this capability.
- **`Anthropic/claude-sonnet-4.6.md`**: General instructions for this capability.
- **`Anthropic/Claude Code/bundled-skills/update-config.md`**: General instructions for this capability.
- **`Anthropic/old/claude-4.5-sonnet.md`**: General instructions for this capability.
- **`Anthropic/Claude Code/claude-code-2.1.172-opus-4.6.md`**: Rules for outputting code diffs, utilizing developer tools, and summarizing code changes.
- **`OpenAI/gpt-5.5-thinking.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-sonnet-full-system-message-humanreadable.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-full-system-message-with-all-tools.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-sonnet.md`**: General instructions for this capability.

## Visualization Layer & Artifacts (Phase 5, 6)
> **How to use in Thuraya:** Use these leaks to build Thuraya's dynamic widget layer. They contain instructions on how to instruct the LLM to output structured JSON or UI components instead of plain text, perfect for the Pleiades visualization layer.

**Useful Files:**
- **`Anthropic/Claude Code/bundled-skills/claude-api.md`**: General instructions for this capability.
- **`Anthropic/claude-design.md`**: General instructions for this capability.
- **`Anthropic/Official/all.md`**: General instructions for this capability.
- **`OpenAI/Codex/gpt-5.5.md`**: General instructions for this capability.
- **`Anthropic/claude-cowork.md`**: General instructions for this capability.
- **`Anthropic/raw/claude-sonnet-4.6-raw.md`**: General instructions for this capability.
- **`Anthropic/raw/claude-opus-4.6-raw.md`**: General instructions for this capability.
- **`Anthropic/claude-sonnet-5.md`**: General instructions for this capability.
- **`Anthropic/claude-fable-5.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.8.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.7.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.6.md`**: General instructions for this capability.
- **`Anthropic/claude-sonnet-4.6.md`**: General instructions for this capability.
- **`Anthropic/Claude Code/bundled-skills/update-config.md`**: General instructions for this capability.
- **`Anthropic/old/claude-4.5-sonnet.md`**: General instructions for this capability.
- **`Anthropic/Claude Code/claude-code-2.1.172-opus-4.6.md`**: Rules for outputting code diffs, utilizing developer tools, and summarizing code changes.
- **`OpenAI/gpt-5.5-thinking.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-sonnet-full-system-message-humanreadable.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-full-system-message-with-all-tools.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-sonnet.md`**: General instructions for this capability.

## Multimodal Perception & Vision (Phase 7, 8, 9)
> **How to use in Thuraya:** Extract instructions on how to ground the LLM in real-world spatial coordinates, interpret voice context, and handle bounding boxes. Crucial for Thuraya's hands-free and camera fusion features.

**Useful Files:**
- **`Anthropic/Claude Code/bundled-skills/claude-api.md`**: General instructions for this capability.
- **`Anthropic/claude-design.md`**: General instructions for this capability.
- **`Anthropic/Official/all.md`**: General instructions for this capability.
- **`OpenAI/Codex/gpt-5.5.md`**: General instructions for this capability.
- **`Anthropic/claude-cowork.md`**: General instructions for this capability.
- **`Anthropic/raw/claude-sonnet-4.6-raw.md`**: General instructions for this capability.
- **`Anthropic/raw/claude-opus-4.6-raw.md`**: General instructions for this capability.
- **`Anthropic/claude-sonnet-5.md`**: General instructions for this capability.
- **`Anthropic/claude-fable-5.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.8.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.7.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.6.md`**: General instructions for this capability.
- **`Anthropic/claude-sonnet-4.6.md`**: General instructions for this capability.
- **`Anthropic/Claude Code/bundled-skills/update-config.md`**: General instructions for this capability.
- **`Anthropic/old/claude-4.5-sonnet.md`**: General instructions for this capability.
- **`Anthropic/Claude Code/claude-code-2.1.172-opus-4.6.md`**: Rules for outputting code diffs, utilizing developer tools, and summarizing code changes.
- **`OpenAI/gpt-5.5-thinking.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-sonnet-full-system-message-humanreadable.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-full-system-message-with-all-tools.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-sonnet.md`**: General instructions for this capability.

## Memory & Personalization (Phase 15)
> **How to use in Thuraya:** Learn how top models manage context windows and long-term memory. Adapt these instructions for Thuraya's local memory engine and auto-capture mechanisms.

**Useful Files:**
- **`Anthropic/Claude Code/bundled-skills/claude-api.md`**: General instructions for this capability.
- **`Anthropic/claude-design.md`**: General instructions for this capability.
- **`Anthropic/Official/all.md`**: General instructions for this capability.
- **`OpenAI/Codex/gpt-5.5.md`**: General instructions for this capability.
- **`Anthropic/claude-cowork.md`**: General instructions for this capability.
- **`Anthropic/raw/claude-sonnet-4.6-raw.md`**: General instructions for this capability.
- **`Anthropic/raw/claude-opus-4.6-raw.md`**: General instructions for this capability.
- **`Anthropic/claude-sonnet-5.md`**: General instructions for this capability.
- **`Anthropic/claude-fable-5.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.8.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.7.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.6.md`**: General instructions for this capability.
- **`Anthropic/claude-sonnet-4.6.md`**: General instructions for this capability.
- **`Anthropic/Claude Code/bundled-skills/update-config.md`**: General instructions for this capability.
- **`Anthropic/old/claude-4.5-sonnet.md`**: General instructions for this capability.
- **`Anthropic/Claude Code/claude-code-2.1.172-opus-4.6.md`**: Rules for outputting code diffs, utilizing developer tools, and summarizing code changes.
- **`OpenAI/gpt-5.5-thinking.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-sonnet-full-system-message-humanreadable.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-full-system-message-with-all-tools.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-sonnet.md`**: General instructions for this capability.

## Tools, MCP, & Orchestration (Phase 1)
> **How to use in Thuraya:** Study how multiple tools are presented to the model and how it is instructed to chain them together. Essential for Thuraya's tool registry and intent fusion.

**Useful Files:**
- **`Anthropic/Claude Code/bundled-skills/claude-api.md`**: General instructions for this capability.
- **`Anthropic/claude-design.md`**: General instructions for this capability.
- **`Anthropic/Official/all.md`**: General instructions for this capability.
- **`OpenAI/Codex/gpt-5.5.md`**: General instructions for this capability.
- **`Anthropic/claude-cowork.md`**: General instructions for this capability.
- **`Anthropic/raw/claude-sonnet-4.6-raw.md`**: General instructions for this capability.
- **`Anthropic/raw/claude-opus-4.6-raw.md`**: General instructions for this capability.
- **`Anthropic/claude-sonnet-5.md`**: General instructions for this capability.
- **`Anthropic/claude-fable-5.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.8.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.7.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.6.md`**: General instructions for this capability.
- **`Anthropic/claude-sonnet-4.6.md`**: General instructions for this capability.
- **`Anthropic/Claude Code/bundled-skills/update-config.md`**: General instructions for this capability.
- **`Anthropic/old/claude-4.5-sonnet.md`**: General instructions for this capability.
- **`Anthropic/Claude Code/claude-code-2.1.172-opus-4.6.md`**: Rules for outputting code diffs, utilizing developer tools, and summarizing code changes.
- **`OpenAI/gpt-5.5-thinking.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-sonnet-full-system-message-humanreadable.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-full-system-message-with-all-tools.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-sonnet.md`**: General instructions for this capability.

## Identity & Persona (Phase 5)
> **How to use in Thuraya:** Examine how personality rules are enforced. Thuraya's 'night sky' and 'constellation' identity can be shaped by adopting the tone constraints found in these prompts.

**Useful Files:**
- **`Anthropic/Claude Code/bundled-skills/claude-api.md`**: General instructions for this capability.
- **`Anthropic/claude-design.md`**: General instructions for this capability.
- **`Anthropic/Official/all.md`**: General instructions for this capability.
- **`OpenAI/Codex/gpt-5.5.md`**: General instructions for this capability.
- **`Anthropic/claude-cowork.md`**: General instructions for this capability.
- **`Anthropic/raw/claude-sonnet-4.6-raw.md`**: General instructions for this capability.
- **`Anthropic/raw/claude-opus-4.6-raw.md`**: General instructions for this capability.
- **`Anthropic/claude-sonnet-5.md`**: General instructions for this capability.
- **`Anthropic/claude-fable-5.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.8.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.7.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.6.md`**: General instructions for this capability.
- **`Anthropic/claude-sonnet-4.6.md`**: General instructions for this capability.
- **`Anthropic/Claude Code/bundled-skills/update-config.md`**: General instructions for this capability.
- **`Anthropic/old/claude-4.5-sonnet.md`**: General instructions for this capability.
- **`Anthropic/Claude Code/claude-code-2.1.172-opus-4.6.md`**: Rules for outputting code diffs, utilizing developer tools, and summarizing code changes.
- **`OpenAI/gpt-5.5-thinking.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-sonnet-full-system-message-humanreadable.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-full-system-message-with-all-tools.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-sonnet.md`**: General instructions for this capability.

## Developer Terminal & Code (Phase 14)
> **How to use in Thuraya:** Extremely useful for the built-in Developer Terminal. Shows how coding agents output diffs, structured mechanical output, and how they interact with PTY sessions.

**Useful Files:**
- **`Anthropic/Claude Code/bundled-skills/claude-api.md`**: General instructions for this capability.
- **`Anthropic/claude-design.md`**: General instructions for this capability.
- **`Anthropic/Official/all.md`**: General instructions for this capability.
- **`OpenAI/Codex/gpt-5.5.md`**: General instructions for this capability.
- **`Anthropic/claude-cowork.md`**: General instructions for this capability.
- **`Anthropic/raw/claude-sonnet-4.6-raw.md`**: General instructions for this capability.
- **`Anthropic/raw/claude-opus-4.6-raw.md`**: General instructions for this capability.
- **`Anthropic/claude-sonnet-5.md`**: General instructions for this capability.
- **`Anthropic/claude-fable-5.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.8.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.7.md`**: General instructions for this capability.
- **`Anthropic/claude-opus-4.6.md`**: General instructions for this capability.
- **`Anthropic/claude-sonnet-4.6.md`**: General instructions for this capability.
- **`Anthropic/Claude Code/bundled-skills/update-config.md`**: General instructions for this capability.
- **`Anthropic/old/claude-4.5-sonnet.md`**: General instructions for this capability.
- **`Anthropic/Claude Code/claude-code-2.1.172-opus-4.6.md`**: Rules for outputting code diffs, utilizing developer tools, and summarizing code changes.
- **`OpenAI/gpt-5.5-thinking.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-sonnet-full-system-message-humanreadable.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-full-system-message-with-all-tools.md`**: General instructions for this capability.
- **`Anthropic/old/claude-3.7-sonnet.md`**: General instructions for this capability.

---
*Analysis generated by analyzing the keyword density and conceptual mapping of every file in the leaks repository against Thuraya's architectural requirements.*
