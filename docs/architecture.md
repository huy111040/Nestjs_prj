# Kiến trúc dự án — ERP quản lý kho và cửa hàng

> Tài liệu này được sinh từ chính mã nguồn tại thời điểm viết, dùng để tra cứu nhanh
> "chức năng này nằm ở file nào, gọi API nào, trang nào hiển thị".
> Khi sửa code, nhớ cập nhật lại các bảng tương ứng.

## 1. Số liệu tổng quan

| Hạng mục | Số lượng |
|---|---|
| File backend TypeScript | 143 |
| File frontend (không tính vendor) | 27 |
| Tổng dòng code ước tính | ~12.800 |
| Module nghiệp vụ | 13 |
| Entity / bảng dữ liệu | 18 |
| Trang giao diện | 11 |
| Endpoint REST | 65 |
| Enum nghiệp vụ | 8 |

## 2. Công nghệ

| Lớp | Công nghệ |
|---|---|
| Backend | NestJS 11, TypeORM 0.3, MySQL |
| Xác thực | Passport JWT + httpOnly cookie (access + refresh token) |
| Validation | class-validator, class-transformer, ValidationPipe |
| Logging | Winston (`logs/combined.log`, `logs/error.log`) |
| Frontend | HTML + ES Module thuần, Bootstrap 5 local, multi-page |
| Kiểm thử | Jest (unit), PowerShell script (E2E theo luồng nghiệp vụ) |

## 3. Sơ đồ tầng ứng dụng

```text
public/*.html  ──►  public/assets/js/pages/*.js  ──►  public/assets/js/api.js
                                                              │
                                                              ▼  HTTP /api
                                                     ┌───────────────────┐
                                                     │  JwtAuthGuard     │  xác thực
                                                     │  RolesGuard       │  phân quyền (deny-by-default)
                                                     └───────────────────┘
                                                              │
                                                     Controller ──► Service ──► Repository/Entity ──► MySQL
                                                              │
                                                     TransformInterceptor  →  { success, data }
                                                     HttpExceptionFilter   →  lỗi thống nhất
```

## 4. Bản đồ module backend

Mỗi module nằm ở `src/modules/<tên>/` và luôn gồm 3 file: `*.module.ts`, `*.controller.ts`, `*.service.ts`.

| Module | Trách nhiệm | Method chính trong service |
|---|---|---|
| `auth` | Đăng nhập, refresh token, logout, profile | `validateUser`, `login`, `refresh`, `logout` |
| `users` | Quản lý tài khoản, gán cửa hàng theo vai trò | `findAll`, `create`, `update`, `remove`, `toPublicUser` |
| `locations` | Kho trung tâm và các cửa hàng | `findAll`, `findOne`, `create`, `update`, `remove` |
| `categories` | Nhóm hàng | `findAll`, `findOne`, `create`, `update`, `remove` |
| `units` | Đơn vị tính | `findAll`, `findOne`, `create`, `update`, `remove` |
| `products` | Sản phẩm + quy đổi ĐVT + giá theo ĐVT | `findAll`, `findOne`, `create`, `update`, `remove` |
| `inventories` | Tồn kho và lịch sử giao dịch kho | `findAll`, `findHistory`, `adjustStock` |
| `stock-imports` | Phiếu nhập kho (cộng tồn) | `findAll`, `findOne`, `create` |
| `requisitions` | Đề nghị cấp hàng từ cửa hàng | `findAll`, `findOne`, `create`, `approve`, `reject`, `cancel` |
| `deliveries` | Phiếu xuất kho, xuất bổ sung, xác nhận nhận | `findAll`, `findOne`, `create`, `approve`, `confirm`, `supplement`, `cancel` |
| `returns` | Phiếu trả hàng về kho | `findAll`, `findOne`, `create`, `approve`, `reject`, `confirm`, `cancel` |
| `sales` | Đơn bán tại quầy, doanh thu snapshot | `findAll`, `findOne`, `findSellableProducts`, `findSellers`, `create`, `cancel` |
| `dashboard` | Số liệu tổng hợp và báo cáo doanh thu | `summary`, `revenueByStore`, `revenueTrend`, `categoryStructure`, `topProducts` |

### Hạ tầng dùng chung (`src/`)

