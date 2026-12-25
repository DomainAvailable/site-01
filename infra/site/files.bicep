// Private file sharing by signed link. Production only.
// Each recipient gets a private container, created by scripts/shared-files.ps1, never here:
// this repository is public, and recipient names and links must stay out of it.

param siteName string
param stage string
param location string

@description('Globally unique. It appears in every link.')
@minLength(3)
@maxLength(24)
param storageAccountName string

@description('Days to keep the record of opened links.')
param logRetentionDays int = 90

var tags = {
  site: siteName
  stage: stage
  managedBy: 'bicep'
}

resource account 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: storageAccountName
  location: location
  tags: tags
  kind: 'StorageV2'
  sku: {
    name: 'Standard_LRS'
  }
  properties: {
    accessTier: 'Hot'
    // No anonymous access, whatever a container asks for.
    allowBlobPublicAccess: false
    // Links that last longer than 7 days and can be revoked one by one need the account key.
    allowSharedKeyAccess: true
    allowCrossTenantReplication: false
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    publicNetworkAccess: 'Enabled'
  }
}

resource blobs 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' = {
  parent: account
  name: 'default'
  properties: {
    deleteRetentionPolicy: {
      enabled: true
      days: 7
    }
    containerDeleteRetentionPolicy: {
      enabled: true
      days: 7
    }
  }
}

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'log-files-${siteName}-${stage}'
  location: location
  tags: tags
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: logRetentionDays
    workspaceCapping: {
      dailyQuotaGb: 1
    }
  }
}

resource readLog 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  scope: blobs
  name: 'opened-links'
  properties: {
    workspaceId: logs.id
    logs: [
      {
        category: 'StorageRead'
        enabled: true
      }
    ]
  }
}

output storageAccountName string = account.name
