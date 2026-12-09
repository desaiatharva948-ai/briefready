# BriefReady live smoke test
# Usage (from the repo root):
#   .\scripts\smoke.ps1 -Base https://YOUR-SERVICE.onrender.com
param([string]$Base = "")

if (-not $Base) {
  Write-Host "Usage: .\scripts\smoke.ps1 -Base https://your-service.onrender.com"
  exit 1
}
$Base = $Base.TrimEnd("/")
$script:fails = 0

function Check([string]$name, [bool]$ok, [string]$detail = "") {
  if ($ok) { Write-Host "PASS  $name" -ForegroundColor Green }
  else { Write-Host "FAIL  $name $detail" -ForegroundColor Red; $script:fails++ }
}

function Post([string]$body) {
  try {
    $r = Invoke-RestMethod -Uri "$Base/api/analyze" -Method Post -ContentType "application/json" -Body $body -TimeoutSec 90
    return @{ Status = 200; Data = $r }
  } catch {
    $code = 0
    if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
    return @{ Status = $code; Data = $null }
  }
}

Write-Host "Smoke test against $Base"
Write-Host "(The first request can take up to a minute if the server was asleep.)`n"

# 1. Health
try {
  $h = Invoke-RestMethod -Uri "$Base/api/health" -TimeoutSec 90
  Check "GET /api/health returns ok" ($h.ok -eq $true)
} catch {
  Check "GET /api/health returns ok" $false $_.Exception.Message
}

# 2. The React app is served
try {
  $page = Invoke-WebRequest -Uri $Base -UseBasicParsing -TimeoutSec 90
  Check "Home page loads and contains BriefReady" ($page.StatusCode -eq 200 -and $page.Content -match "BriefReady")
} catch {
  Check "Home page loads and contains BriefReady" $false $_.Exception.Message
}

# 3. Full analysis of the demo request
$text = "Build a modern website quickly."
$res = Post (@{ requestText = $text } | ConvertTo-Json)
Check "POST /api/analyze returns 200" ($res.Status -eq 200) "(status $($res.Status))"

if ($res.Data) {
  $d = $res.Data
  Check "AI is working (mode is full, not rules_only)" ($d.mode -eq "full") "(mode was $($d.mode): check GEMINI_API_KEY / GEMINI_MODEL on Render, or the free quota)"
  Check "All 15 categories are covered" (@($d.items).Count -ge 15)
  Check "Brief has 15 rows" (@($d.brief).Count -eq 15)
  Check "Questions are returned" (@($d.questions).Count -gt 0)

  $badQuotes = 0
  foreach ($i in @($d.items)) {
    if ($null -ne $i.quote) {
      $slice = $d.originalText.Substring($i.quoteStart, $i.quoteEnd - $i.quoteStart)
      if ($slice -cne $i.quote) { $badQuotes++ }
    }
  }
  Check "Every quote is an exact slice of the original text" ($badQuotes -eq 0) "($badQuotes bad quotes)"

  $missingWithQuote = @($d.items | Where-Object { $_.status -eq "missing" -and $null -ne $_.quote }).Count
  Check "Missing items carry no quote" ($missingWithQuote -eq 0)

  $briefFilled = @($d.brief | Where-Object { $null -ne $_.value -and $_.value -ne "" }).Count
  Check "Brief only has details that were confirmed" ($briefFilled -le @($d.items | Where-Object { $_.status -eq "confirmed" }).Count)
}

# 4. Input validation
$empty = Post (@{ requestText = "   " } | ConvertTo-Json)
Check "Empty text is rejected with 400" ($empty.Status -eq 400) "(status $($empty.Status))"

$long = Post (@{ requestText = ("a" * 4001) } | ConvertTo-Json)
Check "Text over 4000 characters is rejected with 400" ($long.Status -eq 400) "(status $($long.Status))"

# 5. Unknown API route
try {
  Invoke-RestMethod -Uri "$Base/api/nope" -TimeoutSec 30 | Out-Null
  Check "Unknown API route returns 404" $false
} catch {
  $code = 0
  if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
  Check "Unknown API route returns 404" ($code -eq 404) "(status $code)"
}

Write-Host ""
if ($script:fails -eq 0) {
  Write-Host "All checks passed." -ForegroundColor Green
  exit 0
} else {
  Write-Host "$($script:fails) check(s) failed." -ForegroundColor Red
  exit 1
}
