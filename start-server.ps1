$Port = 3000
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$DataDir = Join-Path $Root "data"
$CodesFile = Join-Path $DataDir "codes.json"

$script:LiveTyping = @{ value = ""; phase = 1; updatedAt = $null }
$script:ReceivedCodes = New-Object System.Collections.ArrayList

function Ensure-DataDir {
  if (-not (Test-Path $DataDir)) { New-Item -ItemType Directory -Path $DataDir | Out-Null }
}

function Load-Codes {
  Ensure-DataDir
  if (-not (Test-Path $CodesFile)) { return }
  try {
    $json = Get-Content $CodesFile -Raw -Encoding UTF8 | ConvertFrom-Json
    $script:ReceivedCodes.Clear()
    foreach ($item in $json) { [void]$script:ReceivedCodes.Add($item) }
  } catch {}
}

function Save-Codes {
  Ensure-DataDir
  @($script:ReceivedCodes) | ConvertTo-Json -Depth 4 | Set-Content $CodesFile -Encoding UTF8
}

function Send-Json($context, $obj, $code = 200) {
  $json = $obj | ConvertTo-Json -Compress -Depth 6
  $bytes = [Text.Encoding]::UTF8.GetBytes($json)
  $context.Response.StatusCode = $code
  $context.Response.ContentType = "application/json; charset=utf-8"
  $context.Response.ContentLength64 = $bytes.Length
  $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  $context.Response.Close()
}

function Read-Body($context) {
  $reader = New-Object IO.StreamReader($context.Request.InputStream, $context.Request.ContentEncoding)
  $text = $reader.ReadToEnd()
  if ([string]::IsNullOrWhiteSpace($text)) { return @{} }
  return $text | ConvertFrom-Json
}

function Is-ValidCode($code) {
  return ($code -match '^[a-z0-9]{1,8}$')
}

function Add-CodeEntry($code, $status) {
  $entry = [ordered]@{
    id = "$(Get-Date -Format 'yyyyMMddHHmmssfff')-$([guid]::NewGuid().ToString('N').Substring(0,6))"
    code = $code
    time = (Get-Date).ToUniversalTime().ToString("o")
    status = $status
  }
  [void]$script:ReceivedCodes.Insert(0, $entry)
  while ($script:ReceivedCodes.Count -gt 500) { $script:ReceivedCodes.RemoveAt($script:ReceivedCodes.Count - 1) }
  Save-Codes
}

function Get-ContentType($path) {
  switch ([IO.Path]::GetExtension($path).ToLower()) {
    ".html" { "text/html; charset=utf-8" }
    ".css"  { "text/css; charset=utf-8" }
    ".js"   { "application/javascript; charset=utf-8" }
    ".json" { "application/json; charset=utf-8" }
    ".svg"  { "image/svg+xml" }
    ".png"  { "image/png" }
    ".jpg"  { "image/jpeg" }
    ".jpeg" { "image/jpeg" }
    default { "application/octet-stream" }
  }
}

function Serve-File($context, $filePath) {
  if (-not (Test-Path $filePath)) {
    $context.Response.StatusCode = 404
    $context.Response.Close()
    return
  }
  $bytes = [IO.File]::ReadAllBytes($filePath)
  $context.Response.StatusCode = 200
  $context.Response.ContentType = Get-ContentType $filePath
  $context.Response.ContentLength64 = $bytes.Length
  $context.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  $context.Response.Close()
}

Load-Codes

$lanIps = @()
try {
  $lanIps = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop |
    Where-Object { $_.IPAddress -match '^(192\.168\.|10\.)' } |
    Select-Object -ExpandProperty IPAddress -Unique
} catch {}

$listener = New-Object System.Net.HttpListener
[void]$listener.Prefixes.Add("http://127.0.0.1:$Port/")
[void]$listener.Prefixes.Add("http://localhost:$Port/")

foreach ($ip in $lanIps) {
  try { [void]$listener.Prefixes.Add("http://${ip}:$Port/") } catch {}
}

