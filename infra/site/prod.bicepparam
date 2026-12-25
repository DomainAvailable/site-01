using 'main.bicep'

param siteName = 'stabyl'
param stage = 'prod'
param location = 'eastus2'
param sku = 'Standard'
param previewEnvironments = false

// On since Namecheap points stabyl.ai at the Azure name servers (2026-12-21). The site address is www.
param enableCustomDomain = true

// The bare domain redirects to www through the "default domain" setting (docs/infrastructure.md).
param enableApexDomain = true
param apexToken = readEnvironmentVariable('APEX_TOKEN', '')

// Azure DNS for stabyl.ai, registered at Namecheap.
param enableDnsZone = true
param dnsZoneName = 'stabyl.ai'
// Mail runs on Fastmail (Matt, 2026-12-21).
param fastmailRecords = true
// Monitor only: receivers take no action on mail that fails.
param dmarc = 'v=DMARC1; p=none;'

// Private files shared by signed link (docs/shared-files.md).
param fileStorageName = 'stabylfiles'
