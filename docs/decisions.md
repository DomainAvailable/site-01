# Decisions

Newest first. Add a row for each lasting choice, with its reason. When a choice is reversed, keep the old row and mark it.

| Date | Decision | Reason | By |
|---|---|---|---|
| 2026-12-25 | Private files are shared from Azure Blob Storage: one container and one signed link per recipient, tied to a stored access policy | Each link can be extended or revoked alone. Links signed with an Entra login end after 7 days. Azure Files adds nothing for downloads | Matt, Claude Code |
| 2026-12-21 | Documentation lives in this repository: `CLAUDE.md` plus `docs/` | Future sessions load it with the code, and it changes in the same pull request | Matt, Claude Code |
| 2026-12-21 | `stabyl.ai` redirects to `www.stabyl.ai` through Azure's default domain setting | One address for search and links. Built in, keeps the path, no extra service. Cost: one manual portal step | Matt |
| 2026-12-21 | Scripts in the release workflow bind `www` and the bare domain, not Bicep | The first `www` release hung: Bicep needs a subscription-level read that the release identity does not have. The bare domain also needs a token Bicep cannot read. Scripts avoid wider access | Claude Code |
| 2026-12-21 | DNSSEC stays off for now | The domain moved to Azure DNS the same day. A mistake would take mail and web down | Open, Matt to decide |
| 2026-12-21 | The site address is `www`; staging keeps its Azure name | Simple, and staging stays clearly separate | Matt |
| 2026-12-21 | Azure DNS hosts the zone, with the Fastmail records released before the website records | Mail must work first | Matt |
| 2026-12-21 | DMARC starts at `p=none` | Watch before enforcing | Claude Code |
| 2026-12-21 | The Framework page may name RDP, VNC and vendor consoles. Stabyl's own technology choices stay unnamed | Matt's wording for those two boxes | Matt |
| 2026-12-21 | Guardrails run top to bottom as cards that turn over | The text was out of view on phones | Matt |
| 2026-12-11 | No video on the home page. A headlines graphic takes its place | Review 1 | Matt |
| 2026-12-11 | Service graphics use tabs that play in turn | Review 1 | Matt |
| 2026-12-10 | Astro, static output. Page text in the vault with an import script | Matt edits plain Markdown. Builds do not need the vault | Claude Code |
| 2026-12-10 | Strict Content Security Policy, no inline script or style | A security company's site should show the practice | Claude Code |
| 2026-12-10 | Public repository | GitHub's required reviewer needs a public repository on this plan | Matt |
| 2026-12-10 | Separate non-production Static Web App | A preview token cannot publish to production | Claude Code |
| 2026-12-10 | What-if runs from a signed-in PC and is posted on the pull request | What-if needs write permission, which CI must not have | Matt |
| 2026-12-10 | GitHub signs in to Azure with OIDC, matched on owner and repository IDs | No stored secrets. A renamed repository cannot match | Matt |
| 2026-12-10 | The repository lives outside OneDrive | OneDrive syncs `.git` and `node_modules` badly | Matt |
| 2026-12-09 | Azure Static Web Apps, Standard plan, instead of Storage plus Front Door | Simpler and cheaper for a small static site | Matt |
| 2026-12-09 | Static site, no CMS and no page editor | Few pages. Claude Code makes the edits | Matt |
| 2026-12-09 | All Azure resources in Bicep | Repeatable and reviewed | Matt |
| 2026-12-09 | Three stages, and Matt approves production | Control over what goes public | Matt |

## Open

- Contact address: `hello@stabyl.ai` is a placeholder. The contact page uses a mail link until a form is decided.
- Analytics and an uptime alert.
- When to turn on DNSSEC ([security.md](security.md)).
- When to move DMARC beyond `p=none`.
