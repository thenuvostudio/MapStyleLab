# MapStyleLab

The React + TypeScript version of MapStyleLab. See `plans/react-osm-rebuild.md`. The original Flutter app is kept on the `archive/flutter` branch.

Requires Node 22+ and npm 11 (npm 10 has a resolver bug with this dependency set; use `npx npm@11 install` if needed).

```bash
npm install
npm run dev        # local dev server
npm test           # Vitest
npm run lint       # oxlint
npm run typecheck  # tsc
npm run build      # static site in dist/
```
