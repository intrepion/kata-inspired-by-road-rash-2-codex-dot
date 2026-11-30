# Authored Cinderline Run coverage

With Node 24:

```sh
npm ci --prefix tools/coverage --ignore-scripts --no-audit --no-fund
npm run coverage
```

The report instruments all three authored game modules before TypeScript
emission. It runs the original racing suite plus Node entry and renderer
tests that use DOM, Canvas and Web Audio doubles. The doubles exercise real
handlers and rendering commands, not browser pixels or an audio device.
Coverage is report-only, without a percentage gate. Production files,
existing workflows and the root dependency lock are unchanged.
