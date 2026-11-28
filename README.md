# Open World Baseball Sim

A third-person open-world city game in the browser, served at
`open-world-baseball-sim.chrisbridewell.dev`. Walk, drive any parked vehicle,
drift, and take batting practice at the ballpark south of the park, aiming the
bat with the mouse against fastballs, curveballs and changeups at a difficulty
from 1 to 100 set on the ballpark board. Playing needs no account; signing in
keeps several save profiles with autosave. Prices are in
[ECONOMY.md](ECONOMY.md).

| Path              | What it is                                                            |
| ----------------- | --------------------------------------------------------------------- |
| `packages/shared` | zod schemas shared by the app and the API                             |
| `app/`            | React + Vite + Three.js game                                          |
| `api/`            | Hono API on Lambda for save profiles (DynamoDB)                       |
| `infrastructure/` | AWS CDK: DNS, S3, CloudFront, API, table, Cognito client, deploy role |

## Developing

Needs Node 24+.

```sh
npm install
npm run dev:env    # writes .env.local and app/.env.local from the deployed stack (needs AWS credentials)
npm run dev        # api on http://localhost:8787, app on http://localhost:5173
npm run typecheck
npm run build
```

`npm run dev:app` runs the game alone. The API needs a deployed stack, since
it uses the real profiles table and the shared Cognito pool.

## Deploying

Pushing to `main` runs `.github/workflows/deploy.yml`. It is skipped until this
one-time setup is done:

1. From a local admin AWS identity, deploy the bootstrap stack:
   ```sh
   cd infrastructure
   npx cdk deploy OpenWorldBaseballSimBootstrap
   ```
2. In the repo's **Settings > Secrets and variables > Actions**, add the secret
   `AWS_DEPLOY_ROLE_ARN` (the stack's `DeployRoleArn` output) and the variable
   `AWS_REGION` set to `us-east-1`.
3. Re-run the latest Deploy workflow. Its summary shows the CloudFront URL and
   the hosted zone's name servers.
4. At Namecheap, add those four name servers as NS records for host
   `open-world-baseball-sim` on `chrisbridewell.dev`.
5. Once the delegation resolves (`dig NS open-world-baseball-sim.chrisbridewell.dev`), set
   `useCustomDomain: true` in `infrastructure/bin/app.ts` and merge. That adds
   the ACM certificate (validated through the zone) and the alias records.
