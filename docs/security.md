# Security

## The site

- Static files only: no server code, database, forms, cookies or third-party scripts.
- The headers in `site/public/staticwebapp.config.json` set a strict Content Security Policy, HSTS for one year with subdomains, no framing, and no browser features the site does not use. HSTS means any future name under `www.stabyl.ai` must use HTTPS.
- Shared files sit in a separate storage account with anonymous access off ([shared-files.md](shared-files.md)). A signed link works for anyone who has it.
- No cloud secrets are stored. See "Why the release gate holds" in [infrastructure.md](infrastructure.md).

## Certificate and encryption

Azure Static Web Apps creates, installs and renews the certificates. It offers no choice of key type or certificate authority on managed certificates.

Measured 2026-12-21 on `www.stabyl.ai`:

| Part | Value |
|---|---|
| Site key | RSA 2048 |
| Certificate authorities in the chain | RSA 2048: GeoTrust TLS RSA CA G1, DigiCert Global Root G2 |
| Protocols | TLS 1.2 and 1.3. TLS 1.0 and 1.1 are refused. |
| Key exchange on TLS 1.3 | X25519MLKEM768, a post-quantum hybrid |

The protocol and key exchange rows were measured on the app's Azure name. `stabyl.ai` gets a certificate of its own, and a renewal can come from another authority. `./scripts/check-domain.ps1` prints every key in each chain and fails on a P-256 authority.

### What the 2026 announcements mean here

| Announcement | Effect on this site |
|---|---|
| [Chrome](https://blog.google/security/keeping-https-connections-safe-in-chrome/) and [Edge](https://blogs.windows.com/msedgedev/2026/12/04/post-quantum-certificate-changes-coming-to-microsoft-edge/), 2026-12-03 and 04: from 2027-03-15 they stop trusting certificate authorities with ECDSA P-256 keys | Both `www.stabyl.ai` and `stabyl.ai` use RSA chains, so they are not affected. |
| [NIST IR 8547](https://csrc.nist.gov/pubs/ir/8547/final), 2026-10-27: RSA and elliptic curve algorithms deprecated after 2030 and disallowed after 2035 (dates as reported by secondary sources) | The RSA site key is allowed today and has to be replaced by a post-quantum certificate in time. |
| [NIST statement](https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security), 2026-12-03: a faster timeline is coming | Dates may move earlier. No date is published yet. |

Recorded traffic is protected against later quantum decryption when the browser supports the hybrid key exchange. The certificate is not post-quantum. No publicly trusted post-quantum certificates were available on 2026-12-21. Chrome expects the first ones, Merkle Tree Certificates, early in 2027. Moving to them depends on Azure.

## DNSSEC

Status 2026-12-21: off. The `.ai` registry is signed, and Azure DNS can sign the zone.

**What it adds.** Resolvers that validate can detect forged answers for `stabyl.ai`, which helps most with the mail records. It does not cover the Azure or Fastmail names that the records point to unless those are signed too.

**Algorithm.** Azure signs with ECDSA P-256 (algorithm 13) and offers no other. The Chrome and Edge change covers web certificate authorities, not DNSSEC. The NIST dates do apply to the algorithm, so expect Azure to offer a new one later and plan for one key change.

**Turn it on**

1. Wait until the site, the redirect and mail have worked for a week without DNS changes.
2. Add to `infra/site/dns.bicep` and release:

   ```bicep
   resource dnssec 'Microsoft.Network/dnsZones/dnssecConfigs@2023-07-01-preview' = {
     parent: zone
     name: 'default'
   }
   ```

3. Confirm that all four name servers return signed answers, the bare domain's alias record included. Microsoft does not document alias records in signed zones, so test this before step 4. The zone is signed but not yet trusted at this point, so a fault here affects nobody.
4. Read the DS values: `az network dns zone show --subscription <id> -g rg-web-stabyl-prod -n stabyl.ai --query "signingKeys[?delegationSignerInfo].delegationSignerInfo"`.
5. Matt enters them at Namecheap: Domain List, Manage, Advanced DNS, DNSSEC on. Fields: key tag, algorithm (13), digest type (2), digest. Namecheap's list of excluded endings does not name `.ai`; the DNSSEC switch on that page confirms it.
6. Check the chain at https://dnsviz.net and run `./scripts/check-domain.ps1`.

**Turn it off, or move the zone.** Remove the DS record at Namecheap first. Wait for its time to live to pass, at least a day. Only then remove signing. The other order takes the whole domain down, mail included, for everyone whose resolver validates.

**Upkeep.** Azure replaces the zone signing key by itself. A new key signing key needs a request to Microsoft and a new DS record at Namecheap.
