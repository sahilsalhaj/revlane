Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

Write-Host "Backend tests"
Push-Location apps/api
python -m pytest
Pop-Location

Write-Host "Frontend typecheck and tests"
Push-Location apps/web
npm run typecheck
npm run test
npm run build
Pop-Location
