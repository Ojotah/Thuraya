# THURAYA Architecture Lock v1.0

> **Project Constitution**
>
> Status: LOCKED
>
> Version: 1.0
>
> This document defines the permanent architectural direction of Thuraya.
> Unless explicitly revised, all implementation decisions must conform to this document.

---

# 1. Mission

Thuraya is an AI-first desktop operating environment.

It is not a chatbot.

It is not a browser.

It is not a productivity application.

It is not an operating system.

It is a unified intelligent environment where users perform nearly every everyday computing task through one consistent experience.

The operating system remains the foundation.

Thuraya becomes the user's primary workspace.

---

# 2. Vision

Users should be able to:

* browse the web
* research
* write documents
* read PDFs
* manage files
* work with AI
* use a terminal
* organize notes
* automate workflows
* communicate
* manage projects

without constantly switching between unrelated applications.

Every capability exists inside Thuraya.

---

# 3. Core Identity

The following concepts define Thuraya's identity.

These are considered permanent unless formally revised.

## Sky

The infinite spatial workspace.

Sky owns navigation.

Sky owns positioning.

Sky owns zoom.

Sky owns spatial organization.

No Star manages workspace layout.

---

## Stars

Every capability inside Thuraya is a Star.

Examples:

* Browser Star
* Terminal Star
* Notes Star
* Calendar Star
* Mail Star
* Files Star
* AI Star

Stars are applications.

Stars never become the operating environment.

Sky is always the operating environment.

---

## Model Lights the Stars

The AI does not replace applications.

The AI orchestrates them.

The model decides:

* which Star should open
* what context it receives
* how Stars cooperate

Stars remain independent.

The AI coordinates them.

---

# 4. Architectural Principles

The following principles are mandatory.

## Principle 1

Preserve user experience.

Replace technical limitations.

Never redesign simply because technology changes.

---

## Principle 2

Business logic must never depend on UI.

---

## Principle 3

Rendering must never contain orchestration logic.

---

## Principle 4

The daemon owns intelligence.

The renderer owns presentation.

---

## Principle 5

Every subsystem has one owner.

No shared ownership.

---

## Principle 6

Subsystem communication occurs only through defined interfaces.

---

## Principle 7

Optimize only after measurement.

Avoid speculative rewrites.

---

# 5. Approved Technology Stack

## Runtime

Electron

---

## Frontend

React

TypeScript

---

## Desktop

Electron Main Process

Electron Renderer Process

Electron IPC

---

## Browser

Chromium

Electron WebContents/WebContentsView (or modern supported equivalent)

No iframe architecture.

No proxy-based browser.

---

## Database

SQLite

---

## Backend

Node.js

TypeScript

Existing daemon architecture.

---

## AI

Model Context Protocol

Node orchestration.

Python permitted where it provides clear AI value.

---

## Localization

Current localization framework remains.

---

## Styling

Current design system remains.

---

# 6. Core Subsystems

## Sky

Responsibilities:

* Camera
* Navigation
* Spatial positioning
* Rendering orchestration
* Window placement
* Workspace persistence

Sky never owns business logic.

---

## Window Manager

Responsibilities:

* Opening Stars
* Focus
* Dragging
* Z-order
* Docking
* Minimize
* Restore

---

## Browser Manager

Responsibilities:

* Browser sessions
* Profiles
* Cookies
* Downloads
* History
* Permissions
* Extensions
* Browser lifecycle

Browser Stars are views managed by Browser Manager.

---

## Browser Star

Responsibilities:

* Display browser content
* Browser UI
* Navigation controls
* User interaction

Browser Star does not own browser infrastructure.

---

## Daemon

Responsibilities:

* Orchestration
* Context
* Tool execution
* Scheduling
* Automation
* AI routing

---

## Security Engine

Responsibilities:

* Permission evaluation
* Audit logging
* Tool authorization
* Risk evaluation

No subsystem bypasses Security Engine.

---

## Memory

Responsibilities:

* Persistent context
* User memory
* Workspace memory
* Conversation memory

Memory never owns rendering.

---

## Tool Registry

Responsibilities:

* Tool discovery
* Tool metadata
* Tool execution

---

# 7. Communication

Approved communication:

Electron IPC

Internal APIs

Defined interfaces

Avoid hidden dependencies.

Avoid global mutable state.

---

# 8. Browser Rules

Browser Star is intended to become a genuine daily-use browser.

Requirements:

* Multiple profiles
* Multiple sessions
* Downloads
* Authentication
* Cookies
* DevTools support where appropriate
* Service Workers
* WebRTC
* Modern web compatibility

Iframe-based browsing is permanently prohibited.

---

# 9. AI Rules

AI orchestrates.

AI does not replace subsystem ownership.

AI never bypasses Security Engine.

AI communicates through defined services.

---

# 10. Performance Principles

Target:

Smooth operation with hundreds of open Stars.

Dormant Stars should suspend unnecessary work.

Heavy computation must execute outside the renderer whenever practical.

Performance decisions should be guided by profiling and measurable evidence.

---

# 11. Security Principles

Every privileged action is audited.

Every tool execution is authorized.

Every permission is explicit.

Browser isolation must be preserved.

Secrets are never exposed to renderers unnecessarily.

---

# 12. Migration Principles

Migration must preserve a working application.

Avoid "big bang" rewrites.

Replace infrastructure incrementally.

User experience should remain recognizable throughout the migration.

---

# 13. Things We Will Never Do

Never return to iframe-based Browser Star.

Never tightly couple business logic to React components.

Never bypass Security Engine.

Never place orchestration logic inside UI components.

Never duplicate browser session management.

Never rewrite subsystems without measurable justification.

Never redesign the user experience solely because the implementation changed.

---

# 14. Success Criteria

The architecture is considered successful when:

* Thuraya serves as the user's primary daily workspace.
* Browser Star is capable of replacing a traditional browser for typical workflows.
* Stars cooperate seamlessly through AI orchestration.
* Users can leave Thuraya running for extended periods without instability.
* New Stars can be added without modifying the core architecture.
* The platform remains maintainable over the next decade.

---

# 15. Architecture Governance

Changes to this document require explicit architectural review.

Implementation must conform to the Architecture Lock.

Architectural convenience is never sufficient reason to violate these principles.

The architecture exists to protect the product vision, not to constrain innovation.

Innovation should occur within these boundaries unless there is compelling evidence that the boundaries themselves must evolve.

---

# Architecture Lock Status

**Status:** APPROVED

**Effective Version:** 1.0

This document serves as the authoritative architectural reference for Thuraya until a future version is formally adopted.
