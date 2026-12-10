using 'main.bicep'

param siteName = 'stabyl'
param stage = 'nonprod'
param location = 'eastus2'
// Free allows 3 preview environments: staging plus up to two open pull requests.
// Switch to Standard (10 environments, about USD 9 a month) if that becomes tight.
param sku = 'Free'
param previewEnvironments = true
