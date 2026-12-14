# KidsCoding

[简体中文](README.md) · [Try the preview](https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech/) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

[![Curriculum and browser checks](https://github.com/HelloMrDuan/kidsCoding/actions/workflows/curriculum-content.yml/badge.svg?branch=main)](https://github.com/HelloMrDuan/kidsCoding/actions/workflows/curriculum-content.yml)
[![Task accountability](https://github.com/HelloMrDuan/kidsCoding/actions/workflows/task-tracking.yml/badge.svg?branch=main)](https://github.com/HelloMrDuan/kidsCoding/actions/workflows/task-tracking.yml)

KidsCoding is a project-based programming platform for children, with a Chinese-language learning interface. Children predict what a program will do, build it with blocks or code, run it, and use the result to debug and create a project of their own. They might guide a fox across a grid or direct a story with dialogue and scene changes. Families can follow learning progress and see what children have made.

## Try a lesson

- [Blockly foundations · G0-U1-L01](https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech/learn/grid-lab/G0-U1-L01)
- [Story animation · G1-U1-L01](https://3000-agqv2gsjiybrpuen46a2rpxohe.instabox.tech/learn/story-lab/G1-U1-L01)

These links open the prerelease site. Availability depends on the current preview build.

![Product screenshot of the Blockly editor and stage after running a bridge-crossing program](docs/product/g0-u4-blockly/evidence/G0-U4-L01-desktop.png)

The screenshot comes from [G0 condition lessons tested in Chrome](docs/product/g0-u4-blockly/README.md). See also the [G1 story classroom screenshot](docs/product/g1-u1-story/evidence/L03-desktop.png) and [verification record](docs/product/g1-u1-story/README.md). Each capture documents the build tested at that milestone.

## Curriculum and features

| Area | Example activity |
| --- | --- |
| Visual programming and storytelling | Use Blockly to learn sequencing, conditions, and events by moving characters, scripting dialogue, and changing scenes. |
| Scratch projects | Edit scripts, run the stage, and save a project in supported classrooms. |
| Python | Run code in the browser, inspect output and feedback, and revise the program. |
| Planned extensions | Explore syllabus outlines for Web development, AI, C++, robotics, cybersecurity, math, and STEAM. |

Classrooms offer hints, runtime feedback, and local draft recovery. The app also includes a learning map, practice activities, projects, and a parent area. Available features and runtimes vary by lesson.

## Project evidence

| Metric | Verified snapshot |
| --- | --- |
| Curriculum design | 18 tracks, 72 units, and 432 syllabus entries |
| Unit and component tests | 4,186 cases on `main` CI: 4,184 passed and 2 expected failures |
| Chrome end-to-end tests | 83 passed and 7 skipped across the desktop and mobile Blockly gate in the same run |
| Pull requests | 635 total, 436 merged, queried on 2026-12-14 |

[Metric definitions, source revision, and CI logs](docs/repository-metrics.md) distinguish syllabus entries from engineering validation and public release. Follow individual lessons in the [lesson register](docs/roadmap/lesson-task-register.json).

## Run locally and contribute

Use Node.js 20 to match CI. The web application lives in [`apps/web`](apps/web).

```sh
cd apps/web
npm ci
npm run dev
```

Open the [local development site](http://localhost:3000). Use the [sample environment configuration](apps/web/.env.example) with development services if you need sign-in or cloud features.

The project uses Vitest, Playwright, and GitHub Actions. Each PR has one Task-ID, test evidence, and an independent review. Read the [contributing guide](CONTRIBUTING.md), [CI standard](docs/engineering/CI-EXECUTION-STANDARD.md), [product plan](docs/roadmap/README.md), and [delivery log](docs/roadmap/TASK-CHANGELOG.md).

The repository is licensed under [Apache-2.0](LICENSE).