| Đường dẫn | Vai trò |
|---|---|
| `common/constants/role-groups.ts` | Nhóm quyền: `ALL_STAFF`, `BACK_OFFICE`, `WAREHOUSE_SIDE`, `STORE_SIDE` |
| `common/enums/` | 8 enum trạng thái nghiệp vụ (xem mục 7) |
| `common/utils/` | `toBaseQuantity` (quy đổi ĐVT), `calculateRevenue`, `roundMoney` |
| `common/transformers/decimal.transformer.ts` | Chuyển `decimal` MySQL ↔ `number` |
| `guards/jwt-auth.guard.ts` | Chặn request chưa đăng nhập, bỏ qua `@Public()` |
| `guards/roles.guard.ts` | **Deny-by-default**: endpoint không khai báo `@Roles` bị 403 |
| `decorators/` | `@Public`, `@Roles`, `@CurrentUser` |
| `interceptors/transform.interceptor.ts` | Bọc response thành `{ success, data }` |
| `exceptions/http-exception.filter.ts` | Chuẩn hoá lỗi trả về client |
| `middleware/logger.middleware.ts` | Ghi log request qua Winston |

## 5. Bảng endpoint đầy đủ

Tiền tố chung: `/api`. Cột **Quyền** là giá trị `@Roles` thực tế trong controller.

Ký hiệu nhóm quyền:

- `ALL_STAFF` = ADMIN, WAREHOUSE_MANAGER, STORE_MANAGER, STORE_STAFF
- `BACK_OFFICE` = ADMIN, WAREHOUSE_MANAGER, STORE_MANAGER
- `STORE_SIDE` = STORE_MANAGER, STORE_STAFF

### Auth → `/api/auth`

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| POST | `/auth/login` | Public | Đăng nhập, set cookie access + refresh |
| POST | `/auth/refresh` | Public | Làm mới access token từ refresh cookie |
| POST | `/auth/logout` | ALL_STAFF | Xoá cookie và refresh token hash |
| GET | `/auth/profile` | ALL_STAFF | Hồ sơ người dùng đang đăng nhập |

### Users → `/api/users`

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/users` | ADMIN | Danh sách tài khoản (lọc role, địa điểm) |
| GET | `/users/:id` | ADMIN | Chi tiết tài khoản |
| POST | `/users` | ADMIN | Tạo tài khoản |
| PATCH | `/users/:id` | ADMIN | Sửa tài khoản |
| DELETE | `/users/:id` | ADMIN | Xoá tài khoản (không xoá chính mình) |

### Locations → `/api/locations`

| Method | Path | Quyền | Chức năng | Ghi chú phạm vi |
|---|---|---|---|---|
| GET | `/locations` | ALL_STAFF | Danh sách kho/cửa hàng | STORE_MANAGER & STORE_STAFF chỉ thấy cửa hàng mình |
| GET | `/locations/:id` | ALL_STAFF | Chi tiết địa điểm | Bị chặn nếu xem cửa hàng khác |
| POST | `/locations` | ADMIN | Tạo địa điểm | |
| PATCH | `/locations/:id` | ADMIN | Sửa địa điểm | |
| DELETE | `/locations/:id` | ADMIN | Ngừng hoạt động địa điểm | |

### Categories → `/api/categories`

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/categories` | ALL_STAFF | Danh sách nhóm hàng |
| GET | `/categories/:id` | ALL_STAFF | Chi tiết nhóm hàng |
| POST | `/categories` | ADMIN | Tạo nhóm hàng |
| PATCH | `/categories/:id` | ADMIN | Sửa nhóm hàng |
| DELETE | `/categories/:id` | ADMIN | Xoá nhóm hàng |

### Units → `/api/units`

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/units` | ALL_STAFF | Danh sách đơn vị tính |
| GET | `/units/:id` | ALL_STAFF | Chi tiết ĐVT |
| POST | `/units` | ADMIN | Tạo ĐVT |
| PATCH | `/units/:id` | ADMIN | Sửa ĐVT |
| DELETE | `/units/:id` | ADMIN | Xoá ĐVT |

### Products → `/api/products`

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/products` | ALL_STAFF | Danh sách sản phẩm (kèm giá theo ĐVT) |
| GET | `/products/:id` | ALL_STAFF | Chi tiết sản phẩm + cấu hình ĐVT |
| POST | `/products` | ADMIN | Tạo sản phẩm + quy đổi ĐVT |
| PATCH | `/products/:id` | ADMIN | Sửa sản phẩm |
| DELETE | `/products/:id` | ADMIN | Ngừng kinh doanh sản phẩm |

