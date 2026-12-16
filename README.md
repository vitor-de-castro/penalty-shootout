# Penalty Shootout

A football penalty shootout game for the browser and phone. Pick one of 16 national teams, time your shot with a power meter, and beat the keeper, a friend, or the whole World Cup bracket.

**[Play it here](https://penaltyshootout-game.vercel.app)** (installable as an app, works offline)

![Penalty Shootout screenshot](docs/screenshot.webp)

## Ways to play

- **vs Computer**: a classic shootout against the AI keeper.
- **Survival**: keep scoring until you miss.
- **World Cup**: a knockout tournament, round by round, to lift the trophy.
- **Play a Friend (online)**: share a 5-letter room code or link and play over a direct peer-to-peer connection. No account and no game server of my own. Includes rematch and team change.
- **Pass the Phone**: two players, one device, with a hand-off screen between kicks. Works offline.
- **Practice**: five penalties with no pressure.

## Features

- Three difficulty levels and keeper personalities (Gambler, Reader, Wall) that behave differently.
- Aim, then time a power meter. Too much power sends the ball over the bar.
- Shootout rules: five kicks each, finishing early once a side can no longer be caught, then sudden death if level.
- Goalkeeper dive animations, net ripples, kits that never clash, and a cartoon World Cup trophy.
- Sound effects, menu music and a losing "wah wah" tune, all synthesised in code with the Web Audio API. No audio files.
- Available in **English, French and Portuguese**: picked from the phone's language on the first visit, switchable on the home screen.
- A full-screen result at the end of each match (score with flags, kick-by-kick recap, a few stats) and a **Share result** button that builds a picture of the result and opens the phone's share sheet.
- Installable PWA with offline support, built for mobile touch.
- Optional anonymous visit counts (GoatCounter, no cookies). Off unless configured.

## Built with

- **React 19** and **TypeScript**
- **Vite** for development and builds, **Vitest** for tests
- **HTML Canvas 2D** for the pitch, ball, keeper and net, drawn in code with a `requestAnimationFrame` loop
- **PeerJS** (WebRTC) for online play
- **Web Audio API** for sound
- **Service worker + web manifest** for the PWA
- Deployed on **Vercel**

## Run it locally

You need Node.js 20.19+ or 22.12+.

```bash
git clone https://github.com/vitor-de-castro/penalty-shootout.git
cd penalty-shootout
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build for production into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the automated tests |
| `npm run lint` | Run Oxlint |

## Project layout

```
public/            Icons, flags, web manifest, service worker, link-preview image
src/
  App.tsx          The game controller: state, input, turn flow, online and local play
  online.ts        Peer-to-peer connection (PeerJS)
  share.ts         Draws the shareable result picture and opens the share sheet
  i18n/            Translations (en, fr, pt) and the t() helper; a test checks every key exists in every language
  analytics.ts     Optional anonymous counts (GoatCounter)
  game/            Rules and data, no drawing
    rules.ts         Is the shootout over? Who kicks next?
    engine.ts        Keeper dive maths, power meter, new game state
    config.ts        Difficulty, keeper styles, dive positions, modes
    teams.ts         16 teams, squads, kits that never clash
    storage.ts       Saved scores and settings
    live.ts          Settings that change while playing
  canvas/          Everything drawn on the canvas: pitch, crowd, net, players, ball, HUD
  audio/           Synthesised sound effects and menu music
  components/      React pieces: menu, end-of-match screen, lobby, team picker, carousel, trophy, icons
```

The pure game rules live in `src/game` and have unit tests next to them (`*.test.ts`), so they can be checked without a browser.

## Optional analytics

Visit and event counts use [GoatCounter](https://www.goatcounter.com): no cookies, no personal data, and nothing is sent unless you set it up. To switch it on, create a GoatCounter site and set the environment variable `VITE_GOATCOUNTER` to your site code (the part before `.goatcounter.com`), then rebuild. See `.env.example`.

## How it was built

I designed and directed this project and tested it on real devices. The code was written with AI assistance, and I iterated on it through feedback on gameplay, design and bugs.

## Author

Vitor de Castro, full-stack developer based in France.
[Portfolio](https://vitor-de-castro.github.io/)

## Sound credits

Sound effects are synthesised in the browser. The background crowd loop is a trimmed excerpt of "football crowd" by freesound_community, from Pixabay (Pixabay Content License). The goal cheer is a trimmed excerpt of "19 football crowd reaction to goal" by djones, and the miss groan a trimmed excerpt of "Crowd reaction at ice hockey match" by icmusic, both from Freesound (CC0, public domain).
