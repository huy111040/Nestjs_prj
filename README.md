# ERP quản lý vật tư kho & cửa hàng

Hệ thống ERP cho chuỗi cửa hàng tạp hoá: quản lý vật tư giữa **2 kho** (kho trung tâm và kho phụ) và **các cửa hàng**, gồm nhập kho, đề nghị cấp hàng, xuất kho, nhận hàng, trả hàng, bán hàng và thống kê.

> Đồ án môn học NestJS — backend REST API và giao diện HTML/CSS/JS thuần phục vụ cùng server.

## Công nghệ

| Thành phần | Công nghệ |
|---|---|
| Framework | NestJS 11 |
| ORM | TypeORM 0.3 |
| Database | MySQL 8 |
| Auth | JWT access + refresh token trong httpOnly cookie, Passport (local, jwt), bcryptjs |
| Frontend | HTML/CSS/JS thuần, ES Module, Bootstrap 5 local, multi-page |
| Validation | class-validator, class-transformer, ValidationPipe |
| Logging | Winston (`logs/combined.log`, `logs/error.log`) |
| Config | @nestjs/config + `.env` |

## Chức năng đã hoàn thành (Phase 0 + 1 + 2 + 3 + 4)

- Đăng nhập, refresh token, đăng xuất, xem profile.
- Phân quyền 4 vai trò: `ADMIN`, `WAREHOUSE_MANAGER`, `STORE_MANAGER`, `STORE_STAFF` (nhân viên bán hàng tại quầy).
- Quản lý người dùng, gán cửa hàng cho quản lý cửa hàng và nhân viên cửa hàng.
- Chặn quyền theo cơ chế **đóng mặc định** ở backend: endpoint không khai báo quyền sẽ bị từ chối (403).
- Quản lý kho/cửa hàng, nhóm hàng, đơn vị tính.
- Quản lý sản phẩm (SKU) + quy đổi nhiều cấp + **giá bán riêng từng ĐVT**.
- Xem tồn kho theo địa điểm, xem lịch sử giao dịch (thẻ kho) — lọc được theo 6 loại giao dịch.
- Phiếu nhập kho thủ công (cộng tồn kho + ghi lịch sử).
- **Đề nghị cấp hàng:** cửa hàng tạo → Admin/QL kho duyệt (có thể giảm số lượng) hoặc từ chối.
- **Phiếu xuất kho:** tạo từ đề nghị đã duyệt → duyệt (trừ tồn kho) → cửa hàng xác nhận đã nhận kèm số thực nhận/ghi chú thiếu/hỏng.
- **Xuất bổ sung:** kho tạo phiếu bổ sung cho phần hàng còn thiếu so với phiếu đã giao.
- **Phiếu trả hàng:** cửa hàng tạo kèm lý do → Admin/QL kho duyệt → kho xác nhận đã nhận.
- **Bán hàng:** mỗi lần lưu là một đơn bán (hoá đơn) tại quầy, hệ thống snapshot đơn giá theo ĐVT, tính doanh thu và trừ tồn cửa hàng. Nhân viên bán hàng chỉ xem đơn do chính mình tạo; quản lý cửa hàng đối soát được theo từng nhân viên.
- **Huỷ phiếu bán:** bắt buộc nhập lý do, hệ thống lưu người huỷ và thời điểm huỷ để phục vụ kiểm toán; hoàn tồn kho trong cùng transaction.
- **Danh mục bán hàng:** ô chọn khi lập đơn chỉ gồm mặt hàng còn tồn tại đúng cửa hàng, kèm số lượng khả dụng theo từng ĐVT.
- **Dashboard:** doanh thu, sản lượng bán, số phiếu chờ xử lý, tồn kho thấp; doanh thu theo cửa hàng; xu hướng doanh thu theo ngày/tháng; cơ cấu nhóm hàng xuất kho; top sản phẩm.
- Dữ liệu mẫu: 2 kho + 3 cửa hàng (CH03 thuộc kho phụ KHO_2), 5 nhóm hàng, 13 ĐVT, 30 SKU (62 cấu hình ĐVT), 9 tài khoản, 4 phiếu nhập, 7 đề nghị, 6 phiếu xuất, 4 phiếu trả, 6 phiếu bán.