### Inventories → `/api/inventories`

| Method | Path | Quyền | Chức năng | Ghi chú phạm vi |
|---|---|---|---|---|
| GET | `/inventories` | ALL_STAFF | Số tồn theo địa điểm | STORE_SIDE bị ép về cửa hàng mình |
| GET | `/inventories/history` | BACK_OFFICE | Lịch sử giao dịch kho | Nhân viên bán hàng không xem |

### Stock imports → `/api/stock-imports`

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/stock-imports` | ADMIN, WAREHOUSE_MANAGER | Danh sách phiếu nhập |
| GET | `/stock-imports/:id` | ADMIN, WAREHOUSE_MANAGER | Chi tiết phiếu nhập |
| POST | `/stock-imports` | ADMIN, WAREHOUSE_MANAGER | Tạo phiếu nhập (cộng tồn kho) |

### Requisitions → `/api/requisitions`

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/requisitions` | BACK_OFFICE | Danh sách đề nghị cấp hàng |
| GET | `/requisitions/:id` | BACK_OFFICE | Chi tiết đề nghị |
| POST | `/requisitions` | STORE_MANAGER | Tạo đề nghị cho cửa hàng mình |
| PATCH | `/requisitions/:id/approve` | ADMIN, WAREHOUSE_MANAGER | Duyệt (có thể giảm số lượng) |
| PATCH | `/requisitions/:id/reject` | ADMIN, WAREHOUSE_MANAGER | Từ chối |
| PATCH | `/requisitions/:id/cancel` | ADMIN, STORE_MANAGER | Huỷ đề nghị |

### Deliveries → `/api/deliveries`

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/deliveries` | BACK_OFFICE | Danh sách phiếu xuất |
| GET | `/deliveries/:id` | BACK_OFFICE | Chi tiết phiếu xuất |
| POST | `/deliveries` | ADMIN, WAREHOUSE_MANAGER | Tạo phiếu xuất từ đề nghị đã duyệt |
| PATCH | `/deliveries/:id/approve` | ADMIN, WAREHOUSE_MANAGER | Duyệt, trừ tồn kho |
| PATCH | `/deliveries/:id/confirm` | ADMIN, STORE_MANAGER | Cửa hàng xác nhận số thực nhận |
| POST | `/deliveries/:id/supplement` | ADMIN, WAREHOUSE_MANAGER | Tạo phiếu xuất bổ sung |
| PATCH | `/deliveries/:id/cancel` | ADMIN, WAREHOUSE_MANAGER | Huỷ phiếu xuất |

### Returns → `/api/returns`

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/returns` | BACK_OFFICE | Danh sách phiếu trả |
| GET | `/returns/:id` | BACK_OFFICE | Chi tiết phiếu trả |
| POST | `/returns` | STORE_MANAGER | Tạo phiếu trả (kèm lý do) |
| PATCH | `/returns/:id/approve` | ADMIN, WAREHOUSE_MANAGER | Duyệt, trừ tồn cửa hàng |
| PATCH | `/returns/:id/reject` | ADMIN, WAREHOUSE_MANAGER | Từ chối |
| PATCH | `/returns/:id/confirm` | ADMIN, WAREHOUSE_MANAGER | Kho xác nhận đã nhận hàng trả |
| PATCH | `/returns/:id/cancel` | ADMIN, STORE_MANAGER | Huỷ phiếu trả |

### Sales → `/api/sales`

| Method | Path | Quyền | Chức năng | Ghi chú phạm vi |
|---|---|---|---|---|
| GET | `/sales` | ALL_STAFF | Danh sách phiếu bán | STORE_STAFF chỉ thấy đơn mình tạo; STORE_MANAGER thấy cả cửa hàng |
| GET | `/sales/sellable-products` | STORE_SIDE | Mặt hàng còn tồn tại cửa hàng | Dùng đổ ô chọn khi lập đơn |
| GET | `/sales/sellers` | BACK_OFFICE | Người bán thực sự có phiếu | Lọc theo `storeId` (admin/kho) |
| GET | `/sales/:id` | ALL_STAFF | Chi tiết phiếu bán | Kèm người bán + vai trò |
| POST | `/sales` | STORE_SIDE | Tạo đơn bán (1 đơn = 1 hoá đơn) | Cửa hàng lấy từ token |
| PATCH | `/sales/:id/cancel` | ADMIN, STORE_MANAGER | Huỷ phiếu, hoàn tồn | **Bắt buộc nhập lý do** |

