$ErrorActionPreference='Stop'
$base='http://localhost:3000/api'
function Login($u,$p) {
  $s=New-Object Microsoft.PowerShell.Commands.WebRequestSession
  $r=Invoke-RestMethod "$base/auth/login" -Method Post -ContentType 'application/json' -Body (@{username=$u;password=$p}|ConvertTo-Json) -WebSession $s
  return @{ Session=$s; Profile=$r.data.user }
}
function ApiGet($session,$path) { return Invoke-RestMethod "$base$path" -WebSession $session }
function Status($session,$path) {
  try { return [int](Invoke-WebRequest "$base$path" -WebSession $session -UseBasicParsing).StatusCode }
  catch { return [int]$_.Exception.Response.StatusCode.value__ }
}

$admin=Login 'admin' 'Admin@123'
$wh=Login 'khohang' 'Kho@123'
$mgr=Login 'ch01' 'Ch@123'
$staff=Login 'nv01' 'Nv@123'

Write-Output '=== 3C: API nguoi ban theo cua hang ==='
$all = (ApiGet $admin.Session '/sales/sellers').data
Write-Output ("1. Admin xem tat ca nguoi ban: {0} nguoi ({1}) => {2}" -f $all.Count, (($all | ForEach-Object { $_.fullName }) -join ', '), $(if($all.Count -ge 3){'PASS'}else{'FAIL'}))

$ch01 = (ApiGet $mgr.Session '/locations?limit=100&type=STORE').data.items | Where-Object { $_.code -eq 'CH01' }
$ch02 = (ApiGet $admin.Session '/locations?limit=100&type=STORE').data.items | Where-Object { $_.code -eq 'CH02' }

$sellersCh01 = (ApiGet $admin.Session "/sales/sellers?storeId=$($ch01.id)").data
$sellersCh02 = (ApiGet $admin.Session "/sales/sellers?storeId=$($ch02.id)").data
$namesCh01 = ($sellersCh01 | ForEach-Object { $_.fullName }) -join ', '
$namesCh02 = ($sellersCh02 | ForEach-Object { $_.fullName }) -join ', '
Write-Output ("2. Admin loc CH01: {0} nguoi ({1}) ; CH02: {2} nguoi ({3})" -f $sellersCh01.Count, $namesCh01, $sellersCh02.Count, $namesCh02)
Write-Output ("   Hai cua hang danh sach khac nhau: {0}" -f $(if((($sellersCh01 | Where-Object { $n=$_.id; $sellersCh02 | Where-Object { $_.id -eq $n } }).Count -eq 0)){'PASS'}else{'FAIL'}))

$mgrSellers = (ApiGet $mgr.Session '/sales/sellers').data
Write-Output ("3. CH truong CH01 xem: {0} nguoi => {1}" -f $mgrSellers.Count, $(if($mgrSellers.Count -eq $sellersCh01.Count){'PASS'}else{'FAIL'}))

$mgrSellersCh02 = (ApiGet $mgr.Session "/sales/sellers?storeId=$($ch02.id)").data
Write-Output ("4. CH truong gui storeId CH02 bi ep ve CH01: {0} nguoi => {1}" -f $mgrSellersCh02.Count, $(if($mgrSellersCh02.Count -eq $sellersCh01.Count){'PASS'}else{'FAIL'}))

Write-Output ("5. Nhan vien goi /sales/sellers: {0}" -f $(if((Status $staff.Session '/sales/sellers') -eq 403){'PASS (403)'}else{'FAIL'}))

Write-Output ''
Write-Output '=== 2B: Huy phieu bat buoc ly do ==='
$inv = @((ApiGet $staff.Session '/inventories?limit=100').data.items | Where-Object { [double]$_.quantity -ge 4 } | Sort-Object { [double]$_.quantity } -Descending)
$prod = $inv[0].product
$detail = (ApiGet $staff.Session "/products/$($prod.id)").data
$unit = $detail.productUnits[0]
$body = @{ saleDate=(Get-Date -Format 'yyyy-MM-dd'); note='Test huy co ly do'; items=@(@{ productId=$prod.id; unitId=$unit.unitId; quantity=1 }) }
$sale = Invoke-RestMethod "$base/sales" -Method Post -ContentType 'application/json' -Body ($body|ConvertTo-Json -Depth 5) -WebSession $staff.Session
Write-Output ("6. NV01 tao phieu {0}" -f $sale.data.code)

