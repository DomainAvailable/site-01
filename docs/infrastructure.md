# Infrastructure

## What exists

| Resource | Group | Purpose |
|---|---|---|
| `swa-stabyl-prod` (Standard) | `rg-web-stabyl-prod` | Production site |
| `stabyl.ai` DNS zone | `rg-web-stabyl-prod` | All public DNS for the domain, mail included |
| `id-web-stabyl-prod` | `rg-web-stabyl-prod` | Identity for releases |
| `id-web-stabyl-ci` | `rg-web-stabyl-prod` | Identity for previews and staging |
| `stabylfiles` storage account | `rg-web-stabyl-prod` | Private files shared by signed link ([shared-files.md](shared-files.md)) |
| `log-files-stabyl-prod` | `rg-web-stabyl-prod` | Record of opened links |
| `swa-stabyl-nonprod` (Free) | `rg-web-stabyl-nonprod` | Staging and pull request previews |

Region `eastus2`. Tenant, subscription and client IDs are GitHub repository variables. There are no stored cloud secrets: GitHub signs in with OIDC, and each run fetches its deployment token from Azure.

| Path | What it does | Who runs it |
|---|---|---|
| `infra/site/` | Static Web Apps, DNS, domains, file storage | The release workflow |
| `infra/bootstrap/` | Resource groups, identities, roles | Matt, by hand |
| `scripts/bind-www.sh` | Binds `www` | The release workflow |
| `scripts/apex-token.sh` | Binds the bare domain and reads its token | The release workflow |

## Why the release gate holds

- Only a job in the GitHub `production` environment can sign in as the production identity. Azure enforces it through `infra/bootstrap/identities.bicep`.
- That environment accepts only `main`, needs Matt's approval, and does not let administrators bypass it.
- The CI identity can read, and can fetch the deployment token of the non-production app only. Production is a separate app, so a preview token cannot publish to it.
- Neither identity can assign roles. A change to `infra/bootstrap/` takes effect only when Matt runs it.
- Fork pull requests get no Azure access.
- Claude Code never approves a release or changes the gate.

## What-if

Azure's what-if needs write permission, which CI must not have. For a pull request that changes `infra/`, run it from a signed-in PC. It only reads:

```
./scripts/whatif.ps1 -PullRequest <number>
```

The script picks the right subscription, checks out the pull request in a temporary folder, and posts the result on it. The release run records its own what-if before it deploys.

## DNS

`stabyl.ai` is registered at Namecheap and uses Azure DNS name servers (since 2026-12-21). Every record is in `infra/site/dns.bicep`:

| Record | Purpose |
|---|---|
| `www` CNAME | Production Static Web App |
| `@` A, alias | Production Static Web App, for the redirect to `www` |
| `@` MX | Fastmail |
| `@` TXT | SPF, and the Static Web Apps ownership token |
| `fm1`, `fm2`, `fm3` `._domainkey` CNAME | Fastmail DKIM |
| `_dmarc` TXT | DMARC, monitor only (`p=none`) |

Add a record: edit `dns.bicep`, open a pull request, run the what-if, release. All values for one name and type share one record set, so a new TXT value at `@` goes into the existing `apexTxt` list. A value added in the portal to a managed record set is lost at the next release.

Never delete the zone. A new zone can get different name servers, and mail and web stay down until Namecheap is updated.

## Domains

The site address is `www.stabyl.ai`. Bicep adds its CNAME record, then `scripts/bind-www.sh` binds the name.

Both names are bound by scripts because a Bicep binding never finishes here. Azure reports its progress at subscription level, and the release identity can read only its two resource groups. The scripts read the result from the app itself, so the identity needs no wider access.

`stabyl.ai` only redirects to `www`. It needs three things:

1. **Binding.** `scripts/apex-token.sh` creates it on the first release and reads the ownership token.
2. **DNS.** Bicep adds the alias record and the token.
3. **Redirect.** Azure redirects every other name to the app's default domain. Azure documents this only as a portal setting: `swa-stabyl-prod`, Custom domains, select `www.stabyl.ai`, Set default. Set 2026-12-21, and it survived the next release. The Azure name of the production app redirects too.

If the production app is ever rebuilt, step 3 has to be done again. `./scripts/check-domain.ps1` checks the result.

Azure issues and renews the certificates. Renewal needs the names to keep resolving to the app.

## Cost

| Resource | Approx. per month |
|---|---|
| `swa-stabyl-prod`, Standard | USD 9 |
| `swa-stabyl-nonprod`, Free | USD 0 |
| DNS zone | USD 0.50 plus queries |
| Shared files and their log | Under USD 1 expected |
| **Total** | **about USD 10** |

Standard includes 100 GB of bandwidth a month, then about USD 0.20 per GB.

## Rebuild from nothing (Matt)

1. Create the public GitHub repository and set the owner and IDs in `infra/bootstrap/stabyl.bicepparam`.
2. Sign in to the subscription, register the providers, and run the bootstrap:

   ```
   az login --tenant <tenant>
   az account set --subscription <subscription>
   az provider register --namespace Microsoft.Web --wait
   az provider register --namespace Microsoft.Network --wait
   az provider register --namespace Microsoft.Storage --wait
   az provider register --namespace Microsoft.OperationalInsights --wait
   az provider register --namespace Microsoft.Insights --wait
   az deployment sub create --location eastus2 --template-file infra/bootstrap/main.bicep --parameters infra/bootstrap/stabyl.bicepparam
   ```

3. Store the outputs as repository variables: `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_CLIENT_ID_PROD`, `AZURE_CLIENT_ID_CI`.
4. Create the GitHub environments. `production`: Matt as required reviewer, `main` only, administrator bypass off. `staging`: `staging` branch only.
5. Add branch rules for `main` and `staging`: pull request required, no force push, no deletion, no bypass.
6. Require approval for workflows from outside contributors.
7. Give Claude Code a fine-grained token for this repository only: Contents, Pull requests, Workflows and Issues, read and write.
8. In `prod.bicepparam`, set `enableCustomDomain` and `enableApexDomain` to `false`. Release. That creates the apps and the zone.
9. Set the zone's name servers at Namecheap. When public DNS shows them, set both to `true` and release again.
10. Set the default domain in the portal.

## Another website

Each website gets its own repository, approval cycle and pair of resource groups. Copy `infra/`, `.github/` and `scripts/`, change `siteName`, the domain and the repository, and run the bootstrap. The two custom roles are shared.
