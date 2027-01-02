# Gym

Gym is a workout log at `harsh.bet/gym/`. It opens on the day's session, keeps everything in the browser, and ships with a five-day plan you can edit.

## Product model

- A bridge session on December 18, 2026, then distinct Monday to Friday CBAT/LBSA sessions from December 21. Saturday and Sunday are rest, walk, or badminton days; earlier dates retain their original schedule.
- Reusable session templates built from exercises, sets, reps, and supersets
- Fast per-set logging with weight, reps, and a rest timer with chime and mute control during a live session
- In-sheet exercise history, estimated 1RM (1–12 reps), live **New best** badges, and a barbell plate calculator (45, 35, and 25 lb bars)
- One-day extra exercises that leave your weekly plan untouched
- Daily guided mobility and stretch player with week dots and streak tracking
- Calendar of past sessions with weekly volume, **Sets by muscle** breakdown (this week / 28 days), and progress trends
- Personal records and milestone tracking per exercise
- Light and dark themes with a responsive, phone-first layout

## Sync and privacy

Data lives in the browser first for instant startup and offline use. Optional Google sign-in resolves provisioned identities through the shared private owner vault, so either approved account reaches the same sessions while unprovisioned accounts fail closed; the local copy stays the primary read and write path. No analytics.

## Development

```sh
npm ci
npm run typecheck
npm run build
```

Vite's public base is `/gym/`. Navigation is hash-based so every view stays safe on GitHub Pages without a server rewrite. The Pages workflow builds and deploys from `main`.
