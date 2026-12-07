# zap.nn140.uk worker

Small Hono worker that fronts the installer scripts and gives short download URLs.

```
yarn install                          # from the repo root
yarn workspace @zappkg/worker test
yarn workspace @zappkg/worker deploy  # needs the nn140.uk zone on the account
```

- `/` — usage text
- `/install.sh`, `/install.ps1`, `/install-zap.ps1`, `/install.cmd`, `/install-zap.cmd` — proxies
  the matching file from `installers/` on `main` (cached 5 min), so there is one source of truth
- `/v/<os>/<version>[/<arch>]` — 302 to the GitHub release asset (`latest` or a tag like `0.1.0`)

The `zap.nn140.uk` custom domain comes from the `routes` entry in `wrangler.jsonc`; wrangler
creates the DNS record and certificate on deploy.
