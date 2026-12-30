# First-person golf instructor

Learn the swing from inside your own body: a 3D golfer seen through its own eyes, physical feels for each of eleven stages, a coach that remembers what works for you, and swing-video analysis that says what it can't see.

    npm install
    npm run dev      # develop
    npm test         # swing model, coach and video-analysis tests
    npm run build    # static site in dist/

The video tracker needs three files in `public/pose/`. Google's MediaPipe `pose_landmarker_full` model (saved as `.bin`) is committed. The two `vision_wasm_internal` files are copied from the installed package by `scripts/pose.mjs` before `dev` and `build`.

The golfer is sculpted in code (`src/scene/body.ts`) and packed into `public/golfer.bin` by `scripts/golfer.mjs`, which runs before `dev` and `build` whenever the sculpting code has changed.

## Architecture

| Folder | Job |
|---|---|
| `src/biomech` | Reference swing. `keys.ts` holds 13 authored key poses, `solver.ts` turns any instant into a full pose (monotone splines, two-bone IK, clubhead fitted to the ball). No rendering. |
| `src/scene` | Sculpted golfer, materials, skeleton, muscles, club, course and sky lighting, cameras, inset view. |
| `src/content` | `mine.ts` defines a personal swing profile: one golfer's measured offsets from the reference, removed fix by fix in "My swing". The data goes in `mine.local.ts`, which git ignores; without it the section is hidden. `posture.ts` holds each stage standing tall, bowed over and with the club. `bucket.ts` holds the master picture and how it answers each mistake. `faults.ts` holds the 22 mistakes the golfer can perform (offsets from the reference swing). `practice.ts` holds the no-club routine, range drills and half-to-full ladder. Stages, feels, body parts and misses as typed data. Edit the teaching here. `{L}`/`{R}` mean lead/trail side. |
| `src/coach` | `memory.ts` (golfer memory), `engine.ts` (built-in coach, Claude prompt, reply validation), `host.ts` (the only file that knows where the app runs). |
| `src/video` | `pose.ts` (MediaPipe tracking), `analyze.ts` (key frames, measurements, single priority). |
| `src/ui` | Panels and playback controls. |

## Rules the code enforces
- One swing thought at a time. The coach proposes; the golfer accepts.
- A feel marked "not for me" is never offered again.
- A new miss that matches the current feel's "overdone" list is treated as a trade-off, not a new fault.
- Every video measurement is `observed`, `estimated` or `unknown`. Hidden landmarks give `unknown`, never a number.

## Limits
- The reference swing is authored from commonly reported ranges, not motion capture. 7-iron only, one body size.
- Mistakes are exaggerated teaching versions, not recordings. Their ball flights are typical, not simulated.
- Shorter swings are cut from the full one; no-club swings keep the same body motion and replace the hands. The practice ladder shows one stance width at every level.
- Muscle effort and foot pressure are typical teaching values.
- Measurement ranges are deliberately wide starting points and need checking against real footage.
- The video tracker follows bodies, not clubs. Turn angles from one camera can be 20° out.
- Claude answers only when published on claude.ai. Elsewhere, add your own backend behind `getSample()` in `src/coach/host.ts`.
