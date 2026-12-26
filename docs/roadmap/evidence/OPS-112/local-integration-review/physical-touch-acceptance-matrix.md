# P1 physical touch acceptance matrix (2026-12-26 10:29 CST)
Scope: test-only handoff for the pending mobile input decision; no new controls, product/source changes, course opening, or deployment. The 07:28 375x812 simulated touch check identified stage tap only focusing with no motion/fire. The 10:17 integrated private Pygame + recorded audio technical tests passed all 14 route voice lifecycles and two actual runtime demonstrations; that does not show physical touch parity or independent classroom acceptance.

Verified the exact reconstructed original lesson source at restored 42b1749de12312f857029f6640e18727ca65acef and clean 120cc750287af5ce81e29aa4e49ee517bb76ac0d controller. Original lesson content and desktop keyboard behavior must remain unchanged.

| Original lesson/activity | Required stage key/activity from source | Important coverage |
|---|---|---|
| P1-U3-L03 | Left/Right press AND release; Space in learner-added firing exercise | Hold right, add left (cancel), release right while left still held, release left; right/still/left/still. A tap-only or single-primary control fails the actual gate. |
| P1-U3-L04/L05 | Left/Right and Space for paddle/serve; after a miss wait to serve | Prevent movement/serve from an unintentional duplicate input; validate score/life behavior in actual exercise. |
| P1-U3-L06 and project | Left/Right, Space serve, R retry, existing on-stage Retry control | Keep original canvas Retry click/tap path distinct from keyboard R. Verify initial ready, win/lose, and clean reset. |
| P1-U4-L01 | Enter to start; Space/E while playing, R reset | Menu Space must not fire; Enter then existing game behavior. |
| P1-U4-L02 | Left/Right; learner adds Space to switch thruster shape | Independent practice must use the added key if claiming full touch parity. |
| P1-U4-L03 | 1/3/5 level controls, learner-added 2 | Compare difficulty and active enemy limit. |
| P1-U4-L04 | S save, N new, L load, B invalid JSON, learner-added D delete | Bad data cannot replace current values; deletion then load shows no saved data and retains current values. |
| P1-U4-L05 | 1–4 event actions and C clear | Anonymous-only event counts; clear all, no personal data. |
| P1-U4-L06 and project | Enter, Left/Right dodge; P pause, R retry, S save, L load, C clear, Esc end or outer Stop | Actual pinned capstone dodges, not Space firing. Project expressly requires peer S/L/P/R/C checks and before/after boundary evidence; narrow movement buttons are not full P1 parity. |

The exact clean scancode allowlist includes ArrowLeft, ArrowRight, Enter, Escape, Space, Digit0–5, KeyB/C/D/E/L/N/P/R/S; KeyD is present already. Do not send arbitrary keys or alter examples to fit devices. If narrowly scoped touch play is approved, explicitly label remaining activities as keyboard-required instead of claiming all activities touch-complete. If full touch parity is approved later, verify held independent pointers, per-pointer release/cancellation/lost capture and clear held input on focus/visibility/run retirement; preserve original keyboard and stage Retry, no universal keyboard redesign. These are acceptance requirements, not changes implemented.

Representative physical phone scripts (after decision, on private candidate only):
1. P1-U3-L03: start original demo; hold Right, add Left, release Right while Left still held, release Left; observe movement exactly as authored and verify one interrupted hold does not stick. Use the actual learner Space extension separately after implementing its original lesson task.
2. P1-U4-L04: original Save/New/Load round trip; invalid JSON leaves level/score/life unchanged; repair learner D deletion and Load reports no save. P1-U4 project peer additionally start, dodge, P/R/S/L/C and record one anonymous expected-vs-actual boundary case.

Record device/browser and actual outcome; do not collect names, student credentials or real scores. Physical account/device/peer/teacher/audio rights review remains pending. Frozen original V2 desktop, existing 102 official scope, and OPS-112 in_progress unchanged.
