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

@description('Bind custom domains. Keep off until the stabyl.ai transfer is confirmed by Matt.')
param enableCustomDomain bool = false

@description('Custom domain names to bind when enableCustomDomain is true. Apex first.')
param customDomains array = []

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
    // Declared to match what Azure sets, so what-if shows no change. Deploys use a token fetched at run time.
    provider: 'None'
    deploymentAuthPolicy: 'DeploymentToken'
  }
}

module dns 'dns.bicep' = if (enableDnsZone && stage == 'prod') {
  name: 'dns-${siteName}'
  params: {
    zoneName: dnsZoneName
    staticSiteId: swa.id
    staticSiteHostname: swa.properties.defaultHostname
    fastmailRecords: fastmailRecords
    dmarc: dmarc
  }
}

// Apex domains validate with a TXT record; subdomains with a CNAME to the default hostname.
@batchSize(1)
resource domains 'Microsoft.Web/staticSites/customDomains@2024-04-01' = [
  for (domain, i) in (enableCustomDomain ? customDomains : []): {
    parent: swa
    name: domain
    properties: {
      validationMethod: i == 0 ? 'dns-txt-token' : 'cname-delegation'
    }
    dependsOn: [dns]
  }
]

output name string = swa.name
output defaultHostname string = swa.properties.defaultHostname
output nameServers array = (enableDnsZone && stage == 'prod') ? dns!.outputs.nameServers : []
