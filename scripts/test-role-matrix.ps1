$ErrorActionPreference='Stop'
$base='http://localhost:3000/api'
function Login($u,$p) {
  $s=New-Object Microsoft.PowerShell.Commands.WebRequestSession
  $r=Invoke-RestMethod "$base/auth/login" -Method Post -ContentType 'application/json' -Body (@{username=$u;password=$p}|ConvertTo-Json) -WebSession $s
  return @{ Session=$s; Profile=$r.data.user }
}
function Status($session,$path) {
  try { return [int](Invoke-WebRequest "$base$path" -WebSession $session -UseBasicParsing).StatusCode }
  catch { return [int]$_.Exception.Response.StatusCode.value__ }
}

$admin=Login 'admin' 'Admin@123'
$wh=Login 'khohang' 'Kho@123'
$mgr=Login 'ch01' 'Ch@123'
$staff=Login 'nv01' 'Nv@123'

$checks=@(
 @{N='Users';P='/users?limit=1';A=200;W=403;M=403;S=403},
 @{N='StockImports';P='/stock-imports?limit=1';A=200;W=200;M=403;S=403},
 @{N='Locations';P='/locations?limit=1';A=200;W=200;M=200;S=200},
 @{N='Products';P='/products?limit=1';A=200;W=200;M=200;S=200},
 @{N='Categories';P='/categories?limit=1';A=200;W=200;M=200;S=200},
 @{N='Units';P='/units?limit=1';A=200;W=200;M=200;S=200},
 @{N='Inventories';P='/inventories?limit=1';A=200;W=200;M=200;S=200},
 @{N='InvHistory';P='/inventories/history?limit=1';A=200;W=200;M=200;S=403},
 @{N='Requisitions';P='/requisitions?limit=1';A=200;W=200;M=200;S=403},
 @{N='Deliveries';P='/deliveries?limit=1';A=200;W=200;M=200;S=403},
 @{N='Returns';P='/returns?limit=1';A=200;W=200;M=200;S=403},
 @{N='Sales';P='/sales?limit=1';A=200;W=200;M=200;S=200},
 @{N='Sellable';P='/sales/sellable-products';A=403;W=403;M=200;S=200},
 @{N='Sellers';P='/sales/sellers';A=200;W=200;M=200;S=403},
 @{N='Dashboard';P='/dashboard/summary';A=200;W=200;M=200;S=403},
 @{N='RevByStore';P='/dashboard/revenue-by-store';A=200;W=200;M=200;S=403},
 @{N='TopProducts';P='/dashboard/top-products';A=200;W=200;M=200;S=403},
 @{N='CatStructure';P='/dashboard/category-structure';A=200;W=200;M=200;S=403}
)

$fail=0
foreach($c in $checks){
  $a=Status $admin.Session $c.P
  $w=Status $wh.Session $c.P
  $m=Status $mgr.Session $c.P
  $s=Status $staff.Session $c.P
  $ok = ($a -eq $c.A -and $w -eq $c.W -and $m -eq $c.M -and $s -eq $c.S)
  if(-not $ok){ $fail++ }
  Write-Output ("{0,-14} {1}/{2}/{3}/{4} {5}" -f $c.N, $a, $w, $m, $s, $(if($ok){'PASS'}else{'FAIL'}))
}
Write-Output ("ROLE MATRIX: {0}" -f $(if($fail -eq 0){'ALL PASS'}else{"$fail FAIL"}))

$pages=@('/login','/dashboard','/catalogs','/products','/users','/inventories','/stock-imports','/requisitions','/deliveries','/returns','/sales')
$badPages=@()
foreach($pg in $pages){
  $r=Invoke-WebRequest "http://localhost:3000$pg" -UseBasicParsing
  if($r.StatusCode -ne 200){ $badPages += $pg }
}
Write-Output ("FE PAGES: {0}/{1} OK" -f ($pages.Count - $badPages.Count), $pages.Count)
