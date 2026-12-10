using 'main.bicep'

param siteName = 'stabyl'
param location = 'eastus2'
param githubOwner = 'DomainAvailable'
param githubRepo = 'site-01'
// IDs from: gh api repos/DomainAvailable/site-01 --jq '.owner.id, .id'
param githubOwnerId = '367511028'
param githubRepoId = '1491660176'
