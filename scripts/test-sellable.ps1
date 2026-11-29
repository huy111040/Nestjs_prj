$ErrorActionPreference='Stop'
$base='http://localhost:3000/api'
function Login($u,$p) {
  $s=New-Object Microsoft.PowerShell.Commands.WebRequestSession
  $r=Invoke-RestMethod "$base/auth/login" -Method Post -ContentType 'application/json' -Body (@{username=$u;password=$p}|ConvertTo-Json) -WebSession $s
  return @{ Session=$s; Profile=$r.data.user }
}
function ApiGet($session,$path) { return Invoke-RestMethod "$base$path" -WebSession $session }

$mgr=Login 'ch01' 'Ch@123'
$nv1=Login 'nv01' 'Nv@123'
$nv3=Login 'nv03' 'Nv@123'
$admin=Login 'admin' 'Admin@123'
$wh=Login 'khohang' 'Kho@123'

$sellData = (ApiGet $nv1.Session '/sales/sellable-products').data
Write-Output ("1. NV01 sellable-products: {0} mat hang" -f $sellData.Count)
$positive = @($sellData | Where-Object { [double]$_.availableQuantity -le 0 })
Write-Output ("   Tat ca deu con ton > 0: {0}" -f $(if($positive.Count -eq 0){'PASS'}else{'FAIL'}))
$first = $sellData[0]
$units = ($first.productUnits | ForEach-Object { "{0}(max {1} x {2})" -f $_.unitName, $_.availableInUnit, $_.factor }) -join ', '
Write-Output ("   Vi du: {0} - {1} con {2} {3}; DVT: {4}" -f $first.sku, $first.name, $first.availableQuantity, $first.baseUnitName, $units)

$inv = @((ApiGet $nv1.Session '/inventories?limit=100').data.items | Where-Object { [double]$_.quantity -gt 0 })
Write-Output ("2. Ton kho CH01 con hang {0} mat hang; sellable {1} => {2}" -f $inv.Count, $sellData.Count, $(if($inv.Count -eq $sellData.Count){'PASS'}else{'FAIL'}))

$sell3 = (ApiGet $nv3.Session '/sales/sellable-products').data
$inv3 = @((ApiGet $nv3.Session '/inventories?limit=100').data.items | Where-Object { [double]$_.quantity -gt 0 })
Write-Output ("3. NV03 (CH02): sellable {0}, ton kho {1} => {2}" -f $sell3.Count, $inv3.Count, $(if($sell3.Count -eq $inv3.Count){'PASS'}else{'FAIL'}))

$bad = @($sellData | Where-Object {
  $prod = $_
  $over = @($prod.productUnits | Where-Object { ([double]$_.availableInUnit * [double]$_.factor) -gt ([double]$prod.availableQuantity + 0.001) })
  $over.Count -gt 0
})
Write-Output ("4. So DVT kha dung khong vuot ton: {0}" -f $(if($bad.Count -eq 0){'PASS'}else{'FAIL'}))

$sellMgr = (ApiGet $mgr.Session '/sales/sellable-products').data
Write-Output ("5. CH truong CH01 sellable {0} => {1}" -f $sellMgr.Count, $(if($sellMgr.Count -eq $sellData.Count){'PASS'}else{'FAIL'}))

try { ApiGet $admin.Session '/sales/sellable-products' | Out-Null; Write-Output '6. Admin goi sellable: FAIL' } catch { Write-Output ("6. Admin goi sellable: PASS (HTTP {0})" -f [int]$_.Exception.Response.StatusCode.value__) }
try { ApiGet $wh.Session '/sales/sellable-products' | Out-Null; Write-Output '7. Kho goi sellable: FAIL' } catch { Write-Output ("7. Kho goi sellable: PASS (HTTP {0})" -f [int]$_.Exception.Response.StatusCode.value__) }

$unit = $first.productUnits[0]
$body = @{ saleDate=(Get-Date -Format 'yyyy-MM-dd'); note='Test nguoi ban'; items=@(@{ productId=$first.productId; unitId=$unit.unitId; quantity=1 }) }
$sale = Invoke-RestMethod "$base/sales" -Method Post -ContentType 'application/json' -Body ($body|ConvertTo-Json -Depth 5) -WebSession $nv1.Session
$detail = (ApiGet $nv1.Session "/sales/$($sale.data.id)").data
Write-Output ("8. Phieu {0}: nguoi ban = {1} | vai tro = {2} => {3}" -f $detail.code, $detail.creator.fullName, $detail.creator.role, $(if($detail.creator.role){'PASS'}else{'FAIL'}))

$sale2 = Invoke-RestMethod "$base/sales" -Method Post -ContentType 'application/json' -Body ($body|ConvertTo-Json -Depth 5) -WebSession $mgr.Session
$detail2 = (ApiGet $mgr.Session "/sales/$($sale2.data.id)").data
Write-Output ("9. Phieu CH truong lap {0}: {1} | {2} => {3}" -f $detail2.code, $detail2.creator.fullName, $detail2.creator.role, $(if($detail2.creator.role -eq 'STORE_MANAGER'){'PASS'}else{'FAIL'}))

$list = (ApiGet $mgr.Session '/sales?limit=5').data.items
$missing = @($list | Where-Object { -not $_.creator })
Write-Output ("10. Danh sach phieu kem nguoi ban: {0}" -f $(if($missing.Count -eq 0){'PASS'}else{"FAIL ($($missing.Count) thieu)"}))

$over = @($sellData | Where-Object { $_.availableQuantity -gt 0 -and $_.productUnits.Count -gt 0 })
Write-Output ("11. Moi mat hang deu co it nhat 1 DVT ban duoc: {0}" -f $(if($over.Count -eq $sellData.Count){'PASS'}else{'FAIL'}))
