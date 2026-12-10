// Bootstrap for one website. Run once per site by Matt (subscription Owner).
// Creates the resource groups, the GitHub Actions identities and their role assignments.
// GitHub Actions cannot change anything in this file: its identities hold no rights to assign roles.
//
//   az deployment sub create --location eastus2 \
//     --template-file infra/bootstrap/main.bicep \
//     --parameters infra/bootstrap/stabyl.bicepparam

targetScope = 'subscription'

@description('Short site name used in resource names, for example "stabyl".')
@minLength(2)
@maxLength(20)
param siteName string

@description('Azure region for the resource groups and identities.')
param location string = 'eastus2'

@description('GitHub owner (user or organization) of the site repository.')
param githubOwner string

@description('GitHub repository name.')
param githubRepo string

@description('Numeric ID of the GitHub owner. GitHub puts it in the OIDC subject, so a renamed or re-created owner cannot match.')
param githubOwnerId string

@description('Numeric ID of the GitHub repository.')
param githubRepoId string

var tags = {
  site: siteName
  managedBy: 'bicep'
  repo: '${githubOwner}/${githubRepo}'
}
var repoSubject = 'repo:${githubOwner}@${githubOwnerId}/${githubRepo}@${githubRepoId}'

// Shared custom roles. The same definition is reused by every site (deterministic name).
resource whatIfRole 'Microsoft.Authorization/roleDefinitions@2022-04-01' = {
  name: guid(subscription().id, 'web-deployment-whatif')
  properties: {
    roleName: 'Web Deployment What-If'
    description: 'Validate and preview (what-if) ARM deployments. Cannot deploy.'
    type: 'CustomRole'
    assignableScopes: [subscription().id]
    permissions: [
      {
        actions: [
          'Microsoft.Resources/deployments/validate/action'
          'Microsoft.Resources/deployments/whatIf/action'
        ]
        notActions: []
      }
    ]
  }
}

resource tokenReaderRole 'Microsoft.Authorization/roleDefinitions@2022-04-01' = {
  name: guid(subscription().id, 'web-swa-token-reader')
  properties: {
    roleName: 'Static Web App Deployment Token Reader'
    description: 'Read Static Web Apps and fetch their deployment token.'
    type: 'CustomRole'
    assignableScopes: [subscription().id]
    permissions: [
      {
        actions: [
          'Microsoft.Web/staticSites/read'
          'Microsoft.Web/staticSites/listSecrets/action'
        ]
        notActions: []
      }
    ]
  }
}

resource rgProd 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: 'rg-web-${siteName}-prod'
  location: location
  tags: union(tags, { stage: 'production' })
}

resource rgNonprod 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: 'rg-web-${siteName}-nonprod'
  location: location
  tags: union(tags, { stage: 'nonprod' })
}

module identities 'identities.bicep' = {
  name: 'identities-${siteName}'
  scope: rgProd
  params: {
    siteName: siteName
    location: location
    tags: tags
    repoSubject: repoSubject
  }
}

var readerRoleId = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', 'acdd72a7-3385-48ef-bd42-f606fba81ae7')
var contributorRoleId = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', 'b24988ac-6180-42a0-ab88-20f7382dd24c')

// Production identity: deploys infrastructure and content. Federated only to the GitHub
// "production" environment, which requires Matt's approval.
module prodOnProd 'roleAssignment.bicep' = {
  name: 'ra-prod-contrib-prod-${siteName}'
  scope: rgProd
  params: {
    principalId: identities.outputs.prodPrincipalId
    roleDefinitionId: contributorRoleId
  }
}

module prodOnNonprod 'roleAssignment.bicep' = {
  name: 'ra-prod-contrib-nonprod-${siteName}'
  scope: rgNonprod
  params: {
    principalId: identities.outputs.prodPrincipalId
    roleDefinitionId: contributorRoleId
  }
}

// CI identity: pull requests and staging. Reads both groups, previews deployments,
// fetches the non-production deployment token only.
module ciReaderProd 'roleAssignment.bicep' = {
  name: 'ra-ci-reader-prod-${siteName}'
  scope: rgProd
  params: {
    principalId: identities.outputs.ciPrincipalId
    roleDefinitionId: readerRoleId
  }
}

module ciReaderNonprod 'roleAssignment.bicep' = {
  name: 'ra-ci-reader-nonprod-${siteName}'
  scope: rgNonprod
  params: {
    principalId: identities.outputs.ciPrincipalId
    roleDefinitionId: readerRoleId
  }
}

module ciWhatIfProd 'roleAssignment.bicep' = {
  name: 'ra-ci-whatif-prod-${siteName}'
  scope: rgProd
  params: {
    principalId: identities.outputs.ciPrincipalId
    roleDefinitionId: whatIfRole.id
  }
}

module ciWhatIfNonprod 'roleAssignment.bicep' = {
  name: 'ra-ci-whatif-nonprod-${siteName}'
  scope: rgNonprod
  params: {
    principalId: identities.outputs.ciPrincipalId
    roleDefinitionId: whatIfRole.id
  }
}

module ciTokenNonprod 'roleAssignment.bicep' = {
  name: 'ra-ci-token-nonprod-${siteName}'
  scope: rgNonprod
  params: {
    principalId: identities.outputs.ciPrincipalId
    roleDefinitionId: tokenReaderRole.id
  }
}

// Values to store as GitHub repository variables (identifiers, not secrets).
output AZURE_TENANT_ID string = tenant().tenantId
output AZURE_SUBSCRIPTION_ID string = subscription().subscriptionId
output AZURE_CLIENT_ID_PROD string = identities.outputs.prodClientId
output AZURE_CLIENT_ID_CI string = identities.outputs.ciClientId
output RG_PROD string = rgProd.name
output RG_NONPROD string = rgNonprod.name
