<#
.SYNOPSIS
    Focus Forge - PostgreSQL Database Restore Script (PowerShell)
.DESCRIPTION
    Restores a SQL dump into the PostgreSQL container.
#>
[CmdletBinding()]
param (
    [Parameter(Mandatory = $true)]
    [string]$BackupFile,
    [string]$ContainerName = $env:DB_CONTAINER,
    [string]$DbUser = $env:POSTGRES_USER,
    [string]$DbName = $env:POSTGRES_DB
)

if (-not $ContainerName) { $ContainerName = "focus-forge-postgres" }
if (-not $DbUser) { $DbUser = "postgres" }
if (-not $DbName) { $DbName = "focus_forge" }

if (-not (Test-Path $BackupFile)) {
    Write-Error "[restore] ERROR: Backup file '$BackupFile' was not found."
    exit 1
}

$containerCheck = docker ps --format '{{.Names}}' | Where-Object { $_ -eq $ContainerName }
if (-not $containerCheck) {
    Write-Error "[restore] ERROR: Target container '$ContainerName' is not running."
    exit 1
}

Write-Host "[restore] Restoring database '$DbName' on container '$ContainerName' from '$BackupFile'..."

Get-Content -Path $BackupFile -Raw | docker exec -i $ContainerName psql -U $DbUser -d $DbName

if ($LASTEXITCODE -eq 0) {
    Write-Host "[restore] SUCCESS: Database restored successfully."
} else {
    Write-Error "[restore] ERROR: Restore process returned non-zero exit code: $LASTEXITCODE"
    exit $LASTEXITCODE
}
