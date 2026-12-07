<#
.SYNOPSIS
    Lance Knit en mode developpement avec rechargement automatique (Watch Mode).

.DESCRIPTION
    Delegue a scripts/dev.mjs pour demarrer l'environnement local avec watcher complet :
    - desktop (defaut) : Tauri v2 + Vite HMR + surveillance Rust (src-tauri et knit-core)
    - web : Vite HMR sur http://localhost:5173
    - test : execution continue des tests Rust et TypeScript a chaque sauvegarde

.PARAMETER Mode
    'desktop' (defaut), 'web' ou 'test'

.EXAMPLE
    .\dev.ps1
    .\dev.ps1 -Mode web
    .\dev.ps1 -Mode test
#>

param(
    [ValidateSet('desktop', 'web', 'test')]
    [string]$Mode = 'desktop'
)

$ErrorActionPreference = "Stop"

if (-not (Get-Command "node" -ErrorAction SilentlyContinue)) {
    Write-Error "node n'est pas installe ou n'est pas dans le PATH."
    exit 1
}

$DevScript = Join-Path $PSScriptRoot "scripts\dev.mjs"
& node $DevScript --mode $Mode
exit $LASTEXITCODE
