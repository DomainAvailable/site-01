// One Static Web App for one stage of the site. Deployed by the release workflow, once per
// resource group, with prod.bicepparam and nonprod.bicepparam.

@description('Short site name used in resource names.')
param siteName string

@allowed(['prod', 'nonprod'])
param stage string

@description('Static Web Apps region. Allowed: westus2, centralus, eastus2, westeurope, eastasia.')
@allowed(['westus2', 'centralus', 'eastus2', 'westeurope', 'eastasia'])
param location string = 'eastus2'

@allowed(['Free', 'Standard'])
param sku string

@description('Allow preview environments (pull requests, staging branch). Off for production.')
param previewEnvironments bool

@description('Bind custom domains. Also adds the www record. Keep off until the registrar uses the Azure name servers.')
param enableCustomDomain bool = false

@description('Subdomains to bind when enableCustomDomain is true, for example www. Validated by CNAME.')
param customDomains array = []

@description('Point the bare domain at the site, so it can redirect to www. The release workflow binds it.')
param enableApexDomain bool = false

@description('Ownership token for the bare domain. Set by scripts/apex-token.sh. Public once in DNS.')
param apexToken string = ''

@description('Create the Azure DNS zone (production only). Its name servers go to the registrar.')
param enableDnsZone bool = false

param dnsZoneName string = ''

@description('Add Fastmail mail records to the zone. Confirm the domain mail setup first.')
param fastmailRecords bool = false

param dmarc string = ''

resource swa 'Microsoft.Web/staticSites@2024-04-01' = {
  name: 'swa-${siteName}-${stage}'
  location: location
  tags: {
    site: siteName
    stage: stage
    managedBy: 'bicep'
  }
  sku: {
    name: sku
    tier: sku
  }
  properties: {
    stagingEnvironmentPolicy: previewEnvironments ? 'Enabled' : 'Disabled'
    allowConfigFileUpdates: true
    publicNetworkAccess: 'Enabled'
    // Declared to match what Azure sets, so what-if shows no change.
    provider: 'None'
  }
}

module dns 'dns.bicep' = if (enableDnsZone && stage == 'prod') {
  name: 'dns-${siteName}'
  params: {
    zoneName: dnsZoneName
    staticSiteHostname: swa.properties.defaultHostname
    webRecord: enableCustomDomain
    staticSiteId: enableApexDomain ? swa.id : ''
    apexToken: apexToken
    fastmailRecords: fastmailRecords
    dmarc: dmarc
  }
}

// Validated through the www CNAME, so the registrar must already use the zone's name servers.
@batchSize(1)
resource domains 'Microsoft.Web/staticSites/customDomains@2024-04-01' = [
  for domain in (enableCustomDomain ? customDomains : []): {
    parent: swa
    name: domain
    properties: {
      validationMethod: 'cname-delegation'
    }
    dependsOn: [dns]
  }
]

output name string = swa.name
output defaultHostname string = swa.properties.defaultHostname
output nameServers array = (enableDnsZone && stage == 'prod') ? dns!.outputs.nameServers : []