try {
  $listener.Start()
}
catch {
  Write-Host "Intentando solo localhost..." -ForegroundColor Yellow
  $listener = New-Object System.Net.HttpListener
  [void]$listener.Prefixes.Add("http://127.0.0.1:$Port/")
  [void]$listener.Prefixes.Add("http://localhost:$Port/")
  $listener.Start()
  $lanIps = @()
}

Write-Host "Servidor TOEIC: http://localhost:$Port"
if ($lanIps.Count -gt 0) {
  foreach ($ip in $lanIps) {
    Write-Host "Otras maquinas: http://${ip}:$Port/index.html"
    Write-Host "Tu admin:       http://localhost:$Port/admin.html"
  }
} else {
  Write-Host "Login:  http://localhost:$Port/index.html"
  Write-Host "Admin:  http://localhost:$Port/admin.html"
}
Write-Host "Admin:  http://localhost:$Port/admin.html"

while ($listener.IsListening) {
  $context = $listener.GetContext()
  $path = $context.Request.Url.LocalPath
  $method = $context.Request.HttpMethod

  try {
    if ($path -eq "/api/login/typing" -and $method -eq "POST") {
      $body = Read-Body $context
      $value = [string]$body.value
      if ($value.Length -gt 8) { $value = $value.Substring(0, 8) }
      $phase = if ([int]$body.phase -eq 2) { 2 } else { 1 }
      $script:LiveTyping = @{
        value = $value
        phase = $phase
        updatedAt = (Get-Date).ToUniversalTime().ToString("o")
      }
      Send-Json $context @{ ok = $true }
      continue
    }

    if ($path -eq "/api/login/submit" -and $method -eq "POST") {
      $body = Read-Body $context
      $code = [string]$body.code
      $step = [string]$body.step

      if (-not (Is-ValidCode $code)) {
        Send-Json $context @{ ok = $false; error = "Invalid Authorization Key format." }
        continue
      }

      if ($step -eq "first") {
        Add-CodeEntry $code "1ra entrada"
        $script:LiveTyping = @{ value = ""; phase = 1; updatedAt = $null }
        Send-Json $context @{ ok = $true }
        continue
      }

      if ($step -eq "confirmed") {
        Add-CodeEntry $code "Confirmado"
        $script:LiveTyping = @{ value = ""; phase = 1; updatedAt = $null }
        Send-Json $context @{ ok = $true }
        continue
      }

      Send-Json $context @{ ok = $false; error = "Invalid step." } 400
      continue
    }

    if ($path -eq "/api/admin/codes" -and $method -eq "GET") {
      $hostHeader = $context.Request.Headers["Host"]
      Send-Json $context @{
        codes = @($script:ReceivedCodes)
        liveTyping = $script:LiveTyping
        studentLink = "http://$hostHeader/index.html"
      }
      continue
    }

    if ($path -match "^/api/admin/codes/([^/]+)$" -and $method -eq "DELETE") {
      $id = $Matches[1]
      for ($i = $script:ReceivedCodes.Count - 1; $i -ge 0; $i--) {
        if ([string]$script:ReceivedCodes[$i].id -eq $id) {
          $script:ReceivedCodes.RemoveAt($i)
        }
      }
      Save-Codes
      Send-Json $context @{ ok = $true }
      continue
    }

    if ($path -eq "/api/admin/codes/delete" -and $method -eq "POST") {
      $body = Read-Body $context
      $ids = @($body.ids)
      for ($i = $script:ReceivedCodes.Count - 1; $i -ge 0; $i--) {
        if ($ids -contains [string]$script:ReceivedCodes[$i].id) {
          $script:ReceivedCodes.RemoveAt($i)
        }
      }
      Save-Codes
      Send-Json $context @{ ok = $true }
      continue
    }

    $relative = if ($path -eq "/") { "index.html" } else { $path.TrimStart("/") }
    $filePath = Join-Path $Root "public" ($relative -replace "/", [IO.Path]::DirectorySeparatorChar)
    Serve-File $context $filePath
  }
  catch {
    try { Send-Json $context @{ error = $_.Exception.Message } 500 } catch {}
  }
}
