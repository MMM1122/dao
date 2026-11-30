# Deployment

The app is fully static and client-side. It needs no environment variables, no database and no API keys.

## Vercel (recommended)

1. Push the repository to GitHub.
2. In Vercel, choose **Add New → Project** and import the repo. The framework preset (Next.js) is detected automatically.
3. Build command `npm run build`, output `.next` (defaults). Node ≥ 20.9.
4. Deploy.

CLI alternative:

```bash
npm i -g vercel
vercel          # preview
vercel --prod   # production
```

To keep personal data private, do **not** add analytics integrations: the app is designed to send nothing off-device.

## Self-hosting

```bash
npm ci
npm run build
npm run start -- -p 3000      # Node server
```

Any Node host or container works. A minimal Dockerfile:

```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "run", "start", "--", "-p", "3000"]
```

## Pre-deploy checklist

```bash
npm run lint && npm run typecheck && npm run test && npm run build
PLAYWRIGHT_CHROME_PATH=/path/to/chrome npm run test:e2e   # or: npx playwright install chromium && npm run test:e2e
```

## Notes

* Fonts use system serif/sans/mono stacks (Noto Serif SC / Songti SC / Georgia …), so the build makes no network font fetch.
* Turbopack is configured in `next.config.ts` with the `@tailwindcss/turbopack` CSS loader.
