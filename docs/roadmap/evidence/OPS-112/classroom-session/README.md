# OPS-112 classroom batch / React lifecycle evidence

Source branch: `dot/ops-112-pygame-protocol`, commit `953331847f4a1c256eed112db6388ee192a2a1fa` (tree `8d534c6643911c3eb7ab9f4cb1aa7598094b181a`), parent `3eaf45e1`. No new routes, official enrollment or works writes, voice publication, runtime binaries or production deployment.

Actual implementation: `pygame-classroom-session.ts` processes at most twelve trusted fixtures in sequence, with a newly isolated runtime for each; no audio unlock for checks, one synchronous gesture for interactive Run. Retains ordered stdout and a bounded copy of each admitted last frame. Does not pass expected answers or owner identity into the runtime. Runtime startup/infrastructure failures and Stop are not educational failures. React `use-pygame-classroom.ts` binds actual canvas drawing and listeners; layout-effect teardown clears the old scope before a new one can accept messages. A null trusted manifest closes the adapter. No actual user identity is used in this test.

Local Vitest: 3 files / 22 passed (session, hook, controller), strict independent TypeScript passed. Real Chrome 145 batch harness: actual student-source 64/64 reference, 28/28 educational negative groups, each result ends with zero iframes; no expected answer is sent in INIT. Changes only inside the original source produced [16,32,64,255] → [98,76,54,255] in actual rendered pixels. The separate real bundled React harness verified the same edits, scope retirement while an actual noncooperative Python run was running, canvas clearing and fresh recovery at 1440×900, 768×1024 and 375×812. These measurements validate runtime adapter, **not** the frozen full V2 classroom, real login or portfolio round-trip.

Reproduce on the local-only candidate (see earlier learner-inputs and asset-loader-stage build receipts). Set `CODE_REPO` to the clean checkout, `RUNTIME_OUT` to the local learner-inputs candidate directory, `PYTHON_STDLIB_ZIP`, `SFX_DIR`, `CASES_JSON` to original 64 trusted fixtures, `CHROME_EXECUTABLE` to actual Chrome. Copy this directory into a writable scratch directory; set `EVIDENCE_DIR` to it. Copy the locally built frame.html from RUNTIME_OUT there. Compile the exact source branch TS into EVIDENCE_DIR and append .js extensions to relative ESM imports:
```sh
cd "$CODE_REPO/apps/web"
node_modules/.bin/tsc --target ES2022 --module ES2022 --moduleResolution bundler --lib ES2022,DOM --strict --skipLibCheck --outDir "$EVIDENCE_DIR" src/features/python-lab/pygame-classroom-session.ts src/features/python-lab/pygame-runtime-assets.ts
sed -i -E "s#from '(\./[^']+)'#from '\1.js'#g" "$EVIDENCE_DIR"/pygame-*.js
cp "$EVIDENCE_DIR/react-hook-entry.tsx" .kc-hook-local-entry.tsx
node_modules/.bin/rolldown ./.kc-hook-local-entry.tsx --platform browser --format iife --file "$EVIDENCE_DIR/react-hook.js"
rm .kc-hook-local-entry.tsx
node "$EVIDENCE_DIR/run-session.mjs"
node "$EVIDENCE_DIR/run-react-hook.mjs"
```

Gate remains closed: still need the original Claude classroom layout, real lesson-specific input/assessment rules, owner-scoped works/portfolio reopening and actual completion-ID set comparisons, independent resource/license and code review, QA of the real V2 classroom; 12 courses remain blocked. No claim of formal course completion.
