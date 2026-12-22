targetScope = 'subscription'

@description('Azure region for all regional Sudoku Fun resources.')
param location string = 'eastus2'

@description('Dedicated resource group for Sudoku Fun.')
param resourceGroupName string = 'rg-sudokufun-prod'

@description('Deployment environment tag.')
param environmentName string = 'prod'

@description('Custom domain used to derive a globally unique Static Web App name.')
param customDomain string

var resourceToken = uniqueString(subscription().subscriptionId, customDomain)
var staticWebAppName = 'swa-sudokufun-${environmentName}-${resourceToken}'
var commonTags = {
  application: 'sudokufun'
  environment: environmentName
  managedBy: 'bicep'
}

resource resourceGroup 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: resourceGroupName
  location: location
  tags: commonTags
}

module staticWebApp './modules/static-web-app.bicep' = {
  name: 'deploy-sudokufun-static-web-app'
  scope: resourceGroup
  params: {
    location: location
    name: staticWebAppName
    tags: commonTags
  }
}

output resourceGroupName string = resourceGroup.name
output staticWebAppId string = staticWebApp.outputs.id
output staticWebAppName string = staticWebApp.outputs.name
output defaultHostname string = staticWebApp.outputs.defaultHostname