### Dashboard → `/api/dashboard`

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/dashboard/summary` | BACK_OFFICE | Doanh thu, số phiếu, chờ duyệt, tồn thấp |
| GET | `/dashboard/revenue-by-store` | BACK_OFFICE | Doanh thu theo từng cửa hàng |
| GET | `/dashboard/revenue-trend` | BACK_OFFICE | Xu hướng doanh thu theo ngày/tháng |
| GET | `/dashboard/category-structure` | BACK_OFFICE | Cơ cấu nhóm hàng xuất kho |
| GET | `/dashboard/top-products` | BACK_OFFICE | Top sản phẩm theo doanh thu/số lượng |

## 6. Bản đồ giao diện

| Trang | File HTML | File JS | API sử dụng |
|---|---|---|---|
| Đăng nhập | `login.html` | `login.js` | `POST /auth/login`, `GET /auth/profile` |
| Tổng quan | `dashboard.html` | `dashboard.js` | 4 API dashboard |
| Danh mục | `catalogs.html` | `catalogs.js` | CRUD `/categories`, `/units`, `/locations` |
| Sản phẩm | `products.html` | `products.js` | `/products`, `/categories`, `/units` |
| Người dùng | `users.html` | `users.js` | CRUD `/users`, `GET /locations` |
| Tồn kho | `inventories.html` | `inventories.js` | `/inventories`, `/inventories/history`, `/locations` |
| Nhập kho | `stock-imports.html` | `stock-imports.js` | `/stock-imports`, `/products`, `/locations` |
| Đề nghị cấp hàng | `requisitions.html` | `requisitions.js` | `/requisitions`, `POST /deliveries`, `/products` |
| Phiếu xuất kho | `deliveries.html` | `deliveries.js` | `/deliveries` + approve/confirm/supplement/cancel |
| Trả hàng | `returns.html` | `returns.js` | `/returns` + approve/reject/confirm/cancel |
| Bán hàng / Phiếu bán hàng | `sales.html` | `sales.js` | `/sales`, `/sales/sellable-products`, `/sales/sellers`, `/locations` |

### Menu theo vai trò (`layout.js`)

| Vai trò | Menu nhìn thấy |
|---|---|
| ADMIN | Tổng quan · Nhóm hàng & ĐVT · Sản phẩm · Người dùng · Tồn kho · Nhập kho · Đề nghị · Phiếu xuất · Trả hàng · **Báo cáo → Phiếu bán hàng** |
| WAREHOUSE_MANAGER | Tổng quan · Nhóm hàng & ĐVT · Sản phẩm · Tồn kho · Nhập kho · Đề nghị · Phiếu xuất · Trả hàng · **Báo cáo → Phiếu bán hàng** |
| STORE_MANAGER | Tổng quan · Nhóm hàng & ĐVT · Sản phẩm · Tồn kho · Đề nghị · Phiếu xuất · Trả hàng · Nghiệp vụ → **Bán hàng** |
| STORE_STAFF | Nhóm hàng & ĐVT · Sản phẩm · Tồn kho · Nghiệp vụ → **Bán hàng** |

## 7. Enum nghiệp vụ

| Enum | Giá trị |
|---|---|
| `Role` | ADMIN, WAREHOUSE_MANAGER, STORE_MANAGER, STORE_STAFF |
| `LocationType` | WAREHOUSE, STORE |
| `RequisitionStatus` | PENDING, APPROVED, DELIVERY_CREATED, REJECTED, FULFILLED, CANCELLED |
| `DeliveryStatus` | PENDING, APPROVED, RECEIVED, CANCELLED |
| `ReturnStatus` | PENDING, APPROVED, RECEIVED, REJECTED, CANCELLED |
| `ReturnReason` | DAMAGED, EXPIRED, WRONG_ITEM, EXCESS, OTHER |
| `SaleStatus` | RECORDED, CANCELLED |
| `InventoryTransactionType` | IMPORT, DELIVERY_OUT, DELIVERY_IN, RETURN_OUT, RETURN_IN, SALE |

## 8. Bảng dữ liệu chính

| Entity | Bảng | Cột quan trọng | Quan hệ |
|---|---|---|---|
| `User` | `users` | `username`, `passwordHash`, `fullName`, `role`, `locationId`, `isActive` | → Location |
| `Location` | `locations` | `code`, `name`, `type`, `isActive` | → User |
| `Category` | `categories` | `name` | → Product |
| `Unit` | `units` | `name` | → ProductUnit |
| `Product` | `products` | `sku`, `name`, `categoryId`, `baseUnitId`, `isActive` | → Category, Unit, ProductUnit |
| `ProductUnit` | `product_units` | `productId`, `unitId`, `factor`, `price` | → Product, Unit |
| `Inventory` | `inventories` | `locationId`, `productId`, `quantity` (ĐVT cơ bản) | → Location, Product |
| `InventoryTransaction` | `inventory_transactions` | `locationId`, `productId`, `quantityChange`, `type`, `refType`, `refId` | → Location, Product |
| `StockImport` | `stock_imports` | `code`, `locationId`, `createdBy` | → Location, StockImportItem |
| `StockImportItem` | `stock_import_items` | `importId`, `productId`, `unitId`, `quantity`, `baseQuantity` | → StockImport, Product, Unit |
| `Requisition` | `requisitions` | `code`, `storeId`, `status`, `createdBy` | → Location, RequisitionItem |
| `RequisitionItem` | `requisition_items` | `requisitionId`, `productId`, `unitId`, `quantity`, `approvedQuantity` | → Requisition, Product, Unit |
| `Delivery` | `deliveries` | `code`, `requisitionId`, `warehouseId`, `storeId`, `status`, `parentDeliveryId` | → Requisition, Location, DeliveryItem |
| `DeliveryItem` | `delivery_items` | `deliveryId`, `productId`, `unitId`, `quantity`, `receivedQuantity` | → Delivery, Product, Unit |
| `StockReturn` | `returns` | `code`, `storeId`, `warehouseId`, `status`, `reason` | → Location, StockReturnItem |
| `StockReturnItem` | `return_items` | `returnId`, `productId`, `unitId`, `quantity` | → StockReturn, Product, Unit |
| `Sale` | `sales` | `code`, `storeId`, `saleDate`, `status`, `totalRevenue`, `createdBy`, `cancelReason`, `cancelledBy`, `cancelledAt` | → Location, User, SaleItem |
| `SaleItem` | `sale_items` | `saleId`, `productId`, `unitId`, `quantity`, `baseQuantity`, `unitPrice` (snapshot), `revenue` | → Sale, Product, Unit |

Chi tiết đầy đủ cột và khoá ngoại: xem [erd.md](./erd.md).

## 9. Luồng nghiệp vụ chính

### 9.1 Cấp hàng: Đề nghị → Xuất kho → Nhận hàng

```text
[STORE_MANAGER]  POST /requisitions                 → PENDING
[ADMIN|KHO]      PATCH /requisitions/:id/approve    → APPROVED (có thể giảm số lượng)
[ADMIN|KHO]      POST /deliveries                  → PENDING (KHÔNG trừ tồn)
[ADMIN|KHO]      PATCH /deliveries/:id/approve      → APPROVED (TRỪ tồn kho trung tâm)
[STORE_MANAGER]  PATCH /deliveries/:id/confirm      → RECEIVED  (CỘNG tồn cửa hàng theo số thực nhận)
[ADMIN|KHO]      POST /deliveries/:id/supplement    → phiếu bổ sung cho phần thiếu/hỏng
```

Điểm cốt lõi: **duyệt đề nghị không tự tạo phiếu xuất** — đây là thao tác thủ công có chủ đích
để kho kiểm soát số lượng thực xuất.

### 9.2 Trả hàng

```text
[STORE_MANAGER]  POST /returns                  → PENDING   (chưa đổi tồn)
[ADMIN|KHO]      PATCH /returns/:id/approve     → APPROVED  (TRỪ tồn cửa hàng)
[ADMIN|KHO]      PATCH /returns/:id/confirm     → RECEIVED  (CỘNG tồn kho trung tâm)
```

### 9.3 Bán hàng tại quầy

```text
[STORE_SIDE]  GET  /sales/sellable-products   → mặt hàng còn tồn tại cửa hàng
[STORE_SIDE]  POST /sales                     → RECORDED (trừ tồn + snapshot giá trong 1 transaction)
[ADMIN|CH]    PATCH /sales/:id/cancel          → CANCELLED (hoàn tồn, BẮT BUỘC lý do)
```

- Giá lấy từ `product_units.price` tại thời điểm lưu và **không đổi** khi sửa giá sau này.
- Nhân viên chỉ thấy đơn do chính mình tạo (`createdBy = user.id` và `storeId = user.locationId`).
- Mọi thay đổi tồn kho đều đi qua `InventoriesService.adjustStock` và bị chặn nếu âm.

### 9.4 Nhập kho

```text
[ADMIN|KHO]  POST /stock-imports  → tạo phiếu + CỘNG tồn kho trung tâm trong 1 transaction
```

## 10. Phân quyền — nguyên tắc deny-by-default

`RolesGuard` chặn 403 với **mọi endpoint không khai báo `@Roles(...)`**, trừ endpoint có `@Public()`.
Nhờ vậy khi thêm vai trò mới, vai trò đó **không tự động có quyền** — phải được thêm tay vào
từng endpoint. Đây là lý do mỗi controller đều phải khai báo quyền tường minh.

Ngoài chặn ở route, service còn chặn ở **tầng dữ liệu**:

| Service | Cơ chế giới hạn |
|---|---|
| `sales` | Ép `storeId` + `createdBy` từ token cho STORE_STAFF; STORE_MANAGER ép `storeId` |
| `inventories` | `resolveLocationId` ép STORE_SIDE về cửa hàng của mình |
| `locations` | `resolveScopedLocationId` ẩn địa điểm khác với STORE_SIDE |
| `dashboard` | `resolveStoreId` chặn STORE_STAFF và ép STORE_MANAGER |

## 11. Quy ước code

| Quy ước | Nội dung |
|---|---|
| Comment | Mô tả **nghiệp vụ và lý do ngăn lỗi**, không mô tả lại câu code |
| JSDoc | Dùng cho hàm public quan trọng; nêu rõ điều kiện, phạm vi, tác dụng phụ |
| Transaction | Mọi thay đổi tồn kho phải nằm trong `dataSource.transaction` |
| Tồn kho | Luôn lưu theo **ĐVT cơ bản**, quy đổi qua `toBaseQuantity` |
| Tiền | Làm tròn qua `roundMoney`; doanh thu tính bằng `calculateRevenue` |
| Phạm vi dữ liệu | Không tin `storeId`/`locationId` từ client; lấy từ token |
| Frontend | Mỗi trang 1 file JS trong `public/assets/js/pages/`, gọi API qua `api.js` |

## 12. Kiểm thử

| Loại | File | Nội dung |
|---|---|---|
| Unit | `src/common/utils/revenue.spec.ts` | Tính doanh thu, làm tròn tiền |
| Unit | `src/common/utils/unit-conversion.spec.ts` | Quy đổi ĐVT, chặn giá trị âm |
| E2E | `scripts/e2e-phase2.ps1` | Luồng kho: đề nghị → xuất → nhận → trả → bổ sung |
| E2E | `scripts/e2e-phase3.ps1` | Luồng bán hàng và dashboard |
| E2E | `scripts/test-role-matrix.ps1` | Ma trận phân quyền 4 vai trò × 18 nhóm API |
| E2E | `scripts/test-sellable.ps1` | Hàng còn tồn, người bán, phạm vi cửa hàng |
| E2E | `scripts/test-sales-audit.ps1` | Huỷ phiếu có lý do, kiểm toán, hoàn tồn |

Chạy toàn bộ:

```powershell
npm run build
npm test
npm run seed
powershell -ExecutionPolicy Bypass -File scripts\e2e-phase2.ps1
powershell -ExecutionPolicy Bypass -File scripts\e2e-phase3.ps1
powershell -ExecutionPolicy Bypass -File scripts\test-role-matrix.ps1
```

## 13. Tra cứu nhanh theo câu hỏi

| Câu hỏi | Xem ở đâu |
|---|---|
| API này của module nào? | Mục 5 — bảng endpoint |
| Trang này gọi API gì? | Mục 6 — bản đồ giao diện |
| Ai được gọi API này? | Cột **Quyền** ở mục 5 |
| Tồn kho bị thay đổi ở những đâu? | Mục 9 — 4 luồng nghiệp vụ |
| Bảng này có cột gì? | Mục 8 và `docs/erd.md` |
| Vì sao nhân viên không thấy dữ liệu? | Mục 10 — chặn ở tầng dữ liệu |
| Vai trò nào thấy menu nào? | Mục 6 — menu theo vai trò |