## Cài đặt

### 1. Cài dependencies

```bash
npm install
```

### 2. Cấu hình MySQL

Sao chép `.env.example` thành `.env`, sau đó điền cấu hình máy của bạn:

```bash
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Nội dung `.env`:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USERNAME=root
DB_PASSWORD=your_password
DB_NAME=erp_taphoa
```

### 3. Tạo database

```bash
npm run db:create
```

### 4. Seed dữ liệu mẫu

```bash
npm run seed
```

### 5. Chạy server

```bash
npm run start:dev
```

API chạy tại: **http://localhost:3000/api**

## Tài khoản demo

| Username | Password | Vai trò | Gán |
|---|---|---|---|
| `admin` | `Admin@123` | ADMIN | — |
| `khohang` | `Kho@123` | WAREHOUSE_MANAGER | Kho trung tâm (KHO_TT) |
| `kho2` | `Kho2@123` | WAREHOUSE_MANAGER | Kho phụ (KHO_2) |
| `ch01` | `Ch@123` | STORE_MANAGER | CH01 |
| `ch02` | `Ch@123` | STORE_MANAGER | CH02 |
| `ch03` | `Ch@123` | STORE_MANAGER | CH03 |
| `nv01` | `Nv@123` | STORE_STAFF | CH01 |
| `nv02` | `Nv@123` | STORE_STAFF | CH01 |
| `nv03` | `Nv@123` | STORE_STAFF | CH02 |

## API hiện có

### Auth

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| POST | `/api/auth/login` | Public | Đăng nhập, trả access + refresh token |
| POST | `/api/auth/refresh` | Public | Làm mới access token |
| POST | `/api/auth/logout` | Đã đăng nhập | Thu hồi refresh token |
| GET | `/api/auth/profile` | Đã đăng nhập | Thông tin tài khoản hiện tại |

### Quy ước cột "Quyền"

| Ký hiệu | Vai trò được phép |
|---|---|
| **Tất cả** | ADMIN, WAREHOUSE_MANAGER, STORE_MANAGER, STORE_STAFF |
| **Văn phòng** | ADMIN, WAREHOUSE_MANAGER, STORE_MANAGER |
| **Cửa hàng** | STORE_MANAGER, STORE_STAFF |

> Backend dùng cơ chế **đóng mặc định**: endpoint không khai báo quyền sẽ bị 403, nên mọi endpoint dưới đây đều được khai báo tường minh.

### Users (ADMIN)

| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/api/users` | Danh sách + tìm kiếm/lọc |
| GET | `/api/users/:id` | Chi tiết |
| POST | `/api/users` | Tạo tài khoản |
| PATCH | `/api/users/:id` | Cập nhật |
| DELETE | `/api/users/:id` | Xoá |

### Danh mục

| Method | Endpoint | Quyền đọc | Quyền ghi |
|---|---|---|---|
| GET | `/api/locations`, `/api/locations/:id` | Tất cả (cửa hàng chỉ thấy CH mình) | — |
| POST/PATCH/DELETE | `/api/locations`, `/api/locations/:id` | — | ADMIN |
| GET | `/api/categories`, `/api/categories/:id` | Tất cả | — |
| POST/PATCH/DELETE | `/api/categories`, `/api/categories/:id` | — | ADMIN |
| GET | `/api/units`, `/api/units/:id` | Tất cả | — |
| POST/PATCH/DELETE | `/api/units`, `/api/units/:id` | — | ADMIN |
| GET | `/api/products`, `/api/products/:id` | Tất cả | — |
| POST/PATCH/DELETE | `/api/products`, `/api/products/:id` | — | ADMIN |

### Kho

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/inventories` | Tất cả (cửa hàng chỉ thấy CH mình) | Tồn kho |
| GET | `/api/inventories/history` | Văn phòng (cửa hàng chỉ thấy CH mình) | Lịch sử giao dịch, lọc theo 6 loại |
| GET | `/api/stock-imports` | ADMIN, QL kho | Danh sách phiếu nhập |
| GET | `/api/stock-imports/:id` | ADMIN, QL kho | Chi tiết phiếu nhập |
| POST | `/api/stock-imports` | ADMIN, QL kho | Tạo phiếu nhập kho |

