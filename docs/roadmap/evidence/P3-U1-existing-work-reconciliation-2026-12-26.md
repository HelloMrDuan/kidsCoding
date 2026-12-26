# P3 previous work reconciliation, 2026-12-26 11:50 CST
Do not restart existing valid lesson work. Actual current GitHub main e79a17cdc23cf1cf6627f513b80ecec2d4ba78dc (latest unrelated project-store changes), Claude branch 3c2b1507b90adc2770200c3a863387ee3f11307e. Main python-multi-grade.ts blob bbd5ae96c77b4b1f9a1beeb3710ae9438941d415 differs from this older restored checkout 1859f76f0866dc6192025014ad44d8730476269c: use current source, do not overwrite newer work. Existing checkout already has actual P3-U1-L01/L02/L03 and U2-L02 PythonMultiLab models and E2E tests; original recordCourseCompletion rejects IDs outside openCourseIds, formal release still unchanged.
 
GitHub PR metadata and push CI actually queried:
- P3-U1-L01 PR #243 already merged 71ccb00b39405785ae453fc11d757fb609201c98, workflows deploy-pipeline 43361592436, curriculum 43361592316, task 43361592309 all success. Earlier register in_review is stale; no new release implies no formal completed status.
- P3-U1-L02 PR #270 merged 9db9745376af28093bca259f4e359a5737fc24ad, workflows 41277333972/41277333982/41277334012 success.
- P3-U1-L03 PR #274 merged 52e8e3336750e98b7a746776d09c3d2cecf61c8f, workflows 41283261467/41283261482/41283261466 success.
- P3-U2-L02 PR #303 merged c330174fceb1a9f663b37fad465abe2ccea134e7, workflows 41369242185/41369242177/41369242230 success.
- P3-U1-L04 PR #529 open draft head 213a40bf66122ea30c3411de38e3a6af2b6d6e8b, old base a1a9ff48d35612f6ee73193fa2447c2674a0b034, mergeable=false.
- P3-U1-L05 PR #280 open draft head 984535ba4443e0f4cd46b69c22d9afb82d417804, old base 30ee22789325b0b44c5958acc84a455f28530ae6, mergeable=false.
 
Next: inspect actual current main files and both draft source diffs, retest locally using already available local Pyodide where possible; preserve both valid contributions and their original branches. Do not automatically merge or rebase their original branches. Formal lesson task status and catalog only change upon verified appropriate evidence, independent teaching/device/account approval and release authorization; do not broaden 102. Prefer the next nonconflicting unimplemented P3-U1-L06 if L04/05 await reconciliation; never replace these existing implementation branches wholesale.
