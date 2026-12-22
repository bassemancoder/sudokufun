[CmdletBinding()]
param(
    [string]$SubscriptionId,

    [string]$Location = 'eastus2',
    [string]$ResourceGroupName = 'rg-sudokufun-prod',
    [string]$EnvironmentName = 'prod',
    [string]$CustomDomain,
    [string]$DnsZoneName,
    [string]$DnsZoneResourceGroupName,
    [string]$DnsZoneSubscriptionId,

    [switch]$ReplaceDnsRecord,
    [switch]$SkipInstall,
    [switch]$SkipTests,
    [switch]$SkipWhatIf,
    [switch]$WhatIfOnly
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

$ExpectedLocation = 'eastus2'
$RepositoryRoot = Split-Path -Parent $PSScriptRoot
$MainTemplate = Join-Path $RepositoryRoot 'infra/main.bicep'
$DnsTemplate = Join-Path $RepositoryRoot 'infra/dns.bicep'
$LocalTargetFile = Join-Path $RepositoryRoot 'infra/deploy.local.json'
$DistPath = Join-Path $RepositoryRoot 'dist'
$DeploymentName = 'sudokufun-infrastructure'
$DnsDeploymentName = 'sudokufun-dns'

# Values identifying one operator's Azure estate stay out of source control; explicit parameters win over the file.
$localTarget = if (Test-Path $LocalTargetFile) {
    Get-Content -Path $LocalTargetFile -Raw | ConvertFrom-Json -AsHashtable
} else {
    @{}
}
if (-not $SubscriptionId) { $SubscriptionId = $localTarget['subscriptionId'] }
if (-not $CustomDomain) { $CustomDomain = $localTarget['customDomain'] }
if (-not $DnsZoneName) { $DnsZoneName = $localTarget['dnsZoneName'] }
if (-not $DnsZoneResourceGroupName) { $DnsZoneResourceGroupName = $localTarget['dnsZoneResourceGroupName'] }
if (-not $DnsZoneSubscriptionId) { $DnsZoneSubscriptionId = $localTarget['dnsZoneSubscriptionId'] }
if (-not $DnsZoneSubscriptionId) { $DnsZoneSubscriptionId = $SubscriptionId }

foreach ($setting in @('SubscriptionId', 'CustomDomain', 'DnsZoneName', 'DnsZoneResourceGroupName')) {
    if ([string]::IsNullOrWhiteSpace((Get-Variable -Name $setting -ValueOnly))) {
        throw "Missing deployment setting '$setting'. Copy infra/deploy.local.example.json to infra/deploy.local.json and fill it in, or pass -$setting."
    }
}

$zoneSuffix = ".$DnsZoneName"
if ($CustomDomain.Length -le $zoneSuffix.Length -or -not $CustomDomain.EndsWith($zoneSuffix, [StringComparison]::OrdinalIgnoreCase)) {
    throw "Custom domain '$CustomDomain' must be a subdomain of the DNS zone '$DnsZoneName'."
}
$DnsRecordName = $CustomDomain.Substring(0, $CustomDomain.Length - $zoneSuffix.Length)

function Assert-Command {
    param([Parameter(Mandatory = $true)][string]$Name)

    if ($null -eq (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "Required command '$Name' was not found on PATH."
    }
}

function Assert-NoActiveProjectTooling {
    if ([Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT) { return }

    $nodeModulesPath = (Join-Path $RepositoryRoot 'node_modules').TrimEnd('\') + '\'
    try {
        $activeProcesses = @(Get-CimInstance Win32_Process -ErrorAction Stop | Where-Object {
            if ([string]::IsNullOrWhiteSpace($_.CommandLine)) { return $false }
            $commandLine = $_.CommandLine.Replace('/', '\')
            return $commandLine.IndexOf($nodeModulesPath, [StringComparison]::OrdinalIgnoreCase) -ge 0
        })
    } catch {
        Write-Warning "Could not check for processes using this project's node_modules directory: $($_.Exception.Message)"
        return
    }

    if ($activeProcesses.Count -eq 0) { return }

    $processSummary = ($activeProcesses | ForEach-Object {
        "PID $($_.ProcessId) ($($_.Name))"
    }) -join ', '
    throw "npm ci cannot replace node_modules while project tooling is running: $processSummary. Stop the active dev server or catalog generator, then retry. If node_modules already matches package-lock.json, rerun with -SkipInstall."
}

function Invoke-Native {
    param(
        [Parameter(Mandatory = $true)][string]$FilePath,
        [Parameter(Mandatory = $true)][string[]]$ArgumentList,
        [switch]$Capture
    )

    if ($Capture) {
        $output = & $FilePath @ArgumentList
        if ($LASTEXITCODE -ne 0) {
            throw "Command failed with exit code ${LASTEXITCODE}: $FilePath $($ArgumentList -join ' ')"
        }
        return ($output -join [Environment]::NewLine)
    }

    & $FilePath @ArgumentList
    if ($LASTEXITCODE -ne 0) {
        throw "Command failed with exit code ${LASTEXITCODE}: $FilePath $($ArgumentList -join ' ')"
    }
}

function Invoke-AzJson {
    param([Parameter(Mandatory = $true)][string[]]$ArgumentList)

    $json = Invoke-Native -FilePath 'az' -ArgumentList ($ArgumentList + @('--only-show-errors', '--output', 'json')) -Capture
    if ([string]::IsNullOrWhiteSpace($json)) { return $null }
    return $json | ConvertFrom-Json
}

function Try-AzText {
    param([Parameter(Mandatory = $true)][string[]]$ArgumentList)

    $previousPreference = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        $output = & az @ArgumentList --only-show-errors --output tsv 2>$null
        if ($LASTEXITCODE -ne 0) { return $null }
        return ($output -join [Environment]::NewLine).Trim()
    } finally {
        $ErrorActionPreference = $previousPreference
    }
}

function Normalize-Location {
    param([Parameter(Mandatory = $true)][string]$Value)

    return ($Value -replace '[^a-zA-Z0-9]', '').ToLowerInvariant()
}

function Ensure-ProviderRegistration {
    param([Parameter(Mandatory = $true)][string]$Namespace)

    $state = Try-AzText -ArgumentList @('provider', 'show', '--namespace', $Namespace, '--query', 'registrationState')
    if ($state -eq 'Registered') { return }
    Write-Host "Registering Azure provider $Namespace..."
    Invoke-Native -FilePath 'az' -ArgumentList @('provider', 'register', '--namespace', $Namespace, '--wait', '--only-show-errors')
}

function Assert-StaticWebAppLocation {
    $provider = Invoke-AzJson -ArgumentList @('provider', 'show', '--namespace', 'Microsoft.Web')
    $resourceType = @($provider.resourceTypes | Where-Object { $_.resourceType -eq 'staticSites' }) | Select-Object -First 1
    if ($null -eq $resourceType) {
        throw 'Microsoft.Web provider metadata does not expose the staticSites resource type.'
    }
    $locations = @($resourceType.locations)
    $isSupported = $locations | Where-Object {
        (Normalize-Location $_) -eq (Normalize-Location $ExpectedLocation)
    }
    if ($null -eq $isSupported) {
        throw "Azure Static Web Apps is not available in East US 2 for this subscription. Supported locations: $($locations -join ', ')"
    }
}

function Get-DedicatedStaticWebApp {
    $resourceGroup = Try-AzText -ArgumentList @('group', 'show', '--name', $ResourceGroupName, '--query', 'name')
    if ([string]::IsNullOrWhiteSpace($resourceGroup)) { return $null }

    $apps = @(Invoke-AzJson -ArgumentList @(
        'staticwebapp', 'list',
        '--resource-group', $ResourceGroupName,
        '--query', "[?tags.application=='sudokufun']"
    ))
    if ($apps.Count -gt 1) {
        throw "More than one dedicated Sudoku Fun Static Web App exists in $ResourceGroupName. Resolve the ambiguity before deployment."
    }
    return $apps | Select-Object -First 1
}

function Get-ExistingCnameTarget {
    return Try-AzText -ArgumentList @(
        'network', 'dns', 'record-set', 'cname', 'show',
        '--subscription', $DnsZoneSubscriptionId,
        '--resource-group', $DnsZoneResourceGroupName,
        '--zone-name', $DnsZoneName,
        '--name', $DnsRecordName,
        '--query', 'CNAMERecord.cname'
    )
}

function Wait-ForCname {
    param(
        [Parameter(Mandatory = $true)][string]$HostName,
        [Parameter(Mandatory = $true)][string]$ExpectedTarget,
        [int]$MaximumAttempts = 60
    )

    for ($attempt = 1; $attempt -le $MaximumAttempts; $attempt += 1) {
        try {
            $answer = Resolve-DnsName -Name $HostName -Type CNAME -DnsOnly -ErrorAction Stop |
                Where-Object { $_.Type -eq 'CNAME' } |
                Select-Object -First 1
            if ($null -ne $answer -and $answer.NameHost.TrimEnd('.') -ieq $ExpectedTarget.TrimEnd('.')) {
                return
            }
        } catch {
            # DNS propagation is expected to be eventually consistent.
        }
        if ($attempt -lt $MaximumAttempts) { Start-Sleep -Seconds 10 }
    }
    throw "$HostName did not resolve to $ExpectedTarget before the DNS timeout."
}

function Wait-ForCustomDomain {
    param(
        [Parameter(Mandatory = $true)][string]$StaticWebAppName,
        [int]$MaximumAttempts = 60
    )

    for ($attempt = 1; $attempt -le $MaximumAttempts; $attempt += 1) {
        $status = Try-AzText -ArgumentList @(
            'staticwebapp', 'hostname', 'show',
            '--name', $StaticWebAppName,
            '--resource-group', $ResourceGroupName,
            '--hostname', $CustomDomain,
            '--query', 'status'
        )
        if ($status -eq 'Ready') { return }
        if ($status -in @('Failed', 'Unhealthy')) {
            throw "Custom domain validation failed with status '$status'."
        }
        if ($attempt -lt $MaximumAttempts) { Start-Sleep -Seconds 10 }
    }
    throw "Custom domain $CustomDomain was not ready before the validation timeout."
}

function Wait-ForHttpEndpoint {
    param(
        [Parameter(Mandatory = $true)][string]$Uri,
        [string]$ExpectedContentPattern,
        [int]$MaximumAttempts = 60
    )

    for ($attempt = 1; $attempt -le $MaximumAttempts; $attempt += 1) {
        try {
            $response = Invoke-WebRequest -Uri $Uri -UseBasicParsing -TimeoutSec 20
            $hasExpectedContent = [string]::IsNullOrWhiteSpace($ExpectedContentPattern) -or
                $response.Content -match $ExpectedContentPattern
            if ($response.StatusCode -eq 200 -and $hasExpectedContent) { return $response }
        } catch {
            # Deployment and managed certificate activation are eventually consistent.
        }
        if ($attempt -lt $MaximumAttempts) { Start-Sleep -Seconds 10 }
    }
    if ([string]::IsNullOrWhiteSpace($ExpectedContentPattern)) {
        throw "$Uri did not return HTTP 200 before the endpoint timeout."
    }
    throw "$Uri did not return HTTP 200 with the expected application content before the endpoint timeout."
}

Push-Location $RepositoryRoot
try {
    if ((Normalize-Location $Location) -ne (Normalize-Location $ExpectedLocation)) {
        throw "The dedicated Static Web App must use East US 2. Received '$Location'."
    }

    foreach ($command in @('az', 'node', 'npm', 'npx')) { Assert-Command $command }
    if (-not $SkipInstall) { Assert-NoActiveProjectTooling }
    Invoke-Native -FilePath 'az' -ArgumentList @('bicep', 'version', '--only-show-errors') | Out-Null

    $account = Invoke-AzJson -ArgumentList @('account', 'show')
    if ($null -eq $account) { throw 'Azure CLI is not authenticated. Run az login first.' }
    Invoke-Native -FilePath 'az' -ArgumentList @('account', 'set', '--subscription', $SubscriptionId, '--only-show-errors')
    $account = Invoke-AzJson -ArgumentList @('account', 'show')
    Write-Host "Azure subscription: $($account.name)"
    Write-Host "Static Web App region: East US 2"

    if (-not $WhatIfOnly) {
        Ensure-ProviderRegistration 'Microsoft.Web'
        Ensure-ProviderRegistration 'Microsoft.Network'
    }
    Assert-StaticWebAppLocation

    $dnsZone = Invoke-AzJson -ArgumentList @(
        'network', 'dns', 'zone', 'show',
        '--subscription', $DnsZoneSubscriptionId,
        '--resource-group', $DnsZoneResourceGroupName,
        '--name', $DnsZoneName
    )
    if ($null -eq $dnsZone) {
        throw "Azure DNS zone $DnsZoneName was not found in $DnsZoneResourceGroupName."
    }

    $existingApp = Get-DedicatedStaticWebApp
    $existingCname = Get-ExistingCnameTarget
    if (-not [string]::IsNullOrWhiteSpace($existingCname)) {
        $expectedExistingTarget = if ($null -eq $existingApp) { $null } else { $existingApp.defaultHostname }
        if ($existingCname -ine $expectedExistingTarget -and -not $ReplaceDnsRecord) {
            throw "The $DnsRecordName CNAME already targets '$existingCname'. Re-run with -ReplaceDnsRecord only after confirming it is safe to replace."
        }
    }

    if ($WhatIfOnly) {
        if (-not $SkipWhatIf) {
            Invoke-Native -FilePath 'az' -ArgumentList @(
                'deployment', 'sub', 'what-if',
                '--name', $DeploymentName,
                '--location', $Location,
                '--template-file', $MainTemplate,
                '--parameters', "location=$Location", "resourceGroupName=$ResourceGroupName", "environmentName=$EnvironmentName", "customDomain=$CustomDomain",
                '--result-format', 'ResourceIdOnly',
                '--only-show-errors'
            )
        }
        Write-Host 'What-if completed. No resources or content were changed.'
        return
    }

    if (-not $SkipWhatIf) {
        Invoke-Native -FilePath 'az' -ArgumentList @(
            'deployment', 'sub', 'what-if',
            '--name', $DeploymentName,
            '--location', $Location,
            '--template-file', $MainTemplate,
            '--parameters', "location=$Location", "resourceGroupName=$ResourceGroupName", "environmentName=$EnvironmentName", "customDomain=$CustomDomain",
            '--result-format', 'ResourceIdOnly',
            '--only-show-errors'
        )
    }

    $deployment = Invoke-AzJson -ArgumentList @(
        'deployment', 'sub', 'create',
        '--name', $DeploymentName,
        '--location', $Location,
        '--template-file', $MainTemplate,
        '--parameters', "location=$Location", "resourceGroupName=$ResourceGroupName", "environmentName=$EnvironmentName", "customDomain=$CustomDomain",
        '--query', 'properties.outputs'
    )
    $staticWebAppName = $deployment.staticWebAppName.value
    $defaultHostname = $deployment.defaultHostname.value

    $existingCname = Get-ExistingCnameTarget
    if (-not [string]::IsNullOrWhiteSpace($existingCname) -and $existingCname -ine $defaultHostname -and -not $ReplaceDnsRecord) {
        throw "The $DnsRecordName CNAME targets '$existingCname', not the dedicated app '$defaultHostname'."
    }

    Invoke-Native -FilePath 'az' -ArgumentList @(
        'deployment', 'sub', 'create',
        '--name', $DnsDeploymentName,
        '--location', $Location,
        '--template-file', $DnsTemplate,
        '--parameters', "dnsZoneSubscriptionId=$DnsZoneSubscriptionId", "dnsZoneResourceGroupName=$DnsZoneResourceGroupName", "dnsZoneName=$DnsZoneName", "recordName=$DnsRecordName", "canonicalName=$defaultHostname",
        '--only-show-errors',
        '--output', 'none'
    )

    Write-Host "Waiting for $CustomDomain to resolve to $defaultHostname..."
    Wait-ForCname -HostName $CustomDomain -ExpectedTarget $defaultHostname

    $boundDomains = @(Invoke-AzJson -ArgumentList @(
        'staticwebapp', 'hostname', 'list',
        '--name', $staticWebAppName,
        '--resource-group', $ResourceGroupName
    ))
    if (-not ($boundDomains | Where-Object { $_.domainName -ieq $CustomDomain })) {
        Invoke-Native -FilePath 'az' -ArgumentList @(
            'staticwebapp', 'hostname', 'set',
            '--name', $staticWebAppName,
            '--resource-group', $ResourceGroupName,
            '--hostname', $CustomDomain,
            '--validation-method', 'cname-delegation',
            '--no-wait',
            '--only-show-errors'
        )
    }
    Wait-ForCustomDomain -StaticWebAppName $staticWebAppName

    if (-not $SkipInstall) { Invoke-Native -FilePath 'npm' -ArgumentList @('ci') }
    if (-not $SkipTests) {
        Invoke-Native -FilePath 'npm' -ArgumentList @('test')
        Invoke-Native -FilePath 'npm' -ArgumentList @('run', 'catalog:validate')
    }

    $previousBasePath = $env:VITE_BASE_PATH
    try {
        $env:VITE_BASE_PATH = '/'
        Invoke-Native -FilePath 'npm' -ArgumentList @('run', 'build')
    } finally {
        $env:VITE_BASE_PATH = $previousBasePath
    }

    foreach ($relativePath in @('index.html', 'staticwebapp.config.json', 'manifest.webmanifest', 'catalog/manifest.json')) {
        if (-not (Test-Path (Join-Path $DistPath $relativePath))) {
            throw "Build output is missing $relativePath."
        }
    }

    $deploymentToken = Try-AzText -ArgumentList @(
        'staticwebapp', 'secrets', 'list',
        '--name', $staticWebAppName,
        '--resource-group', $ResourceGroupName,
        '--query', 'properties.apiKey'
    )
    if ([string]::IsNullOrWhiteSpace($deploymentToken)) {
        throw 'Azure did not return a deployment token for the dedicated Static Web App.'
    }
    $previousToken = $env:SWA_CLI_DEPLOYMENT_TOKEN
    try {
        $env:SWA_CLI_DEPLOYMENT_TOKEN = $deploymentToken
        Invoke-Native -FilePath 'npx' -ArgumentList @('--no-install', 'swa', 'deploy', './dist', '--env', 'production')
    } finally {
        $env:SWA_CLI_DEPLOYMENT_TOKEN = $previousToken
        $deploymentToken = $null
    }

    $defaultUrl = "https://$defaultHostname/"
    $customUrl = "https://$CustomDomain/"
    $applicationTitlePattern = '<title>\s*Sudoku Fun\s*</title>'
    Wait-ForHttpEndpoint -Uri $defaultUrl -ExpectedContentPattern $applicationTitlePattern | Out-Null
    Wait-ForHttpEndpoint -Uri $customUrl -ExpectedContentPattern $applicationTitlePattern | Out-Null
    $manifestResponse = Wait-ForHttpEndpoint -Uri "${customUrl}catalog/manifest.json" -ExpectedContentPattern '"catalogId"'
    $manifest = $manifestResponse.Content | ConvertFrom-Json
    if (@($manifest.counts.psobject.Properties).Count -ne 7) {
        throw 'The deployed catalog manifest does not contain all seven difficulty tiers.'
    }
    Wait-ForHttpEndpoint -Uri "${customUrl}manifest.webmanifest" | Out-Null

    Write-Host ''
    Write-Host 'Sudoku Fun Azure deployment completed.'
    Write-Host "Resource group: $ResourceGroupName"
    Write-Host "Static Web App: $staticWebAppName"
    Write-Host "Default URL: $defaultUrl"
    Write-Host "Custom URL: $customUrl"
} finally {
    Pop-Location
}