Nhân viên bán hàng **không** xem được lịch sử giao dịch kho (chỉ xem số tồn để tra hàng).

### Đề nghị cấp hàng

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/requisitions` | Văn phòng (cửa hàng chỉ thấy CH mình) | Danh sách, lọc theo trạng thái/cửa hàng/ngày |
| GET | `/api/requisitions/:id` | Văn phòng (cửa hàng chỉ thấy CH mình) | Chi tiết đề nghị |
| POST | `/api/requisitions` | QL cửa hàng | Tạo đề nghị cấp hàng |
| PATCH | `/api/requisitions/:id/approve` | ADMIN, QL kho | Duyệt (có thể điều chỉnh số lượng từng dòng) |
| PATCH | `/api/requisitions/:id/reject` | ADMIN, QL kho | Từ chối kèm lý do |
| PATCH | `/api/requisitions/:id/cancel` | ADMIN, QL cửa hàng | Huỷ đề nghị đang chờ |

### Phiếu xuất kho

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/deliveries` | Văn phòng (cửa hàng chỉ thấy CH mình) | Danh sách, lọc theo trạng thái/cửa hàng/đề nghị |
| GET | `/api/deliveries/:id` | Văn phòng (cửa hàng chỉ thấy CH mình) | Chi tiết phiếu xuất |
| POST | `/api/deliveries` | ADMIN, QL kho | **Chủ động** tạo một phiếu xuất chính từ đề nghị đã duyệt; không tự động tạo khi duyệt đề nghị |
| PATCH | `/api/deliveries/:id/approve` | ADMIN, QL kho | Duyệt phiếu, trừ tồn kho trung tâm |
| PATCH | `/api/deliveries/:id/confirm` | ADMIN, QL cửa hàng | Cửa hàng xác nhận số thực nhận |
| POST | `/api/deliveries/:id/supplement` | ADMIN, QL kho | Tạo phiếu xuất bổ sung phần thiếu |
| PATCH | `/api/deliveries/:id/cancel` | ADMIN, QL kho | Huỷ phiếu đang chờ duyệt |

Một đề nghị chỉ được tạo một phiếu xuất chính. Sau khi tạo thành công, đề nghị chuyển sang `DELIVERY_CREATED`. Các phiếu có `parentDeliveryId` là phiếu xuất bổ sung và không bị tính là phiếu xuất chính.

### Phiếu trả hàng

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/returns` | Văn phòng (cửa hàng chỉ thấy CH mình) | Danh sách, lọc theo trạng thái/lý do/cửa hàng |
| GET | `/api/returns/:id` | Văn phòng (cửa hàng chỉ thấy CH mình) | Chi tiết phiếu trả |
| POST | `/api/returns` | QL cửa hàng | Tạo phiếu trả kèm lý do |
| PATCH | `/api/returns/:id/approve` | ADMIN, QL kho | Duyệt phiếu, trừ tồn kho cửa hàng |
| PATCH | `/api/returns/:id/reject` | ADMIN, QL kho | Từ chối kèm lý do |
| PATCH | `/api/returns/:id/confirm` | ADMIN, QL kho | Kho xác nhận đã nhận hàng trả |
| PATCH | `/api/returns/:id/cancel` | ADMIN, QL cửa hàng | Huỷ phiếu đang chờ |

### Bán hàng

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/sales` | Tất cả (NV chỉ thấy đơn mình; CH trưởng thấy cả CH) | Danh sách phiếu bán, lọc theo cửa hàng/người bán/ngày/trạng thái |
| GET | `/api/sales/sellable-products` | Cửa hàng | Mặt hàng còn tồn tại cửa hàng, kèm số khả dụng theo ĐVT |
| GET | `/api/sales/sellers` | Văn phòng | Người bán thực sự có phiếu, lọc theo `storeId` |
| GET | `/api/sales/:id` | Tất cả (NV chỉ xem đơn mình tạo) | Chi tiết phiếu bán, kèm người bán và vai trò |
| POST | `/api/sales` | Cửa hàng | Tạo đơn bán (1 đơn = 1 hoá đơn), snapshot giá, trừ tồn |
| PATCH | `/api/sales/:id/cancel` | ADMIN, QL cửa hàng | Huỷ phiếu, hoàn tồn — **bắt buộc nhập lý do** |

