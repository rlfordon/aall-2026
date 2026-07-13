# AALL 2026 Planner — Enhancements & Deployment

**Date:** 2026-07-13
**Artifact:** `aall-2026-schedule.html` (self-contained single file; `events.json` is baked in as `const EVENTS = [...]`)

## Goal

Extend the existing day-by-day AALL 2026 planner with the ability to promote grayed-out
events, persist all edits to `localStorage`, and reset — then deploy it as a password-protected
static site on GitHub Pages. Keep the existing visual design; only extend existing logic.

## Current state (as-is)

- Tiers: `locked`, `registered`, `task`, `pick`, `browse` (rendered as cards); `choice`
  (rendered as "Your call" groups); `gap` (live-computed); `skip` / `logistics` (rendered as
  grayed-out `.ghost` rows).
- In-memory state: `dropped` (Set of `day|start|title` ids, or `grp:<group>`) and
  `choices` (group → chosen title). Rebuilt by `render()`. **Not persisted.**
- `computeBusy()` treats CARD tiers, non-dropped choice groups, and synthetic logistics as
  busy; `computeGaps()` derives live gaps from the busy intervals.
- Dropping a card/group adds its id to `dropped` (shows a "Restore" stub, reopens a gap);
  restore removes it. Picking an option sets `choices[group]`.

## Features

### 1. Promote grayed-out events (`+`)
- Add a `+` button to every `.ghost` row (tiers `skip` and `logistics`).
- New in-memory `promoted` Set of event ids (`day|start|title`).
- Clicking `+` adds the id to `promoted`; the event then renders as a card using the existing
  **green `pick` style**, with an **"Added"** badge (green vocabulary, truthful label).
- A promoted card shows an **✕** that *demotes* it (removes from `promoted`, back to ghost) —
  distinct from `dropped`. The click handler checks membership in `promoted` first.
- Promoted events count as **busy**: extend `computeBusy()` to include ids in `promoted`
  (using their `start`/`end`), so promoting closes the corresponding live gap.
- Ghosts remain visible (with `+`) in normal view; hidden under Focus mode as today.

### 2. Persistence (localStorage)
- Single versioned key: `aall2026-plan`, value `{ v: 1, dropped: [...], choices: {...}, promoted: [...] }`.
- Load once on startup into the existing `dropped`/`choices` and new `promoted` before first render.
- `persist()` writes the key on every mutation (drop, restore, choose/unchoose, promote, demote).
- Content-based ids mean stale entries (if the schedule changes) are ignored harmlessly.

### 3. Reset
- A small **Reset** control in the header controls row (matching existing button styling).
- On click: native `confirm("Reset all your changes?")`; if confirmed, remove the localStorage
  key, clear `dropped`/`choices`/`promoted`, re-render to defaults.

### 4. Deployment — GitHub Pages + real password (client-side encryption)
- **Build script** (`build-encrypted.mjs`, Node, no deps): reads the finished plaintext HTML +
  a passphrase (from env/stdin, never through chat), encrypts the HTML bytes with
  **AES-GCM-256** using a key derived via **PBKDF2-SHA256** (random salt + iv, high iteration
  count), and emits `index.html` = a styled password screen + base64 ciphertext + a
  self-contained Web Crypto decryptor. Encryptor and in-page decryptor share identical params.
- **Unlock flow:** passphrase → derive key → AES-GCM decrypt → `document.write` the plaintext
  HTML (scripts re-run; localStorage works, same origin). Wrong passphrase → GCM auth fails →
  error shown. **"Remember me"** stores the derived key (base64), not the password, so the
  phone auto-unlocks next visit.
- **Repo:** `rlfordon/aall-2026` (public). `.gitignore` excludes the plaintext source; the repo
  commits only `index.html` (ciphertext), the build script, and docs. Pages served at
  `https://rlfordon.github.io/aall-2026/`.

## Out of scope / won't touch
- The visual design, `events.json`, and existing drop/restore/choice behavior (extended, not changed).
- No server, no external JS/CSS libraries beyond the fonts already loaded.

## Decisions (confirmed)
- Promoted events reuse the green `pick` style with an "Added" badge.
- Reset uses a native confirm prompt.
- Real (encrypted) password on GitHub Pages; public repo holding only ciphertext.
