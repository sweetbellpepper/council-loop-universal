<#
.SYNOPSIS
  Install or update council-loop-universal into Google Antigravity (~/.gemini/config/plugins/council-loop-universal).
  For WorkBuddy / Claude Code / Codex / Cursor, run `node scripts/export-skill.mjs`.
#>
[CmdletBinding()]
param(
  [string]$SourceDir = "",
  [string]$TargetDir = ""
)

$ErrorActionPreference = "Stop"

$scriptDir = if ($PSScriptRoot) { $PSScriptRoot } else { Split-Path -Parent $MyInvocation.MyCommand.Path }
if (-not $SourceDir) {
  $SourceDir = Split-Path -Parent $scriptDir
}
if (-not $TargetDir) {
  $TargetDir = Join-Path $env:USERPROFILE ".gemini\config\plugins\council-loop-universal"
}

function Resolve-NodeExecutable {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd -and (Test-Path $cmd.Source)) { return $cmd.Source }

  foreach ($scope in @("User", "Machine")) {
    $regPath = [System.Environment]::GetEnvironmentVariable("Path", $scope)
    if ($regPath) {
      foreach ($dir in ($regPath -split ';')) {
        $trimmed = $dir.Trim()
        if ($trimmed) {
          $candidate = Join-Path $trimmed "node.exe"
          if (Test-Path $candidate) { return $candidate }
        }
      }
    }
  }

  $fallbacks = @(
    (Join-Path $env:ProgramFiles "nodejs\node.exe"),
    (Join-Path $env:LOCALAPPDATA "Programs\nodejs\node.exe"),
    (Join-Path $env:APPDATA "Antigravity\bin\agy-node.cmd")
  )
  foreach ($fb in $fallbacks) {
    if ($fb -and (Test-Path $fb)) { return $fb }
  }

  throw "Could not locate Node.js (>= 20). Install Node.js or ensure node.exe is on your PATH."
}

$nodeExe = Resolve-NodeExecutable
$installer = Join-Path $scriptDir "install.mjs"

& $nodeExe $installer $SourceDir $TargetDir
if ($LASTEXITCODE -ne 0) {
  throw "council-loop-universal installation failed with exit code $LASTEXITCODE."
}