Ghi chú bán hàng:

- Cửa hàng của phiếu luôn lấy từ tài khoản đăng nhập, không nhận `storeId` từ client.
- Nhân viên (`STORE_STAFF`) bị ép xem đơn do chính mình tạo (`createdBy = user.id`) và tại đúng cửa hàng của mình.
- Huỷ phiếu lưu `cancelReason`, `cancelledBy`, `cancelledAt` để đối soát; lý do từ 3–255 ký tự.
- Admin và quản lý kho **không** tạo được đơn bán (403) — chỉ tra soát và huỷ.

### Dashboard

| Method | Endpoint | Quyền | Mô tả |
|---|---|---|---|
| GET | `/api/dashboard/summary` | Văn phòng (QL cửa hàng chỉ thấy CH mình) | Doanh thu, SL bán, phiếu chờ duyệt, tồn thấp |
| GET | `/api/dashboard/revenue-by-store` | Văn phòng (QL cửa hàng chỉ thấy CH mình) | Doanh thu theo cửa hàng |
| GET | `/api/dashboard/revenue-trend` | Văn phòng (QL cửa hàng chỉ thấy CH mình) | Doanh thu theo ngày/tháng (`groupBy=day` hoặc `month`) |
| GET | `/api/dashboard/category-structure` | Văn phòng (QL cửa hàng chỉ thấy CH mình) | Cơ cấu nhóm hàng đã xuất kho |
| GET | `/api/dashboard/top-products` | Văn phòng (QL cửa hàng chỉ thấy CH mình) | Top sản phẩm theo doanh thu/số lượng |

Các endpoint dashboard nhận query `from`, `to` (ISO date) và `storeId` (Admin/QL kho). Riêng `summary`, `soldQuantity` là tổng sản lượng bán quy về ĐVT cơ bản.
Nhân viên bán hàng **không** truy cập nhóm API dashboard (403), kể cả khi gọi trực tiếp.

> Kịch bản trình diễn chi tiết: xem [docs/demo.md](docs/demo.md).
> Bản đồ kiến trúc đầy đủ (module · endpoint · trang · luồng nghiệp vụ): xem [docs/architecture.md](docs/architecture.md).

## Ví dụ gọi API

### Đăng nhập

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"Admin@123"}'
```

### Lấy tồn kho

```bash
curl http://localhost:3000/api/inventories?locationId=1 \
  -H "Authorization: Bearer <accessToken>"
```

### Tạo phiếu nhập kho

```bash
curl -X POST http://localhost:3000/api/stock-imports \
  -H "Authorization: Bearer <accessToken>" \
  -H "Content-Type: application/json" \
  -d '{
    "locationId": 1,
    "note": "Nhập bổ sung",
    "items": [
      { "productId": 1, "unitId": 3, "quantity": 5 }
    ]
  }'
```

### Luồng cấp hàng đầy đủ

```bash
# 1. Cửa hàng tạo đề nghị
curl -X POST http://localhost:3000/api/requisitions \
  -H "Authorization: Bearer <storeToken>" \
  -H "Content-Type: application/json" \
  -d '{
    "note": "Bổ sung cuối tuần",
    "items": [{ "productId": 1, "unitId": 3, "quantity": 2 }]
  }'

# 2. Kho duyệt đề nghị (có thể giảm số lượng)
curl -X PATCH http://localhost:3000/api/requisitions/1/approve \
  -H "Authorization: Bearer <warehouseToken>" \
  -H "Content-Type: application/json" \
  -d '{ "items": [{ "itemId": 1, "approvedQuantity": 2 }] }'

# 3. Kho tạo phiếu xuất từ đề nghị
curl -X POST http://localhost:3000/api/deliveries \
  -H "Authorization: Bearer <warehouseToken>" \
  -H "Content-Type: application/json" \
  -d '{ "requisitionId": 1, "note": "Xuất kho" }'

# 4. Kho duyệt phiếu xuất (trừ tồn kho trung tâm)
curl -X PATCH http://localhost:3000/api/deliveries/1/approve \
  -H "Authorization: Bearer <warehouseToken>"

