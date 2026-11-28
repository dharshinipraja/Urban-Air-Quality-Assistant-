$ErrorActionPreference = 'Stop'

# Ensure isolated wrangler directory exists
if (-not (Test-Path ./.wrangler_isolated)) { mkdir ./.wrangler_isolated }

# Export all home‑related environment variables for this process
$env:WRANGLER_HOME   = (Resolve-Path ./.wrangler_isolated).Path
$env:USERPROFILE     = $env:WRANGLER_HOME
$env:HOME            = $env:WRANGLER_HOME
$env:XDG_CONFIG_HOME = $env:WRANGLER_HOME

# Start the dev server (this process inherits the env vars above)
npx wrangler dev --port 8787
