# LearnMate AI frontend

The frontend is a Next.js App Router application. The stable commands are:

```powershell
npm ci
npm run dev
npm run build
npm start
npm test
npm run lint
```

The development and production servers bind to `127.0.0.1:3000`. Development uses
Next.js's default Turbopack compiler and disables its development status indicator.
The first visit to a route can still trigger a one-time development compile;
subsequent visits use the compiled route. `npm run preview` starts the production
build, so run `npm run build` first.

The browser-facing API base URL can be set with `NEXT_PUBLIC_API_URL`. It defaults
to `http://localhost:8000`, where the FastAPI backend runs. This variable is public
configuration; do not put credentials or secrets in it.

The original Vite source and dependencies are retained for rollback. To use them,
run `npm run legacy:vite:dev`, `npm run legacy:vite:build`, or
`npm run legacy:vite:preview`. The legacy Vite app uses `VITE_API_URL`.
