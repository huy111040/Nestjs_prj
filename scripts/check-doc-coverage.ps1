$ErrorActionPreference = 'Stop'
# So sanh danh sach endpoint trong docs/architecture.md voi code that.
$docPath = 'docs\architecture.md'
$doc = Get-Content $docPath -Raw

# Thu thập endpoint thật từ controller
$real = @()
$controllers = Get-ChildItem -Path src\modules -Recurse -Filter *.controller.ts
foreach ($c in $controllers) {
  $lines = Get-Content $c.FullName
  $base = ''
  for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i] -match "@Controller\('([^']*)'\)") { $base = $Matches[1]; break }
  }
  for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i].Trim() -match '^@(Get|Post|Patch|Put|Delete)\((.*)\)$') {
      $method = $Matches[1].ToUpper()
      $path = $Matches[2].Trim("'").Trim('"')
      $full = if ($path) { "/$base/$path" } else { "/$base" }
      $real += ("{0} {1}" -f $method, $full)
    }
  }
}

# Thu thập endpoint ghi trong tài liệu
$docEndpoints = @()
foreach ($line in ($doc -split "`n")) {
  if ($line -match '^\|\s*(GET|POST|PATCH|PUT|DELETE)\s*\|\s*`([^`]+)`') {
    $docEndpoints += ("{0} {1}" -f $Matches[1], $Matches[2])
  }
}

# Chuẩn hoá endpoint tài liệu theo module (dựa vào /api/<module>)
$docSet = @{}
foreach ($e in $docEndpoints) {
  $parts = $e -split ' '
  $m = $parts[0]
  $p = $parts[1]
  # Bỏ tiền tố '/api' nếu có
  $p = $p -replace '^/api', ''
  # Gộp '/' ở cuối
  $p = $p.TrimEnd('/')
  if (-not $p) { $p = '/' }
  $key = "$m $p"
  $docSet[$key] = $true
}

$missingInDoc = @()
foreach ($r in $real) {
  $parts = $r -split ' '
  $m = $parts[0]
  $p = $parts[1].TrimEnd('/')
  if (-not $p) { $p = '/' }
  $key = "$m $p"
  if (-not $docSet.ContainsKey($key)) { $missingInDoc += $key }
}

Write-Output ("Endpoints in code : {0}" -f $real.Count)
Write-Output ("Endpoints in docs : {0}" -f $docEndpoints.Count)
if ($missingInDoc.Count -eq 0) {
  Write-Output 'DOC COVERAGE: PASS (moi endpoint trong code deu co trong tai lieu)'
} else {
  Write-Output ("DOC COVERAGE: MISSING {0}" -f $missingInDoc.Count)
  $missingInDoc | ForEach-Object { Write-Output ("  thieu: {0}" -f $_) }
}
