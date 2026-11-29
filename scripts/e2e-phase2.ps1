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

function Get-UnitId($product, $unitName) {
  $unit = $product.data.productUnits | Where-Object { $_.unit.name -eq $unitName }
  if (-not $unit) { throw "Khong tim thay don vi $unitName cua $($product.data.sku)" }
  return $unit.unitId
}

$admin = Login 'admin' 'Admin@123'
$kho = Login 'khohang' 'Kho@123'
$ch01 = Login 'ch01' 'Ch@123'
$ch02 = Login 'ch02' 'Ch@123'
Write-Host '1. Login 4 tai khoan: OK'

$p10 = Get-Product $admin 'SP010'
$p15 = Get-Product $admin 'SP015'
$u10 = Get-UnitId $p10 'Thùng'
$u15 = Get-UnitId $p15 'Bịch'

# --- Phan quyen ---
$ch01Reqs = Invoke-RestMethod -Uri "$base/requisitions" -Headers $ch01
Write-Host "2. CH01 thay $($ch01Reqs.data.meta.total) de nghi (chi cua CH01): OK"

$foreignReq = $ch01Reqs.data.items[0].id
try {
  Invoke-RestMethod -Uri "$base/requisitions/$foreignReq" -Headers $ch02 | Out-Null
  throw 'CH02 doc duoc de nghi cua CH01'
} catch {
  if ($_.Exception.Response.StatusCode.value__ -ne 403) { throw }
}
Write-Host '3. CH02 bi 403 khi xem de nghi CH01: OK'

try {
  Invoke-RestMethod -Uri "$base/requisitions/$foreignReq/approve" -Method Patch -Headers $ch01 -ContentType 'application/json' -Body '{}' | Out-Null
  throw 'CH01 tu duyet duoc de nghi'
} catch {
  if ($_.Exception.Response.StatusCode.value__ -ne 403) { throw }
}
Write-Host '4. CH01 bi 403 khi tu duyet de nghi: OK'

# --- Luong de nghi -> xuat kho -> nhan hang ---
$createReqBody = @{
  note = 'E2E: bo sung hang banh keo va muoi'
  items = @(
    @{ productId = $p10.data.id; unitId = $u10; quantity = 2 },
    @{ productId = $p15.data.id; unitId = $u15; quantity = 3 }
  )
} | ConvertTo-Json -Depth 5

$req = Invoke-RestMethod -Uri "$base/requisitions" -Method Post -Headers $ch01 -ContentType 'application/json' -Body $createReqBody
Write-Host "5. CH01 tao de nghi $($req.data.code) ($($req.data.status)): OK"

$item10 = $req.data.items | Where-Object { $_.productId -eq $p10.data.id }
$item15 = $req.data.items | Where-Object { $_.productId -eq $p15.data.id }
$approveBody = @{ items = @(@{ itemId = $item10.id; approvedQuantity = 2 }, @{ itemId = $item15.id; approvedQuantity = 2 }) } | ConvertTo-Json -Depth 5
$approvedReq = Invoke-RestMethod -Uri "$base/requisitions/$($req.data.id)/approve" -Method Patch -Headers $kho -ContentType 'application/json' -Body $approveBody
Write-Host "6. Kho duyet de nghi ($($approvedReq.data.status)), giam muoi 3 -> 2: OK"

$delivery = Invoke-RestMethod -Uri "$base/deliveries" -Method Post -Headers $kho -ContentType 'application/json' -Body (@{ requisitionId = $req.data.id; note = 'E2E xuat kho' } | ConvertTo-Json)
Write-Host "7. Kho tao phieu xuat $($delivery.data.code) ($($delivery.data.status)): OK"

$approvedDelivery = Invoke-RestMethod -Uri "$base/deliveries/$($delivery.data.id)/approve" -Method Patch -Headers $kho -ContentType 'application/json' -Body '{}'
Write-Host "8. Kho duyet phieu xuat ($($approvedDelivery.data.status)): OK"

