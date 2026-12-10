// User-assigned managed identities with GitHub OIDC federated credentials.
// No app registrations and no client secrets.

param siteName string
param location string
param tags object

@description('"repo:<owner>@<ownerId>/<repo>@<repoId>"')
param repoSubject string

var issuer = 'https://token.actions.githubusercontent.com'
var audiences = ['api://AzureADTokenExchange']

resource prod 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-web-${siteName}-prod'
  location: location
  tags: tags
}

resource ci 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-web-${siteName}-ci'
  location: location
  tags: tags
}

// Only jobs running in the "production" GitHub environment can sign in as the production identity.
resource prodFed 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  parent: prod
  name: 'github-environment-production'
  properties: {
    issuer: issuer
    subject: '${repoSubject}:environment:production'
    audiences: audiences
  }
}

// Federated credentials on one identity must be written one at a time.
resource ciFedPr 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  parent: ci
  name: 'github-pull-request'
  properties: {
    issuer: issuer
    subject: '${repoSubject}:pull_request'
    audiences: audiences
  }
}

resource ciFedStaging 'Microsoft.ManagedIdentity/userAssignedIdentities/federatedIdentityCredentials@2023-01-31' = {
  parent: ci
  name: 'github-environment-staging'
  properties: {
    issuer: issuer
    subject: '${repoSubject}:environment:staging'
    audiences: audiences
  }
  dependsOn: [ciFedPr]
}

output prodPrincipalId string = prod.properties.principalId
output prodClientId string = prod.properties.clientId
output ciPrincipalId string = ci.properties.principalId
output ciClientId string = ci.properties.clientId