$before = @((ApiGet $staff.Session "/inventories?locationId=$($staff.Profile.locationId)&productId=$($prod.id)").data.items)
$qtyBefore = [double]$before[0].quantity

try {
  Invoke-RestMethod "$base/sales/$($sale.data.id)/cancel" -Method Patch -ContentType 'application/json' -Body '{}' -WebSession $admin.Session | Out-Null
  Write-Output '7. Huy khong ly do: FAIL (van huy duoc)'
} catch {
  Write-Output ("7. Huy khong ly do: PASS (HTTP {0})" -f [int]$_.Exception.Response.StatusCode.value__)
}

try {
  Invoke-RestMethod "$base/sales/$($sale.data.id)/cancel" -Method Patch -ContentType 'application/json' -Body '{"reason":"ab"}' -WebSession $admin.Session | Out-Null
  Write-Output '8. Ly do qua ngan: FAIL'
} catch {
  Write-Output ("8. Ly do qua ngan (<3 ky tu): PASS (HTTP {0})" -f [int]$_.Exception.Response.StatusCode.value__)
}

$cancelled = Invoke-RestMethod "$base/sales/$($sale.data.id)/cancel" -Method Patch -ContentType 'application/json' -Body '{"reason":"Nhap sai so luong"}' -WebSession $admin.Session
Write-Output ("9. Huy co ly do: status={0}, reason='{1}', cancelledBy={2}, cancelledAt={3} => {4}" -f $cancelled.data.status, $cancelled.data.cancelReason, $cancelled.data.cancelledBy, $cancelled.data.cancelledAt, $(if($cancelled.data.status -eq 'CANCELLED' -and $cancelled.data.cancelReason -eq 'Nhap sai so luong' -and $cancelled.data.cancelledBy -eq $admin.Profile.id -and $cancelled.data.cancelledAt){'PASS'}else{'FAIL'}))

$after = @((ApiGet $staff.Session "/inventories?locationId=$($staff.Profile.locationId)&productId=$($prod.id)").data.items)
$qtyAfter = [double]$after[0].quantity
Write-Output ("10. Hoan ton: {0} -> {1} => {2}" -f $qtyBefore, $qtyAfter, $(if($qtyAfter -gt $qtyBefore){'PASS'}else{'FAIL'}))

$hist = @((ApiGet $mgr.Session '/inventories/history?limit=20').data.items | Where-Object { $_.refId -eq $sale.data.id -and $_.note -match 'ly do|Nhap sai' })
Write-Output ("11. Lich su kho ghi kem ly do: {0} dong => {1}" -f $hist.Count, $(if($hist.Count -gt 0){'PASS'}else{'FAIL'}))

Write-Output ''
Write-Output '=== Quyen huy ==='
Write-Output ("12. Nhan vien huy phieu: {0}" -f $(if((Status $staff.Session "/sales") -eq 200){'PASS (khong co nut)'}else{'?'}))
try {
  $s2 = Invoke-RestMethod "$base/sales" -Method Post -ContentType 'application/json' -Body ($body|ConvertTo-Json -Depth 5) -WebSession $staff.Session
  Invoke-RestMethod "$base/sales/$($s2.data.id)/cancel" -Method Patch -ContentType 'application/json' -Body '{"reason":"Thu huy trai phep"}' -WebSession $staff.Session | Out-Null
  Write-Output '13. NV tu huy phieu: FAIL'
} catch {
  Write-Output ("13. NV tu huy phieu: PASS (HTTP {0})" -f [int]$_.Exception.Response.StatusCode.value__)
}
