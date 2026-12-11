# Stabyl website

Source and infrastructure for `stabyl.ai`. A static site on Azure Static Web Apps, defined in Bicep, deployed by GitHub Actions. Claude Code makes the changes. Matt approves every production release.

## Layout

| Path | What it holds |
|---|---|
| `site/` | The site. Builds to `site/dist`. |
| `infra/site/` | The Static Web App for each stage. Deployed by the release workflow. |
| `infra/bootstrap/` | Resource groups, Azure identities and role assignments. Run by Matt by hand, once per site. |
| `.github/workflows/` | `pr.yml` (development), `staging.yml` (acceptance), `release.yml` (production). |
| `scripts/` | Local helpers. `backup-to-onedrive.ps1` copies the working tree to OneDrive. |

## The site

Astro, static output. No page carries inline script or style, so the Content Security Policy in `site/public/staticwebapp.config.json` can stay strict (`script-src 'self'; style-src 'self'`).

```
cd site
npm ci
npm run dev        # http://localhost:4321
npm run build      # site/dist
npm run check      # after build: CSP-safe HTML, links, one h1, titles, alt text, page weight
```

| Path | What it holds |
|---|---|
| `site/src/content/` | Page text as JSON. Generated: do not edit by hand. |
| `site/src/data/products.json` | Every product name, subtitle, URL, stage and graphic step. The only place a product name is set. |
| `site/src/pages/` | Home, one template for all service pages, About, Contact, 404. |
| `site/src/components/` | Page sections. `EstateGraphic` is the interactive map on each service page. |
| `site/src/scripts/` | Browser scripts: hero storm, forces chart, agent swarms, estate steps, nav and reveals. |

Previews and staging build with `PUBLIC_NOINDEX=true`, which adds a robots noindex tag. Production does not.

### Editing page text

Page text lives in the Stabyl vault, `50-Content/website/`, one Markdown file per page. `How to edit.md` there explains the format. Write `{{fortify}}` and similar tokens instead of product names, so a rename only changes `products.json`. To bring edits into the site:

```
cd site
npm run import     # reads the vault folder, writes src/content/
```

Set `STABYL_CONTENT` or pass a path if the vault is somewhere else. The import warns about format problems and unknown tokens. Commit the regenerated JSON with the change.

### Service graphics

Each service page has an estate map with its stages as tabs. Stage names and text come from the `graphic` section of the page's vault file. Two kinds:

- **Scripted** (`"script"` in `products.json`: Counterswarm, Fortify, Rescue). Stages animate node by node in `site/src/scripts/estate.js`, with Stabyl agents drawn on a canvas over the map. The number of stages is fixed by the script, so keep the vault step count the same.
- **Class-based** (`"graphic"` in `products.json`: Discovery, Keymaster, Consulting). Each stage applies a list of state classes styled in `EstateGraphic.astro`.

Stages play in turn while the map is on screen. Choosing a tab stops the autoplay. With reduced motion, each tab shows its end state.

### Dependency audit

`npm audit` reports moderate advisories in `css-what`, pulled in by `svgo` through Astro's image tooling. It runs at build time only; nothing from it ships to visitors. Revisit when Astro updates `svgo`.

## How a change reaches production

1. **Development.** Claude Code works on a branch and opens a pull request into `staging`. The pull request gets its own preview URL and a Bicep check. If it changes `infra/`, Claude Code posts an infrastructure what-if on it (see below).
2. **Acceptance.** Merging into `staging` deploys to the staging site, which keeps the same URL. Matt reviews it there.
3. **Release request.** Claude Code opens a pull request from `staging` into `main`. It lists what changed and links the staging URL.
4. **Production.** Merging into `main` starts the release workflow. Its only job runs in the GitHub `production` environment and waits for Matt's approval. On approval it records a what-if in the run summary, deploys the infrastructure, then the site.

### Why the gate holds

