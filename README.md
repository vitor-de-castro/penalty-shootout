# Penalty Shootout

A football penalty shootout game for the browser and phone. Pick one of 16 national teams, time your shot with a power meter, and beat the keeper, a friend, or the whole World Cup bracket.

**[Play it here](https://penaltyshootout-game.vercel.app)** (installable as an app, works offline)

![Penalty Shootout screenshot](docs/screenshot.webp)

## Ways to play

- **vs Computer** – a classic shootout against the AI keeper.
- **Survival** – keep scoring until you miss.
- **World Cup** – a knockout tournament, round by round, to lift the trophy.
- **Play a Friend (online)** – share a 5-letter room code or link and play over a direct peer-to-peer connection. No account, no server of my own. Includes rematch and team change.
- **Pass the Phone** – two players, one device, with a hand-off screen between kicks.
- **Practice** – five penalties with no pressure.

## Features

- Three difficulty levels and keeper personalities (Gambler, Reader, Wall) that behave differently.
- Aim, then time a power meter. Too much power sends the ball over the bar.
- Early finish when a team can no longer be caught, then sudden death if still level.
- Goalkeeper dive animations, net ripples, kits that never clash, and a cartoon World Cup trophy.
- Sound effects synthesised in code with the Web Audio API. No audio files.
- Installable PWA with offline support, optimised for mobile touch.
- Anonymous, cookie-free visit counts (GoatCounter). No personal data is collected.

## Built with

- **React 19** and **TypeScript**
- **Vite** for development and builds
- **HTML Canvas 2D** for the pitch, ball, keeper and net, drawn in code with a `requestAnimationFrame` loop
- **PeerJS** (WebRTC) for online play
- **Web Audio API** for sound
- **Service worker + web manifest** for the PWA
- Deployed on **Vercel**

## Run it locally

You need a recent Node.js (20.19+ or 22.12+).

```bash
git clone <this repository's URL>
cd <project folder>
npm install
npm run dev
```

Other commands:

| Command | What it does |
| --- | --- |
| `npm run build` | Type-check and build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run Oxlint |

## Project layout

```
public/      Icons, flags, manifest and service worker
src/App.tsx  Game logic, drawing and UI
src/online.ts  Peer-to-peer connection (PeerJS)
src/App.css  Styles
```

## How it was built

I designed and directed this project and tested it on real devices. The code was written with AI assistance (Claude), and I iterated on it through feedback on gameplay, design and bugs.

## Author

Vitor de Castro, full-stack developer based in Bordeaux, France.
[Portfolio](https://vitor-de-castro.github.io/)
