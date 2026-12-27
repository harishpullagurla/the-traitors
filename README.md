# The Traitors

Real-time multiplayer social deduction game built with **Next.js (React + TypeScript + Tailwind CSS + Framer Motion)** and **Node.js + Socket.IO** on a single HTTP server.

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` (phones on the same Wi-Fi can join via the Network URL printed in the terminal).

## Production Build

```bash
npm run build
NODE_ENV=production npm start
```

## Deploy

Because real-time room state uses persistent Socket.IO WebSockets, deploy to a Node.js host rather than static/serverless hosting:

- **Render:** Push to GitHub and deploy using the included `render.yaml` blueprint (`New + → Blueprint`).
- **Railway:** Connect the GitHub repo — Railway auto-detects the `Dockerfile` and binds `PORT` automatically.
- **Docker:**
  ```bash
  docker build -t the-traitors .
  docker run -p 3000:3000 the-traitors
  ```

## Scripts

- `npm run dev` — Start custom Next.js + Socket.IO dev server
- `npm run build` — Build Next.js frontend and compile server TypeScript (`dist-server/`)
- `npm start` — Run compiled production server
- `npm run typecheck` — Typecheck frontend and server
- `npm run test:engine` — Run game-engine unit tests
