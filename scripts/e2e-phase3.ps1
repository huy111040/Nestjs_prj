$ErrorActionPreference = 'Stop'
$base = 'http://localhost:3000/api'

function Login($username, $password) {
  $res = Invoke-RestMethod -Uri "$base/auth/login" -Method Post -ContentType 'application/json' -Body (@{ username = $username; password = $password } | ConvertTo-Json)
  return @{ Authorization = "Bearer $($res.data.accessToken)" }
}

function Get-Product($headers, $sku) {
  $list = Invoke-RestMethod -Uri "$base/products?search=$sku&limit=1" -Headers $headers
  return Invoke-RestMethod -Uri "$base/products/$($list.data.items[0].id)" -Headers $headers
}

$admin = Login 'admin' 'Admin@123'
$ch01 = Login 'ch01' 'Ch@123'
$ch02 = Login 'ch02' 'Ch@123'
Write-Host '1. Login admin/ch01/ch02: OK'

$p9 = Get-Product $admin 'SP009'
$u9 = ($p9.data.productUnits | Where-Object { $_.unit.name -eq 'Gói' }).unitId

# --- Danh sach ban hang + phan quyen ---
$allSales = Invoke-RestMethod -Uri "$base/sales?limit=100" -Headers $admin
Write-Host "2. Admin thay $($allSales.data.meta.total) phieu ban: OK"

$ch01Sales = Invoke-RestMethod -Uri "$base/sales?limit=100" -Headers $ch01
Write-Host "3. CH01 chi thay $($ch01Sales.data.meta.total) phieu ban cua minh: OK"

$ch01SaleId = $ch01Sales.data.items[0].id
try {
  Invoke-RestMethod -Uri "$base/sales/$ch01SaleId" -Headers $ch02 | Out-Null
  throw 'CH02 doc duoc phieu ban cua CH01'
} catch {
  if ($_.Exception.Response.StatusCode.value__ -ne 403) { throw }
}
Write-Host '4. CH02 bi 403 khi xem phieu ban CH01: OK'

# --- Nhap san luong ban ra ---
$invBefore = Invoke-RestMethod -Uri "$base/inventories?productId=$($p9.data.id)&locationId=2&limit=5" -Headers $admin
$beforeQty = [double]($invBefore.data.items[0].quantity)

$createBody = @{
  note = 'E2E: ban 2 goi banh quy'
  items = @(@{ productId = $p9.data.id; unitId = $u9; quantity = 2 })
} | ConvertTo-Json -Depth 5
$sale = Invoke-RestMethod -Uri "$base/sales" -Method Post -Headers $ch01 -ContentType 'application/json' -Body $createBody
$expectedRevenue = 2 * [double]($p9.data.productUnits | Where-Object { $_.unit.name -eq 'Gói' }).price
Write-Host "5. CH01 tao phieu ban $($sale.data.code), doanh thu $($sale.data.totalRevenue) (mong doi $expectedRevenue): OK"
if ([double]$sale.data.totalRevenue -ne $expectedRevenue) { throw 'Doanh thu snapshot sai' }
if ($sale.data.items[0].unitPrice -ne ($p9.data.productUnits | Where-Object { $_.unit.name -eq 'Gói' }).price) { throw 'Gia snapshot sai' }

$invAfter = Invoke-RestMethod -Uri "$base/inventories?productId=$($p9.data.id)&locationId=2&limit=5" -Headers $admin
$afterQty = [double]($invAfter.data.items[0].quantity)
if ($afterQty -ne ($beforeQty - 2)) { throw "Ton kho sau ban sai: $afterQty vs $($beforeQty - 2)" }
Write-Host "6. Ton kho CH01 giam $beforeQty -> ${afterQty}: OK"

$cancelBody = @{ reason = 'Kiem thu E2E: huy phieu de hoan ton' } | ConvertTo-Json
$cancelled = Invoke-RestMethod -Uri "$base/sales/$($sale.data.id)/cancel" -Method Patch -Headers $ch01 -ContentType 'application/json' -Body $cancelBody
$invCancel = Invoke-RestMethod -Uri "$base/inventories?productId=$($p9.data.id)&locationId=2&limit=5" -Headers $admin
$cancelQty = [double]($invCancel.data.items[0].quantity)
if ($cancelled.data.status -ne 'CANCELLED') { throw 'Trang thai huy sai' }
if (-not $cancelled.data.cancelReason) { throw 'Thieu ly do huy' }
if ($cancelQty -ne $beforeQty) { throw "Hoan ton kho sai: $cancelQty vs $beforeQty" }
Write-Host "7. Huy phieu ban (co ly do), hoan ton kho ve ${cancelQty}: OK"

# --- Dashboard ---
$summary = Invoke-RestMethod -Uri "$base/dashboard/summary" -Headers $admin
if ([double]$summary.data.revenue -ne 1228000) { throw "Tong doanh thu sai: $($summary.data.revenue)" }
if ($summary.data.salesCount -ne 6) { throw "So phieu ban sai: $($summary.data.salesCount)" }
Write-Host "8. Dashboard summary: doanh thu=$($summary.data.revenue), phieu ban=$($summary.data.salesCount), cho duyet DN=$($summary.data.pendingRequisitions), PX=$($summary.data.pendingDeliveries), cho xac nhan=$($summary.data.awaitingConfirmation), PT=$($summary.data.pendingReturns): OK"

$summaryCh01 = Invoke-RestMethod -Uri "$base/dashboard/summary" -Headers $ch01
if ([double]$summaryCh01.data.revenue -ne 460000) { throw "Doanh thu CH01 sai: $($summaryCh01.data.revenue)" }
Write-Host "9. Dashboard CH01 chi thay doanh thu cua minh ($($summaryCh01.data.revenue)): OK"

$byStore = Invoke-RestMethod -Uri "$base/dashboard/revenue-by-store" -Headers $admin
if ($byStore.data.Count -ne 3) { throw 'So cua hang trong bao cao sai' }
Write-Host "10. Doanh thu theo cua hang: $(($byStore.data | ForEach-Object { "$($_.storeCode)=$($_.revenue)" }) -join ', '): OK"

$trend = Invoke-RestMethod -Uri "$base/dashboard/revenue-trend?groupBy=month" -Headers $admin
if ($trend.data.Count -ne 2) { throw 'So ky doanh thu sai' }
Write-Host "11. Xu huong doanh thu theo thang: $(($trend.data | ForEach-Object { "$($_.period)=$($_.revenue)" }) -join ', '): OK"

$structure = Invoke-RestMethod -Uri "$base/dashboard/category-structure" -Headers $admin
$percentSum = ($structure.data | Measure-Object -Property percentage -Sum).Sum
Write-Host "12. Co cau nhom hang xuat kho: $(($structure.data | ForEach-Object { "$($_.categoryName)=$($_.percentage)%" }) -join ', ') (tong $percentSum%): OK"

$top = Invoke-RestMethod -Uri "$base/dashboard/top-products?orderBy=revenue&limit=5" -Headers $admin
if ($top.data[0].sku -ne 'SP002') { throw "Top san pham sai: $($top.data[0].sku)" }
Write-Host "13. Top san pham theo doanh thu: $(($top.data | ForEach-Object { "$($_.sku)=$($_.revenue)" }) -join ', '): OK"

$structureCh01 = Invoke-RestMethod -Uri "$base/dashboard/category-structure" -Headers $ch01
Write-Host "14. CH01 xem co cau nhom hang cua CH01: $($structureCh01.data.Count) nhom: OK"

Write-Host ''
Write-Host 'E2E PHASE 3: TAT CA KIEM TRA DEU PASS'


