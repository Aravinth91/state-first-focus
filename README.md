# State-First Focus

A calm, local-first Progressive Web App (PWA) that adapts focus sessions to your real-time **mental energy** and **willpower**—instead of forcing a one-size-fits-all Pomodoro timer.

**Live Demo:** https://aravinth91.github.io/state-first-focus/

## Why I Built This
Most productivity tools treat symptoms (blocking apps, rigid timers) rather than the underlying psychological state. **State-First Focus** introduces a lightweight 3-step ritual:
1. **Diagnose:** Log mental energy and willpower resistance (1–5) before starting.
2. **Prescribe:** Automatically select Deep Work (45m), Low-Friction Sprint (15m), or Reset (5m).
3. **Reflect:** Rate focus quality post-session to discover peak hours and distraction patterns.

It also teaches how attention works and trains it:
- **Learn:** 7 short, sourced lessons (mind-wandering, "the rep is the return", attention residue, energy, starting friction, presence with people), each with a "Try it" button.
- **Practice — Daily Anchors:** pick 5 non-negotiable daily activities (talking with your spouse, parent, children; brushing teeth; a meal). While doing each, keep your awareness on that person or activity; when it drifts, gently and lovingly bring it back. Each return is logged as a rep.
- **Drift button in Focus sessions:** tap whenever you notice your mind wandered and return — those reps show up in Insights.

## Key Engineering Decisions
- **Local-First Privacy (`localStorage` + `schemaVersion`):** Zero login wall, zero backend cost, instant load times, and built-in JSON/CSV data export.
- **Drift-Proof Timer:** Computes remaining time against `Date.now()` timestamps rather than counting `setInterval` ticks, preventing drift when browser tabs are backgrounded.
- **Survives reloads:** The running session / anchor practice is persisted, so a refresh or closed tab resumes it (or goes straight to the post-check if the timer ended meanwhile).
- **Defensive storage:** Data is validated on load; unreadable data is backed up (`..._corrupt_backup`) instead of crashing the app.
- **Offline-Ready PWA, never stale:** The Service Worker is network-first (revalidating with the server), falling back to the cache only when offline — so edits show up on the next load.

## Run locally
Service workers need http(s), so serve the folder rather than opening the file:
```
python3 -m http.server 8000   # then open http://localhost:8000
```

## Intention & Credits
I built this app to share something that genuinely helped me: an understanding of how focus works and a simple way to practise it. It is offered **freely, for the public benefit**:
- Free to use, with no ads, no sign-up and nothing for sale.
- All data stays on your device. Nothing is tracked or collected.
- Ideas from others are credited with respect.

The "Start Here" teachings in the Learn tab (the mind as a vast space, awareness as a moving ball of light, focus as holding awareness on one thing, and the separation of mind and awareness) and the Daily Anchors practice are paraphrased from and inspired by **_The Power of Unwavering Focus_ by Dandapani**. If these ideas help you, please read the book and support the author directly.

This is an independent, non-commercial project and is not affiliated with, sponsored by, or endorsed by Dandapani or his publisher. All rights to the book and its content belong to their respective owners. If you are a rights holder and would like anything changed or removed, please [open an issue](https://github.com/aravinth91/state-first-focus/issues) and it will be addressed promptly.

Research lessons cite their sources individually; they summarize published studies and are not medical or psychological advice.

## License
The app's code is open source under the [MIT License](LICENSE).

The MIT License covers this app's code only. It does not grant any rights to _The Power of Unwavering Focus_ or to any other third-party work referenced here; those remain with their respective owners.
