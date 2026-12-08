# Kịch bản demo

Tài liệu mô tả thứ tự thao tác để trình diễn đồ án. Có thể dùng Postman/curl hoặc chạy các script E2E trong `scripts/`.

## 1. Chuẩn bị

```bash
npm run db:create
npm run seed
npm run start:dev
```

- API: `http://localhost:3000/api`
- Tài khoản:

| Username | Password | Vai trò |
|---|---|---|
| `admin` | `Admin@123` | ADMIN |
| `khohang` | `Kho@123` | Quản lý kho trung tâm (`KHO_TT`) |
| `kho2` | `Kho2@123` | Quản lý kho phụ Đà Nẵng (`KHO_2`) |
| `ch01` | `Ch@123` | Quản lý cửa hàng 1 |
| `ch02` | `Ch@123` | Quản lý cửa hàng 2 |
| `ch03` | `Ch@123` | Quản lý cửa hàng 3 (phục vụ bởi `KHO_2`) |

Dữ liệu seed đã có sẵn các trạng thái để trình diễn:

- `DN...001` — đề nghị của CH01 đang **chờ duyệt**.
- `DN...002` — đề nghị của CH02 **đã duyệt**, đã có phiếu xuất.
- `DN...005` — đề nghị của CH02 **bị từ chối** kèm lý do.
- `PX...002` — phiếu xuất cho CH01 đã nhận **thiếu 1 thùng**.
- `PX...003` — phiếu **xuất bổ sung** đang chờ duyệt (liên kết phiếu gốc).
- `PX...005` — phiếu xuất cho CH03 **đã duyệt, chờ cửa hàng xác nhận**.
- `PT...001` — phiếu trả hàng của CH02 **kho đã nhận**.
- `PT...002` — phiếu trả hàng của CH01 đang **chờ duyệt**.
- Chuỗi `DN...007` → `PX...006` → `PT...004` — đề nghị/xuất/trả của CH03 qua **`KHO_2`** (dữ liệu đa kho, xem mục 8).
- 6 phiếu bán rải trong tháng trước và tháng hiện tại để dashboard có dữ liệu.

## 2. Trình diễn phân quyền

1. Đăng nhập `ch01`, gọi `GET /api/requisitions` → chỉ thấy đề nghị của CH01.
2. Gọi `GET /api/stock-imports` → **403** (cửa hàng không được xem phiếu nhập kho).
3. Đăng nhập `admin`, gọi `GET /api/requisitions` → thấy đề nghị của cả 3 cửa hàng.

## 3. Luồng cấp hàng đầy đủ

1. **CH01 tạo đề nghị** — `POST /api/requisitions`
   ```json
   {
     "note": "Bổ sung hàng cuối tuần",
     "items": [
       { "productId": 9, "unitId": 3, "quantity": 2 }
     ]
   }
   ```
2. **Kho duyệt** — `PATCH /api/requisitions/:id/approve`
   ```json
   { "items": [{ "itemId": 1, "approvedQuantity": 2 }] }
   ```
   → Đề nghị chuyển sang `APPROVED`; hệ thống **không tự tạo** phiếu xuất.
3. **Kho tạo phiếu xuất** — `POST /api/deliveries`
   ```json
   { "requisitionId": 1, "note": "Xuất kho" }
   ```
   → Đề nghị chuyển sang `DELIVERY_CREATED`; một đề nghị chỉ tạo một phiếu xuất chính.
4. **Kho duyệt phiếu xuất** — `PATCH /api/deliveries/:id/approve` → tồn kho trung tâm giảm.
5. **CH01 xác nhận nhận hàng** — `PATCH /api/deliveries/:id/confirm`
   ```json
   {
     "note": "Thiếu 1 thùng",
     "items": [{ "itemId": 1, "receivedQuantity": 1, "note": "Thiếu 1 thùng" }]
   }
   ```
   → tồn CH01 chỉ tăng theo số thực nhận.
6. **Kho tạo phiếu bổ sung** — `POST /api/deliveries/:id/supplement` → phiếu mới có `parentDeliveryId` trỏ phiếu gốc.

## 4. Luồng trả hàng

1. **CH01 tạo phiếu trả** — `POST /api/returns`
   ```json
   {
     "deliveryId": 2,
     "reason": "DAMAGED",
     "note": "Bao bì rách",
     "items": [{ "productId": 15, "unitId": 2, "quantity": 1 }]
   }
   ```
   → `deliveryId` bắt buộc (phiếu xuất gốc đã nhận); hệ thống lấy kho trả = kho xuất của phiếu.
2. **Kho duyệt** — `PATCH /api/returns/:id/approve` → tồn cửa hàng giảm.
3. **Kho xác nhận đã nhận** — `PATCH /api/returns/:id/confirm` → tồn kho trung tâm tăng.

## 5. Bán hàng

1. **CH01 nhập sản lượng bán** — `POST /api/sales`
   ```json
   {
     "saleDate": "2026-11-20",
     "note": "Bán trong ngày",
     "items": [{ "productId": 9, "unitId": 1, "quantity": 3 }]
   }
   ```
   → hệ thống snapshot đơn giá, tính doanh thu, trừ tồn CH01.
2. **Huỷ phiếu bán** — `PATCH /api/sales/:id/cancel` → hoàn lại tồn kho.

## 6. Dashboard

Gọi lần lượt (Admin hoặc QL kho):

- `GET /api/dashboard/summary`
- `GET /api/dashboard/summary?warehouseId=2` — chỉ số liệu của `KHO_2` (Đà Nẵng)
- `GET /api/dashboard/revenue-by-store`
- `GET /api/dashboard/revenue-trend?groupBy=month`
- `GET /api/dashboard/category-structure?from=2026-11-01&to=2026-11-30`
- `GET /api/dashboard/top-products?orderBy=revenue&limit=10`
- `GET /api/dashboard/export/word?warehouseId=2` — file Word chỉ chứa số liệu `KHO_2`, footer ghi rõ tên kho

Đăng nhập `ch01` và gọi lại các endpoint trên → chỉ thấy số liệu của CH01.
Đăng nhập `kho2` → mọi số liệu bị ép về `KHO_2`, không xem được kho khác.

## 7. Kiểm thử tự động

```bash
npm test

# Sau khi seed + chạy server
powershell -ExecutionPolicy Bypass -File scripts/e2e-phase2.ps1
npm run seed
powershell -ExecutionPolicy Bypass -File scripts/e2e-phase3.ps1
npm run seed
```

Hai script E2E kiểm tra luồng nghiệp vụ, tồn kho, snapshot giá và phân quyền theo cửa hàng.

## 8. Đa kho (KHO_TT & KHO_2)

Hệ thống có 2 kho: `KHO_TT` (Tp.HCM — `khohang`) và `KHO_2` (Đà Nẵng — `kho2`). CH03 được phục vụ bởi `KHO_2`.

1. **Đăng nhập `kho2`** → `GET /api/requisitions` chỉ thấy đề nghị của các cửa hàng thuộc `KHO_2` (CH03).
2. Chuỗi demo đa kho có sẵn: `DN...007` (CH03 đề nghị) → `PX...006` (xuất từ `KHO_2`) → `PT...004` (trả hàng, truy vết về `PX...006`).
3. **Phân quyền kho**: `khohang` và `kho2` không thấy/không xử lý được chứng từ của kho kia; gọi `GET /api/inventories?locationId=<kho khác>` → 403.
4. **Dashboard theo kho**: `GET /api/dashboard/summary?warehouseId=2` chỉ tính doanh thu của các cửa hàng thuộc `KHO_2` và tồn kho/nhập/xuất/trả của `KHO_2`.
