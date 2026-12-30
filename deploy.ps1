# Builds the game and publishes it to GitHub Pages (the gh-pages branch).
# Usage: npm run deploy
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot

npm run build
if ($LASTEXITCODE) { throw 'Build failed' }

$remote = git remote get-url origin
$name = git config user.name
$email = git config user.email
$source = git rev-parse --short HEAD

Push-Location dist
try {
  if (Test-Path .git) { Remove-Item -Recurse -Force .git }
  git init -q -b gh-pages
  git config user.name $name
  git config user.email $email
  git add -A
  git commit -q -m "Publish game build from $source"
  # gh-pages only ever holds the latest build, so it is replaced each time.
  git push -f $remote gh-pages
  if ($LASTEXITCODE) { throw 'Upload failed' }
} finally {
  Pop-Location
}
Write-Host ''
Write-Host 'Published! Play at: https://amo-said.github.io/pocket-rockets/ (can take a minute to update)'
