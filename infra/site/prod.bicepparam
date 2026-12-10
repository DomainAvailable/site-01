using 'main.bicep'

param siteName = 'stabyl'
param stage = 'prod'
param location = 'eastus2'
param sku = 'Standard'
param previewEnvironments = false

// Switch on only after Matt confirms the stabyl.ai transfer is complete.
param enableCustomDomain = false
param customDomains = [
  'stabyl.ai'
  'www.stabyl.ai'
]

// Azure DNS for stabyl.ai. Switch on before the registrar's name servers move to Azure.
param enableDnsZone = false
param dnsZoneName = 'stabyl.ai'
// Confirm stabyl.ai mail runs on Fastmail before switching on.
param fastmailRecords = false
param dmarc = ''
