<#
.SYNOPSIS
    Focus Forge - PostgreSQL Database Backup Script (PowerShell)
.DESCRIPTION
    Dumps and compresses PostgreSQL database from the Focus Forge container.
#>
[CmdletBinding()]
param (
    [string]$BackupDir = "./backups",
    [string]$ContainerName = $env:DB_CONTAINER,
    [string]$DbUser = $env:POSTGRES_USER,
    [string]$DbName = $env:POSTGRES_DB,
    [int]$RetentionDays = 7
)

if (-not $ContainerName) { $ContainerName = "focus-forge-postgres" }
if (-not $DbUser) { $DbUser = "postgres" }
if (-not $DbName) { $DbName = "focus_forge" }

$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$targetDir = Resolve-Path -Path $BackupDir -ErrorAction SilentlyContinue
if (-not $targetDir) {
    New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
    $targetDir = Resolve-Path -Path $BackupDir
}

$backupFile = Join-Path $targetDir "${DbName}_${timestamp}.sql"

Write-Host "[backup] Starting database backup for '$DbName' from container '$ContainerName'..."

$containerCheck = docker ps --format '{{.Names}}' | Where-Object { $_ -eq $ContainerName }
if (-not $containerCheck) {
    Write-Error "[backup] Container '$ContainerName' is not running."
    exit 1
}

# Execute pg_dump inside container and write to file
docker exec $ContainerName pg_dump -U $DbUser -d $DbName --clean --if-exists | Out-File -FilePath $backupFile -Encoding utf8

if ((Test-Path $backupFile) -and ((Get-Item $backupFile).Length -gt 0)) {
    $bytes = (Get-Item $backupFile).Length
    Write-Host "[backup] SUCCESS: Backup completed: $backupFile ($([math]::Round($bytes / 1KB, 2)) KB)"
} else {
    Write-Error "[backup] Backup file was not created or is empty."
    exit 1
}

# Optional retention pruning
$cutoff = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem -Path $targetDir -Filter "${DbName}_*.sql" | Where-Object { $_.LastWriteTime -lt $cutoff } | Remove-Item -Force
Write-Host "[backup] Backup routine finished."
