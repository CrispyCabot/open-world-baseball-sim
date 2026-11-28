# Open World Baseball Sim

A third-person open-world city game in the browser, served at
`open-world-baseball-sim.chrisbridewell.dev`. Walk, drive any parked vehicle,
drift, and take batting practice at the ballpark south of the park.

| Path              | What it is                                          |
| ----------------- | --------------------------------------------------- |
| `app/`            | React + Vite + Three.js game                        |
| `infrastructure/` | AWS CDK: Route 53 zone, S3, CloudFront, deploy role |

## Developing

Needs Node 24+.

```sh
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm run build
```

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
