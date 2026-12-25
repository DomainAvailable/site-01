# Stabyl website

Source and infrastructure for https://www.stabyl.ai. A static Astro site on Azure Static Web Apps, defined in Bicep, released by GitHub Actions. Claude Code makes the changes. Matt approves every production release.

## Start here

| Document | What it covers |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Rules and commands. Claude Code sessions load it on their own. |
| [Updating the site](docs/updating-the-site.md) | Text, pages, products and graphics |
| [Operations](docs/operations.md) | Release, roll back, health checks, troubleshooting |
| [Infrastructure](docs/infrastructure.md) | Azure resources, access, DNS, domains, cost, rebuild |
| [Shared files](docs/shared-files.md) | Private files behind signed links |
| [Security](docs/security.md) | Headers, certificates, encryption, DNSSEC |
| [Decisions](docs/decisions.md) | What was decided, when and why |

## Layout

| Path | What it holds |
|---|---|
| `site/` | The site. Builds to `site/dist`. |
| `infra/site/` | Static Web Apps, DNS, domains and file storage. Deployed by the release workflow. |
| `infra/bootstrap/` | Resource groups, identities and roles. Run by Matt by hand. |
| `.github/workflows/` | `pr.yml` (development), `staging.yml` (acceptance), `release.yml` (production). |
| `scripts/` | What-if, domain check, domain binding, shared files and backup. |

## Run it

```
cd site
npm ci
npm run dev        # http://localhost:4321
npm run build && npm run check
```
