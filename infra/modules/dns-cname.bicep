targetScope = 'resourceGroup'

@description('Existing Azure DNS zone name.')
param zoneName string

@description('Relative CNAME record name.')
param recordName string

@description('Canonical target hostname, without a protocol.')
param canonicalName string

@description('DNS record TTL in seconds.')
param ttl int = 300

resource dnsZone 'Microsoft.Network/dnsZones@2018-05-01' existing = {
  name: zoneName
}

resource cnameRecord 'Microsoft.Network/dnsZones/CNAME@2018-05-01' = {
  parent: dnsZone
  name: recordName
  properties: {
    TTL: ttl
    CNAMERecord: {
      cname: canonicalName
    }
  }
}

output fqdn string = '${recordName}.${zoneName}'
output target string = cnameRecord.properties.CNAMERecord.cname