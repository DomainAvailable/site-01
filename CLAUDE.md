# CLAUDE.md: Stabyl website

Public website for Stabyl at https://www.stabyl.ai. Astro static site on Azure Static Web Apps, managed with Bicep, released by GitHub Actions. Claude Code makes every change. Matt approves every production release.

The working repository is `C:\Dev\stabyl-website`. A copy of this file under OneDrive is a backup: make no edits there.

## Read before you act

| Task | Read |
|---|---|
| Change text, pages, graphics or products | [docs/updating-the-site.md](docs/updating-the-site.md) |
| Release, roll back, check health, fix a failure | [docs/operations.md](docs/operations.md) |
| Change Azure, DNS, domains or access | [docs/infrastructure.md](docs/infrastructure.md) |
| Share a private file by link | [docs/shared-files.md](docs/shared-files.md) |
| Certificates, encryption, DNSSEC | [docs/security.md](docs/security.md) |
| Question or reverse a past choice | [docs/decisions.md](docs/decisions.md) |

## Rules

1. Work on a branch from `staging`. Open the pull request into `staging`. A release is a pull request from `staging` into `main`.
2. Merge only when Matt asks for that merge. Never approve a production run, bypass branch rules, or deploy to production by hand.
3. Change Azure and DNS in `infra/`, never in the portal. The one exception is the default domain setting (docs/infrastructure.md).
4. For a pull request that changes `infra/`, run `./scripts/whatif.ps1 -PullRequest <n>` and read the result for deletes.
5. Never edit `site/src/content/*.json` by hand. Page text comes from the vault through `npm run import`.
6. Set product names only in `site/src/data/products.json`.
7. No inline script, `<style>` or `style=""`. The Content Security Policy blocks them and `npm run check` fails.
8. Every animation starts when it is in view and shows its end state under reduced motion.
9. This repository is public. Commit no secrets, client names, internal plans or known weaknesses. Those go in the Stabyl vault. The same goes for shared links and the names of the people who get them.
10. Agents are AI. No page may present them as human employees. Make no security guarantees.
11. Record each lasting decision in `docs/decisions.md`, and update the guide that a change makes wrong, in the same pull request.

## Commands

```
cd site
npm ci
npm run dev        # http://localhost:4321
npm run import     # vault text to src/content
npm run build && npm run check
```

From the repository root, in PowerShell 7:

```
./scripts/whatif.ps1 -PullRequest <n>    # infrastructure preview, posted on the pull request
./scripts/check-domain.ps1               # live DNS, mail records, certificates, redirect
./scripts/backup-to-onedrive.ps1         # copy the working tree to OneDrive
```

## Definition of done

Build and check pass. The page is checked at 1440 and 375 wide with no sideways scroll and no console errors. The preview is checked after the pull request deploys. After a release, production is checked the same way.
