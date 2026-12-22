using 'main.bicep'

param siteName = 'stabyl'
param stage = 'prod'
param location = 'eastus2'
param sku = 'Standard'
param previewEnvironments = false

// On since Namecheap points stabyl.ai at the Azure name servers (2026-12-21). The site uses www only.
param enableCustomDomain = true
param customDomains = [
  'www.stabyl.ai'
]

// Azure DNS for stabyl.ai, registered at Namecheap.
param enableDnsZone = true
param dnsZoneName = 'stabyl.ai'
// Mail runs on Fastmail (Matt, 2026-12-21).
param fastmailRecords = true
// Monitor only: receivers take no action on mail that fails.
param dmarc = 'v=DMARC1; p=none;'
