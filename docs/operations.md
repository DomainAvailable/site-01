# Operations

## Addresses

| What | Address |
|---|---|
| Production | https://www.stabyl.ai |
| Production, Azure name | https://red-hill-066e1df0f.4.azurestaticapps.net |
| Staging | https://proud-moss-0b1e2060f-staging.eastus2.8.azurestaticapps.net |
| Pull request preview | https://proud-moss-0b1e2060f-(number).eastus2.8.azurestaticapps.net |

Previews and staging carry a robots noindex tag. Production does not.

## Release a change

1. **Development.** Branch from `staging`, open a pull request into `staging`. CI lints the Bicep and deploys a preview. For `infra/` changes, run `./scripts/whatif.ps1 -PullRequest <n>`.
2. **Acceptance.** Matt asks for the merge. The staging site updates in about a minute. Check it.
3. **Release request.** Open a pull request from `staging` into `main`. List what changed and link staging. Merge when Matt asks.
4. **Production.** The Release run waits for Matt: GitHub, Actions, the waiting run, Review deployments, `production`, Approve. The run then binds the bare domain if needed, records a what-if, deploys the infrastructure, and deploys the site.
5. **Check.** Run `./scripts/check-domain.ps1` and open the changed pages.

A documentation change follows the same path, since every push to `main` starts a release. Group it with the next release where possible.

Runs queue one at a time. A run that waits for approval holds the queue, so approve or reject it before the next one can start.

## Roll back

Revert through the same path. It keeps `main` and the live site the same.

1. Branch from `staging`, `git revert -m 1 <merge commit>`, open the pull request, release.
2. For a faster return to the last good site, Matt can open the last good Release run in GitHub and choose Re-run all jobs. GitHub allows this for 30 days. It deploys that commit again, infrastructure included. Follow with the revert, or the next release brings the fault back.

Take care with a rollback past 2026-12-21: it would redeploy an older DNS setup. Read the what-if first.

## Health checks

| When | What |
|---|---|
| After every release | `./scripts/check-domain.ps1`, then the changed pages |
| Monthly | `check-domain.ps1`, `npm audit` and `npm outdated` in `site/`, Azure cost for the two resource groups |
| Before 2027-03-15 | `check-domain.ps1`, for the browser change in [security.md](security.md) |

There is no uptime alert or analytics yet.

## When something fails

| Symptom | Likely cause and fix |
|---|---|
| Release fails at "Bind the bare domain" | Azure gave no ownership token. Re-run the job. The site stays as it was. |
| "Deploy infrastructure" runs for more than two minutes | See what Azure is doing: `az deployment group list --subscription <id> -g rg-web-stabyl-prod -o table`, then `az deployment operation group list` with `-n <deployment>`. A `Forbidden` message on an operation status means that the identity cannot read the progress; the change itself may be complete. |
| Release fails at "Deploy infrastructure" | Read the error in the run. The site step has not run, so visitors see the old version. |
| Preview deploy fails on environment count | The Free plan allows three previews, staging included. Close an old pull request. |
| Preview has no Azure access | The pull request comes from a fork, or the OIDC subject in `infra/bootstrap/identities.bicep` no longer matches the repository. |
| `ResourceGroupNotFound` in a local `az` command | The Azure CLI points at another subscription. Add `--subscription` with the repository variable `AZURE_SUBSCRIPTION_ID`. |
| A graphic does not move | The Content Security Policy blocked something (see the console), or the device asks for reduced motion. |
| Mail stops | Compare the zone with `infra/site/dns.bicep`. A release restores the records it manages. |
| `www` or the bare domain shows a certificate error | Azure is still issuing the certificate. If it lasts past a day, check the domain status in the Static Web App. |

The what-if always shows `stableInboundIP`, `trafficSplitting`, `deploymentAuthPolicy` and a few DNS properties as removed or changed. Azure sets those and a deployment leaves them alone. A `- Delete` of a whole resource is real.

## Dependencies

Astro is the only direct dependency, pinned in `site/package.json`. To update it: change the version, `npm install`, build, check, and view every page type. `npm audit` reports moderate advisories in `css-what`, pulled in by `svgo` through Astro's image tooling. It runs at build time only and nothing from it reaches visitors.

GitHub Actions are limited to GitHub's own actions, `azure/login` and `Azure/static-web-apps-deploy`. A new action needs Matt to allow it.

## Backup

GitHub holds the history. `./scripts/backup-to-onedrive.ps1` mirrors the working tree to OneDrive. It deletes backup files that no longer exist in the repository. Run it after a release.