- Only a job in the `production` environment can sign in to Azure as the production identity. The trust is set in Azure (`infra/bootstrap/identities.bicep`), not in the repo.
- The `production` environment allows only the `main` branch, needs Matt's approval, and does not let administrators bypass it.
- Pull requests and staging sign in as the CI identity. It can read and preview, and fetch the deployment token for the non-production Static Web App only. Production has its own Static Web App, so a preview token cannot publish to production.
- Neither identity can assign roles, so neither can widen its own access. Changes to `infra/bootstrap/` take effect only when Matt runs them.
- Claude Code works in GitHub with a fine-grained token that has no Deployments, Environments or Administration permission. It cannot approve a release or change the gate.
- Fork pull requests get no Azure access.

### Infrastructure what-if

Azure's what-if needs write permission on the resources it previews. The CI identity has none, so that no pull request can deploy. Pull requests that change `infra/` get their what-if from a local run instead, which only reads:

```
./scripts/whatif.ps1 -PullRequest <number>
```

It checks out the pull request into a temporary folder, runs what-if against both resource groups with the local Azure CLI login, and posts the result on the pull request.

Known noise: `properties.stableInboundIP` and `properties.trafficSplitting` always show as removed on the Static Web Apps. Azure sets them; deployments do not change them.

## One-time setup (Matt)

1. Create the GitHub repository (public) and set the owner in `infra/bootstrap/stabyl.bicepparam`.
2. Sign in to the Stabyl subscription and run the bootstrap:

   ```
   az login --tenant <stabyl-tenant>
   az account set --subscription <stabyl-subscription>
   az deployment sub create --location eastus2 --template-file infra/bootstrap/main.bicep --parameters infra/bootstrap/stabyl.bicepparam
   ```

   On a new subscription, also register the resource providers (one time):

   ```
   az provider register --namespace Microsoft.Web --wait
   az provider register --namespace Microsoft.Network --wait
   ```

3. Store the bootstrap outputs as repository **variables** (identifiers, not secrets): `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID`, `AZURE_CLIENT_ID_PROD`, `AZURE_CLIENT_ID_CI`.
4. Create GitHub environments:
   - `production`: required reviewer Matt, deployment branches `main` only, "Allow administrators to bypass" off.
   - `staging`: deployment branches `staging` only.
5. Branch rules for `main` and `staging`: require a pull request, block force pushes and deletion, no bypass.
6. Actions settings: require approval for workflows from outside contributors.
7. Give Claude Code a fine-grained token for this repository only: Contents, Pull requests, Workflows and Issues read/write; nothing else.
8. First release: merge the initial commit to `main` and approve it. That creates both Static Web Apps. Previews work from then on.

## Custom domain

`stabyl.ai` stays off until Matt confirms the domain transfer. Then set `enableCustomDomain = true` in `infra/site/prod.bicepparam` and release. The apex validates with a TXT record, `www` with a CNAME.

## DNS

`infra/site/dns.bicep` holds an Azure DNS zone for `stabyl.ai`, off by default (`enableDnsZone` in `prod.bicepparam`). Order of work when the domain transfer is done:

1. List every record the domain has today, mail records especially.
2. Switch on `enableDnsZone`, and `fastmailRecords` if mail runs on Fastmail. Add any other records to `dns.bicep`. Release.
3. Point the registrar at the zone's name servers (release output `nameServers`).
4. Switch on `enableCustomDomain`. Release.

## Backup

The repository lives at `C:\Dev\stabyl-website`, outside OneDrive, because OneDrive syncs `.git` and `node_modules` badly. GitHub holds the history. For an extra copy:

```
./scripts/backup-to-onedrive.ps1
```

## Cost

| Resource | Plan | Approx. per month |
|---|---|---|
| `swa-stabyl-prod` | Standard | USD 9 |
| `swa-stabyl-nonprod` | Free | USD 0 |
| Managed identities, resource groups | | USD 0 |
| Azure DNS zone (when switched on) | | USD 0.50 plus queries, cents at this size |
| **Total** | | **about USD 9.50** |

Standard includes 100 GB of bandwidth a month, then about USD 0.20 per GB.

## Adding another website

Each website gets its own repository, its own approval cycle, and its own pair of resource groups. Copy `infra/` and `.github/`, change `siteName` and the repository in the parameter files, and run the bootstrap for the new site. The two custom roles are shared across sites.