# 5. Cửa hàng xác nhận thực nhận (ghi chú thiếu/hỏng)
curl -X PATCH http://localhost:3000/api/deliveries/1/confirm \
  -H "Authorization: Bearer <storeToken>" \
  -H "Content-Type: application/json" \
  -d '{
    "note": "Thiếu 1 thùng",
    "items": [{ "itemId": 1, "receivedQuantity": 1, "note": "Thiếu 1 thùng" }]
  }'

# 6. Kho tạo phiếu xuất bổ sung cho phần thiếu
curl -X POST http://localhost:3000/api/deliveries/1/supplement \
  -H "Authorization: Bearer <warehouseToken>" \
  -H "Content-Type: application/json" \
  -d '{ "note": "Bổ sung phần thiếu" }'
```

### Nhập đơn bán tại quầy

```bash
# Xem mặt hàng còn tồn tại cửa hàng (dùng đổ ô chọn)
curl http://localhost:3000/api/sales/sellable-products \
  -H "Authorization: Bearer <storeToken>"

# Tạo một đơn bán = một hoá đơn
curl -X POST http://localhost:3000/api/sales \
  -H "Authorization: Bearer <storeToken>" \
  -H "Content-Type: application/json" \
  -d '{
    "saleDate": "2026-11-20",
    "note": "Bán tại quầy",
    "items": [
      { "productId": 1, "unitId": 1, "quantity": 24 }
    ]
  }'
```

### Huỷ phiếu bán (bắt buộc lý do)

```bash
curl -X PATCH http://localhost:3000/api/sales/1/cancel \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{ "reason": "Nhập sai số lượng" }'
```

Thiếu `reason` hoặc ngắn hơn 3 ký tự sẽ trả **400**. Quản lý cửa hàng chỉ huỷ được phiếu của cửa hàng mình; nhân viên bán hàng không có quyền huỷ.

### Danh sách người bán theo cửa hàng

```bash
# Admin/quản lý kho lọc theo cửa hàng
curl "http://localhost:3000/api/sales/sellers?storeId=2" \
  -H "Authorization: Bearer <token>"
```

Quản lý cửa hàng gọi endpoint này sẽ luôn nhận danh sách thuộc cửa hàng mình, dù có truyền `storeId` khác.

### Xem dashboard

```bash
# Tổng quan trong tháng 11/2026
curl "http://localhost:3000/api/dashboard/summary?from=2026-11-01&to=2026-11-30" \
  -H "Authorization: Bearer <accessToken>"

# Doanh thu theo tháng
curl "http://localhost:3000/api/dashboard/revenue-trend?groupBy=month" \
  -H "Authorization: Bearer <accessToken>"

# Cơ cấu nhóm hàng xuất kho của 1 cửa hàng
curl "http://localhost:3000/api/dashboard/category-structure?storeId=2&from=2026-11-01&to=2026-11-30" \
  -H "Authorization: Bearer <accessToken>"

# Top 10 sản phẩm theo doanh thu
curl "http://localhost:3000/api/dashboard/top-products?orderBy=revenue&limit=10" \
  -H "Authorization: Bearer <accessToken>"
