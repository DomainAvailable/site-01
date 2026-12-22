// Azure DNS zone for the site's domain. Production only.
// Before pointing the registrar at these name servers, copy every record the domain uses today.
// The website uses www only (Matt, 2026-12-21). The bare domain has no website record.

param zoneName string

@description('Default hostname of the production Static Web App, for www.')
param staticSiteHostname string

@description('Add the www record that points at the production Static Web App.')
param webRecord bool = false

@description('Add Fastmail MX, SPF and DKIM records.')
param fastmailRecords bool = false

@description('DMARC record value. Empty leaves DMARC out.')
param dmarc string = ''

resource zone 'Microsoft.Network/dnsZones@2018-05-01' = {
  name: zoneName
  location: 'global'
  tags: {
    managedBy: 'bicep'
  }
}

resource www 'Microsoft.Network/dnsZones/CNAME@2018-05-01' = if (webRecord) {
  parent: zone
  name: 'www'
  properties: {
    TTL: 3600
    CNAMERecord: {
      cname: staticSiteHostname
    }
  }
}

resource mx 'Microsoft.Network/dnsZones/MX@2018-05-01' = if (fastmailRecords) {
  parent: zone
  name: '@'
  properties: {
    TTL: 3600
    MXRecords: [
      { preference: 10, exchange: 'us1-smtp.messagingengine.com' }
      { preference: 20, exchange: 'us2-smtp.messagingengine.com' }
    ]
  }
}

// One TXT record set at the apex. Any other apex TXT value must be added here, or a release removes it.
resource apexTxt 'Microsoft.Network/dnsZones/TXT@2018-05-01' = if (fastmailRecords) {
  parent: zone
  name: '@'
  properties: {
    TTL: 3600
    TXTRecords: [
      { value: ['v=spf1 include:spf.messagingengine.com ?all'] }
    ]
  }
}

resource dkim 'Microsoft.Network/dnsZones/CNAME@2018-05-01' = [
  for key in (fastmailRecords ? ['fm1', 'fm2', 'fm3'] : []): {
    parent: zone
    name: '${key}._domainkey'
    properties: {
      TTL: 3600
      CNAMERecord: {
        cname: '${key}.${zoneName}.dkim.fmhosted.com'
      }
    }
  }
]

resource dmarcRecord 'Microsoft.Network/dnsZones/TXT@2018-05-01' = if (!empty(dmarc)) {
  parent: zone
  name: '_dmarc'
  properties: {
    TTL: 3600
    TXTRecords: [
      { value: [dmarc] }
    ]
  }
}

output nameServers array = zone.properties.nameServers