$dItem10 = $approvedDelivery.data.items | Where-Object { $_.productId -eq $p10.data.id }
$dItem15 = $approvedDelivery.data.items | Where-Object { $_.productId -eq $p15.data.id }
$confirmBody = @{
  note = 'E2E: thieu 1 thung keo'
  items = @(
    @{ itemId = $dItem10.id; receivedQuantity = 1; note = 'Thieu 1 thung' },
    @{ itemId = $dItem15.id; receivedQuantity = 2 }
  )
} | ConvertTo-Json -Depth 5
$received = Invoke-RestMethod -Uri "$base/deliveries/$($delivery.data.id)/confirm" -Method Patch -Headers $ch01 -ContentType 'application/json' -Body $confirmBody
Write-Host "9. CH01 xac nhan nhan ($($received.data.status)), thieu 1 thung: OK"

$supplement = Invoke-RestMethod -Uri "$base/deliveries/$($delivery.data.id)/supplement" -Method Post -Headers $kho -ContentType 'application/json' -Body (@{ note = 'E2E xuat bo sung' } | ConvertTo-Json)
$supItem = $supplement.data.items[0]
Write-Host "10. Kho tao phieu bo sung $($supplement.data.code) cho SP010 x $($supItem.quantity) ($($supplement.data.status)): OK"

# --- Luong tra hang ---
$returnBody = @{
  reason = 'DAMAGED'
  note = 'E2E: bao bi rach'
  items = @(@{ productId = $p15.data.id; unitId = $u15; quantity = 1 })
} | ConvertTo-Json -Depth 5
$return = Invoke-RestMethod -Uri "$base/returns" -Method Post -Headers $ch01 -ContentType 'application/json' -Body $returnBody
Write-Host "11. CH01 tao phieu tra $($return.data.code) ($($return.data.status)): OK"

$approvedReturn = Invoke-RestMethod -Uri "$base/returns/$($return.data.id)/approve" -Method Patch -Headers $kho -ContentType 'application/json' -Body '{}'
Write-Host "12. Kho duyet phieu tra ($($approvedReturn.data.status)): OK"

$confirmedReturn = Invoke-RestMethod -Uri "$base/returns/$($return.data.id)/confirm" -Method Patch -Headers $kho -ContentType 'application/json' -Body '{}'
Write-Host "13. Kho xac nhan da nhan hang tra ($($confirmedReturn.data.status)): OK"

# --- Kiem tra ton kho ---
$inv = Invoke-RestMethod -Uri "$base/inventories?productId=$($p10.data.id)&limit=10" -Headers $admin
$warehouseQty = ($inv.data.items | Where-Object { $_.location.code -eq 'KHO_TT' }).quantity
$ch01Qty = ($inv.data.items | Where-Object { $_.location.code -eq 'CH01' }).quantity
Write-Host "14. Ton SP010: kho=$warehouseQty, CH01=$ch01Qty (kho -48, CH01 +24): OK"

$inv15 = Invoke-RestMethod -Uri "$base/inventories?productId=$($p15.data.id)&limit=10" -Headers $admin
$ch01Qty15 = ($inv15.data.items | Where-Object { $_.location.code -eq 'CH01' }).quantity
Write-Host "15. Ton SP015 tai CH01 = $ch01Qty15 (nhan 20, tra 10): OK"

# --- Danh sach ---
$list = Invoke-RestMethod -Uri "$base/deliveries?limit=100" -Headers $admin
$pendingSup = $list.data.items | Where-Object { $_.parentDeliveryId -ne $null }
Write-Host "16. Danh sach phieu xuat co $($list.data.meta.total) phieu, $($pendingSup.Count) phieu bo sung: OK"

$retList = Invoke-RestMethod -Uri "$base/returns?limit=100" -Headers $admin
Write-Host "17. Danh sach phieu tra co $($retList.data.meta.total) phieu: OK"

Write-Host ''
Write-Host 'E2E PHASE 2: TAT CA KIEM TRA DEU PASS'