```

## Định dạng response

Thành công:

```json
{
  "success": true,
  "message": "OK",
  "data": {}
}
```

Lỗi:

```json
{
  "success": false,
  "statusCode": 400,
  "error": "Bad Request",
  "message": ["..."]
}
```

## Cấu trúc thư mục

```
src/
├── main.ts
├── app.module.ts
├── config/
├── database/
│   ├── data-source.ts
│   ├── create-database.ts
│   └── seeds/
├── entities/
├── modules/
│   ├── auth/
│   ├── users/
│   ├── locations/
│   ├── categories/
│   ├── units/
│   ├── products/
│   ├── inventories/
│   ├── stock-imports/
│   ├── requisitions/
│   ├── deliveries/
│   ├── returns/
│   ├── sales/
│   └── dashboard/
├── passport/
├── guards/
├── decorators/
├── middleware/
├── exceptions/
├── interceptors/
├── logger/
└── common/
```

## Roadmap

- **Phase 0 (đã xong):** khung dự án, xác thực JWT, phân quyền, danh mục nền (kho, nhóm hàng, ĐVT, sản phẩm).
- **Phase 1 (đã xong):** quản lý người dùng, tồn kho, phiếu nhập kho.
- **Phase 2 (đã xong):** đề nghị cấp hàng → duyệt → phiếu xuất kho → xác nhận nhận hàng → xuất bổ sung; phiếu trả hàng.
- **Phase 3 (đã xong):** bán hàng và dashboard (cơ cấu nhóm hàng theo cửa hàng/tháng, top sản phẩm, doanh thu).
- **Phase 4 (đã xong):** vai trò nhân viên cửa hàng (`STORE_STAFF`), chặn quyền đóng mặc định ở backend, huỷ phiếu bán có lý do kèm dấu vết kiểm toán, danh mục hàng bán theo tồn kho cửa hàng, bộ lọc cửa hàng/người bán, bộ kiểm thử E2E đầy đủ và tài liệu kiến trúc.

### Giai đoạn tiếp theo (chưa triển khai)

Các hạng mục còn mở, cần chốt phạm vi trước khi làm:

- **Báo cáo doanh thu chi tiết:** xuất Excel/PDF, đối soát doanh thu theo ca bán.
- **Quản lý ca làm việc:** mở/đóng ca, chốt tiền mặt đầu ngày — cuối ngày theo nhân viên.
- **Kiểm kê kho:** phiếu kiểm kê và điều chỉnh tồn kho có ghi lý do.
- **Nhà cung cấp:** quản lý đối tác và giá nhập theo nhà cung cấp.
- **Chuyển sang migration:** thay `synchronize: true` bằng migration trước khi triển khai thật.

## Kiểm thử

### Unit test

```bash
npm test
```

| File | Nội dung |
|---|---|
| `src/common/utils/revenue.spec.ts` | Tính doanh thu, làm tròn tiền |
| `src/common/utils/unit-conversion.spec.ts` | Quy đổi ĐVT, chặn giá trị âm |

Kết quả hiện tại: **12/12 test pass**.

### E2E theo luồng nghiệp vụ (PowerShell)

Nên `npm run seed` lại trước mỗi lần chạy để dữ liệu sạch:

```powershell
npm run seed

