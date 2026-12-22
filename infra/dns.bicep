targetScope = 'subscription'

@description('Subscription containing the existing Azure DNS zone.')
param dnsZoneSubscriptionId string = subscription().subscriptionId

@description('Resource group containing the existing Azure DNS zone.')
param dnsZoneResourceGroupName string

@description('Existing Azure DNS zone name.')
param dnsZoneName string

@description('Relative DNS record name of the custom domain within the zone.')
param recordName string = 'sudoku'

@description('Dedicated Azure Static Web App default hostname.')
param canonicalName string

module dnsRecord './modules/dns-cname.bicep' = {
  name: 'deploy-sudokufun-dns-record'
  scope: resourceGroup(dnsZoneSubscriptionId, dnsZoneResourceGroupName)
  params: {
    canonicalName: canonicalName
    recordName: recordName
    zoneName: dnsZoneName
  }
}

output fqdn string = dnsRecord.outputs.fqdn
output target string = dnsRecord.outputs.target