powershell -ExecutionPolicy Bypass -File scripts/e2e-phase2.ps1        # kho: đề nghị → xuất → nhận → trả → bổ sung
powershell -ExecutionPolicy Bypass -File scripts/e2e-phase3.ps1        # bán hàng + dashboard
powershell -ExecutionPolicy Bypass -File scripts/test-role-matrix.ps1  # ma trận 4 vai trò × 18 nhóm API
powershell -ExecutionPolicy Bypass -File scripts/test-sellable.ps1     # hàng còn tồn, người bán, phạm vi cửa hàng
powershell -ExecutionPolicy Bypass -File scripts/test-sales-audit.ps1  # huỷ phiếu có lý do, kiểm toán, hoàn tồn
powershell -ExecutionPolicy Bypass -File scripts/check-doc-coverage.ps1 # đối chiếu tài liệu với endpoint thật
```

| Script | Phạm vi kiểm tra |
|---|---|
| `e2e-phase2.ps1` | Đề nghị → duyệt → xuất kho → nhận thiếu → bổ sung → trả hàng; phân quyền theo cửa hàng |
| `e2e-phase3.ps1` | Bán hàng, snapshot giá, hoàn tồn khi huỷ, số liệu dashboard |
| `test-role-matrix.ps1` | Quyền của ADMIN / QL kho / QL cửa hàng / nhân viên trên 18 nhóm API + 11 trang FE |
| `test-sellable.ps1` | Danh mục hàng bán khớp tồn kho, số ĐVT khả dụng không vượt tồn, người bán kèm vai trò |
| `test-sales-audit.ps1` | Huỷ phiếu thiếu lý do → 400, lưu `cancelledBy/cancelledAt`, nhân viên không huỷ được |
| `check-doc-coverage.ps1` | Mọi endpoint trong code đều có trong `docs/architecture.md` |

## Giao diện

Giao diện là các trang HTML tĩnh phục vụ cùng server, gọi API qua `public/assets/js/api.js`.

| Trang | Đường dẫn | Vai trò sử dụng |
|---|---|---|
| Đăng nhập | `/login` | Tất cả |
| Tổng quan | `/dashboard` | ADMIN, QL kho, QL cửa hàng |
| Nhóm hàng & ĐVT | `/catalogs` | Tất cả |
| Sản phẩm | `/products` | Tất cả |
| Người dùng | `/users` | ADMIN |
| Tồn kho | `/inventories` | Tất cả (nhân viên chỉ xem số tồn) |
| Nhập kho | `/stock-imports` | ADMIN, QL kho |
| Đề nghị cấp hàng | `/requisitions` | ADMIN, QL kho, QL cửa hàng |
| Phiếu xuất kho | `/deliveries` | ADMIN, QL kho, QL cửa hàng |
| Trả hàng | `/returns` | ADMIN, QL kho, QL cửa hàng |
| Bán hàng / Phiếu bán hàng | `/sales` | QL cửa hàng & nhân viên (bán tại quầy); ADMIN & QL kho (tra soát) |

### Hệ thống thiết kế

Toàn bộ giao diện dùng chung một bộ token CSS khai báo trong `:root` của `public/assets/css/main.css`.

| Tệp | Vai trò |
|---|---|
| `public/assets/css/main.css` | Token thiết kế (màu, bo góc, bóng đổ, typography) và toàn bộ component: sidebar, topbar, card, bảng, badge, form, modal, toast, trang đăng nhập |
| `public/assets/js/icons.js` | Bộ icon Lucide dạng SVG nội tuyến, không phụ thuộc mạng hay thư viện ngoài |
| `public/assets/js/layout.js` | Dựng sidebar theo vai trò, topbar, menu tài khoản và ô tìm kiếm nhanh |
| `public/assets/js/ui.js` | Định dạng tiền/ngày, badge trạng thái, toast, hộp thoại xác nhận, phân trang |

Điểm đáng chú ý của giao diện:

- **Bảng màu:** nền trung tính `#f5f7fa`, màu nhấn teal `#0d9488`, sidebar tối `#0b1220`; mọi màu đều là biến CSS nên đổi nhận diện chỉ cần sửa token.
- **Sidebar:** icon SVG theo từng mục, dải sáng bên trái cho mục đang chọn, thu gọn được và hiện tooltip khi thu gọn; trạng thái ghi nhớ bằng `localStorage`.
- **Topbar:** breadcrumb nhiều cấp, ô tìm kiếm nhanh (phím tắt `/`) lọc trực tiếp bảng đang xem, menu tài khoản có vai trò và địa điểm.
- **Thẻ số liệu:** mỗi thẻ có icon mang sắc thái riêng, giá trị căn tabular và dòng gợi ý.
- **Bảng:** tiêu đề in hoa cỡ nhỏ, hover nhẹ, số căn phải, mã SKU/mã phiếu hiển thị dạng `code`.
- **Biểu mẫu & hộp thoại:** nhãn đậm cỡ nhỏ, lỗi hiển thị ngay dưới ô, hộp thoại xác nhận có icon theo mức độ nguy hiểm.
- **Đăng nhập:** bố cục hai cột, cột giới thiệu nền gradient teal và danh sách tính năng.
- Nhân viên bán hàng đăng nhập xong vào thẳng `/sales` thay vì dashboard.
- Menu sidebar thay đổi theo vai trò; vai trò văn phòng thấy mục **Báo cáo → Phiếu bán hàng**, cửa hàng thấy **Nghiệp vụ → Bán hàng**.
- Giao diện dùng breakpoint 1024px và 768px; sidebar chuyển thành drawer trên tablet/mobile và có `prefers-reduced-motion`.

## Ghi chú

- `synchronize: true` chỉ dùng cho môi trường dev. Khi triển khai thật nên chuyển sang migration.
- File `.env` và thư mục `logs/` đã được thêm vào `.gitignore`.
- Mật khẩu được hash bằng bcryptjs; refresh token cũng được hash trước khi lưu DB.
- Bảng `sales` có thêm `cancel_reason`, `cancelled_by`, `cancelled_at` phục vụ kiểm toán thao tác huỷ.