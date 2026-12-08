# Tóm tắt chức năng — tra cứu nhanh cho vấn đáp

> Mục đích: trả lời nhanh câu hỏi **"chức năng này nằm ở file/class nào?"** khi thầy xem dự án.
> Mọi đường dẫn tính từ thư mục gốc dự án. Mỗi module backend luôn có 3 file:
> `*.module.ts` (đăng ký), `*.controller.ts` (khai báo endpoint), `*.service.ts` (xử lý nghiệp vụ).

---

## 1. Tổng quan trong 30 giây

| Hạng mục | Số lượng |
|---|---|
| Backend TypeScript | 143 file (~8.800 dòng) |
| Frontend (không tính vendor) | 15 file JS (~2.700 dòng) + 11 trang HTML |
| Module nghiệp vụ | 13 |
| Entity / bảng dữ liệu | 18 |
| Endpoint REST | 65 |
| DTO | 42 |
| Enum nghiệp vụ | 8 |

**Công nghệ:** NestJS 11 · TypeORM 0.3 · MySQL 8 · JWT (access + refresh trong cookie httpOnly) · Passport · bcryptjs · class-validator · Winston · frontend HTML/ES Module thuần + Bootstrap local.

**Bài toán:** ERP cho chuỗi tạp hoá gồm **2 kho** (`KHO_TT` kho trung tâm, `KHO_2` kho phụ) và **nhiều cửa hàng**: nhập kho → đề nghị cấp hàng → xuất kho → nhận hàng → trả hàng → bán tại quầy → báo cáo. Mọi chứng từ cấp hàng gắn với một kho cụ thể (multi-warehouse, xem `docs/ke-hoach-trien-khai-da-kho.md`).

---

## 2. Cấu trúc thư mục

```text
src/
├── main.ts                     khởi động app (prefix /api, static public, pipe/filter/interceptor)
├── app.module.ts               module gốc: config, TypeORM, Winston, 13 module, 2 guard toàn cục
├── config/                     configuration.ts (map .env), env.validation.ts (bắt buộc biến môi trường)
├── common/
│   ├── enums/                  8 enum nghiệp vụ
│   ├── constants/role-groups.ts  nhóm vai trò khi khai báo quyền
│   ├── utils/                  unit-conversion.ts, revenue.ts (+ 2 file .spec.ts)
│   └── transformers/           decimal.transformer.ts
├── entities/                   18 entity + index.ts (mảng entities cho TypeORM)
├── modules/                    13 module nghiệp vụ
├── guards/                     jwt-auth, local-auth, roles
├── decorators/                 @Roles, @Public, @CurrentUser
├── passport/                   local.strategy.ts, jwt.strategy.ts
├── interceptors/               transform.interceptor.ts
├── exceptions/                 http-exception.filter.ts
├── middleware/                 logger.middleware.ts
├── logger/                     winston.logger.ts
└── database/                   create-database.ts, data-source.ts, seeds/
public/                         11 trang HTML + assets/js (api, auth, layout, ui, pages/*)
docs/                           tài liệu phân tích, ERD, kiến trúc, kịch bản demo
scripts/                        script E2E PowerShell + script sinh báo cáo
```

---

## 3. BẢNG TRA CỨU CHÍNH: chức năng → file

### 3.1 Nhóm xác thực & tài khoản

| Chức năng | File chính | Hàm / class |
|---|---|---|
| Đăng nhập | `src/modules/auth/auth.controller.ts` → `auth.service.ts` | `login()` → `validateUser()`, `login()` |
| So khớp mật khẩu bcrypt | `src/modules/auth/auth.service.ts` | `validateUser()` |
| Làm mới access token | `src/modules/auth/auth.controller.ts` + `auth.service.ts` | `refresh()` |
| Đăng xuất (thu hồi refresh token) | `src/modules/auth/auth.controller.ts` + `auth.service.ts` | `logout()` |
| Xem hồ sơ bản thân | `src/modules/auth/auth.controller.ts` | `profile()` |
| Set/xoá cookie httpOnly | `src/modules/auth/auth.controller.ts` | `setAuthCookies()`, `clearAuthCookies()` |
| Tên cookie & thời hạn | `src/modules/auth/auth.constants.ts` | `ACCESS_TOKEN_COOKIE`, `REFRESH_TOKEN_COOKIE` |
| Nội dung token | `src/modules/auth/interfaces/jwt-payload.interface.ts` | `JwtPayload` |
| Đăng nhập bằng username/password | `src/passport/local.strategy.ts` | `LocalStrategy.validate()` |
| Xác thực mọi request bằng JWT | `src/passport/jwt.strategy.ts` | `JwtStrategy.validate()` |
| Chặn request chưa đăng nhập | `src/guards/jwt-auth.guard.ts` | `JwtAuthGuard.canActivate()` |
| Phân quyền theo vai trò | `src/guards/roles.guard.ts` | `RolesGuard.canActivate()` |
| Quản lý tài khoản (CRUD) | `src/modules/users/users.controller.ts` → `users.service.ts` | `findAll`, `create`, `update`, `remove` |
| Băm mật khẩu khi tạo/sửa user | `src/modules/users/users.service.ts` | `create()`, `update()` |
| Gán cửa hàng đúng loại theo vai trò | `src/modules/users/users.service.ts` | `resolveLocation()` |
| Ẩn mật khẩu/hash khi trả về | `src/modules/users/users.service.ts` | `toPublicUser()` |

### 3.2 Nhóm danh mục

| Chức năng | File chính | Hàm |
|---|---|---|
| Quản lý kho/cửa hàng | `src/modules/locations/locations.controller.ts` → `locations.service.ts` | `findAll`, `findOne`, `create`, `update`, `remove` |
| Giới hạn xem theo cửa hàng | `src/modules/locations/locations.service.ts` | `resolveScopedLocationId()` |
| Quản lý nhóm hàng | `src/modules/categories/categories.controller.ts` → `categories.service.ts` | `findAll`, `create`, `update`, `remove` |
| Chặn xoá nhóm còn sản phẩm | `src/modules/categories/categories.service.ts` | `remove()` |
| Quản lý đơn vị tính | `src/modules/units/units.controller.ts` → `units.service.ts` | `findAll`, `create`, `update`, `remove` |
| Chặn xoá ĐVT đang được dùng | `src/modules/units/units.service.ts` | `remove()` |
| Quản lý sản phẩm + quy đổi ĐVT + giá | `src/modules/products/products.controller.ts` → `products.service.ts` | `create()`, `update()` |
| Kiểm tra ĐVT cơ bản (hệ số 1, có trong danh sách) | `src/modules/products/products.service.ts` | `validateUnits()` |

### 3.3 Nhóm tồn kho

| Chức năng | File chính | Hàm |
|---|---|---|
| Xem số tồn theo địa điểm | `src/modules/inventories/inventories.controller.ts` → `inventories.service.ts` | `findAll()` |
| Xem lịch sử giao dịch (thẻ kho) | `src/modules/inventories/inventories.service.ts` | `findHistory()` |
| **Thay đổi tồn kho (hàm duy nhất)** | `src/modules/inventories/inventories.service.ts` | **`adjustStock()`** |
| Chặn tồn kho âm | `src/modules/inventories/inventories.service.ts` | `adjustStock()` (ném `BadRequestException`) |
| Ép phạm vi cửa hàng khi xem tồn | `src/modules/inventories/inventories.service.ts` | `resolveLocationId()` |
| Nhập kho (cộng tồn kho của kho chỉ định trên phiếu) | `src/modules/stock-imports/stock-imports.controller.ts` → `stock-imports.service.ts` | `create()` |
| Sinh mã phiếu nhập `PN...` | `src/modules/stock-imports/stock-imports.service.ts` | `generateCode()` |

### 3.4 Nhóm cấp hàng (luồng chính của đồ án)

| Chức năng | File chính | Hàm |
|---|---|---|
| **Tạo đề nghị cấp hàng** | `src/modules/requisitions/requisitions.controller.ts` → `requisitions.service.ts` | `create()` |
| Lấy cửa hàng từ token (không tin client) | `src/modules/requisitions/requisitions.service.ts` | `create()` |
| **Duyệt đề nghị (có thể giảm số lượng)** | `src/modules/requisitions/requisitions.service.ts` | `approve()` |
| Từ chối đề nghị (kèm lý do) | `src/modules/requisitions/requisitions.service.ts` | `reject()` |
| Huỷ đề nghị | `src/modules/requisitions/requisitions.service.ts` | `cancel()` |
| Sinh mã đề nghị `DN...` | `src/modules/requisitions/requisitions.service.ts` | `generateCode()` |
| **Tạo phiếu xuất từ đề nghị đã duyệt** | `src/modules/deliveries/deliveries.controller.ts` → `deliveries.service.ts` | `create()` |
| **Duyệt phiếu xuất (trừ tồn kho theo `warehouseId` của phiếu)** | `src/modules/deliveries/deliveries.service.ts` | `approve()` |
| **Cửa hàng xác nhận thực nhận (cộng tồn cửa hàng)** | `src/modules/deliveries/deliveries.service.ts` | `confirm()` |
| **Tạo phiếu xuất bổ sung cho phần thiếu** | `src/modules/deliveries/deliveries.service.ts` | `supplement()` |
| Huỷ phiếu xuất | `src/modules/deliveries/deliveries.service.ts` | `cancel()` |
| Sinh mã phiếu xuất `PX...` | `src/modules/deliveries/deliveries.service.ts` | `generateCode()` |

### 3.5 Nhóm trả hàng

| Chức năng | File chính | Hàm |
|---|---|---|
| **Tạo phiếu trả hàng (kèm lý do)** | `src/modules/returns/returns.controller.ts` → `returns.service.ts` | `create()` |
| **Duyệt phiếu trả (trừ tồn cửa hàng)** | `src/modules/returns/returns.service.ts` | `approve()` |
| Từ chối phiếu trả | `src/modules/returns/returns.service.ts` | `reject()` |
| **Kho xác nhận đã nhận (cộng tồn kho)** | `src/modules/returns/returns.service.ts` | `confirm()` |
| Huỷ phiếu trả | `src/modules/returns/returns.service.ts` | `cancel()` |
| Sinh mã phiếu trả `PT...` | `src/modules/returns/returns.service.ts` | `generateCode()` |

### 3.6 Nhóm bán hàng

| Chức năng | File chính | Hàm |
|---|---|---|
| **Tạo đơn bán (1 đơn = 1 hoá đơn)** | `src/modules/sales/sales.controller.ts` → `sales.service.ts` | `create()` |
| Snapshot đơn giá theo ĐVT | `src/modules/sales/sales.service.ts` | `prepareItems()` |
| **Huỷ phiếu bán (bắt buộc lý do, hoàn tồn)** | `src/modules/sales/sales.service.ts` | `cancel()` |
| Danh mục hàng còn tồn để lập đơn | `src/modules/sales/sales.service.ts` | `findSellableProducts()` |
| Danh sách người bán để đối soát | `src/modules/sales/sales.service.ts` | `findSellers()` |
| Phạm vi xem theo vai trò | `src/modules/sales/sales.service.ts` | `findAll()`, `assertCanView()` |
| Gắn tên/vai trò người bán vào phiếu | `src/modules/sales/sales.service.ts` | `attachCreators()` |
| Sinh mã phiếu bán `BH...` | `src/modules/sales/sales.service.ts` | `generateCode()` |

### 3.7 Nhóm báo cáo

| Chức năng | File chính | Hàm |
|---|---|---|
| Tổng quan (doanh thu, số phiếu chờ, tồn thấp) | `src/modules/dashboard/dashboard.controller.ts` → `dashboard.service.ts` | `summary()` |
| Doanh thu theo cửa hàng | `src/modules/dashboard/dashboard.service.ts` | `revenueByStore()` |
| Xu hướng doanh thu theo ngày/tháng | `src/modules/dashboard/dashboard.service.ts` | `revenueTrend()` |
| Cơ cấu nhóm hàng xuất kho | `src/modules/dashboard/dashboard.service.ts` | `categoryStructure()` |
| Top sản phẩm | `src/modules/dashboard/dashboard.service.ts` | `topProducts()` |
| Ngưỡng tồn thấp (= 20) | `src/modules/dashboard/dashboard.service.ts` | hằng `LOW_STOCK_THRESHOLD` |
| Chặn nhân viên xem báo cáo | `src/modules/dashboard/dashboard.service.ts` | `resolveStoreId()` |

### 3.8 Hạ tầng dùng chung

| Chức năng | File | Ghi chú |
|---|---|---|
| Quy đổi ĐVT về ĐVT cơ bản | `src/common/utils/unit-conversion.ts` | `toBaseQuantity(quantity, factor)` |
| Làm tròn tiền / tính doanh thu | `src/common/utils/revenue.ts` | `roundMoney()`, `calculateRevenue()` |
| Đọc DECIMAL thành number | `src/common/transformers/decimal.transformer.ts` | `decimalTransformer` |
| Nhóm vai trò | `src/common/constants/role-groups.ts` | `ALL_STAFF`, `BACK_OFFICE`, `WAREHOUSE_SIDE`, `STORE_SIDE` |
| Bọc response `{ success, data }` | `src/interceptors/transform.interceptor.ts` | `TransformInterceptor` |
| Chuẩn hoá lỗi trả về client | `src/exceptions/http-exception.filter.ts` | `AllExceptionsFilter` |
| Log request | `src/middleware/logger.middleware.ts` | `LoggerMiddleware` |
| Cấu hình log ra file | `src/logger/winston.logger.ts` | `winstonConfig` |
| Kiểm tra biến môi trường | `src/config/env.validation.ts` | `validateEnv()` |
| Script tạo database | `src/database/create-database.ts` | `npm run db:create` |
| Nạp dữ liệu mẫu | `src/database/seeds/seed.ts` | `npm run seed` |

### 3.9 Frontend

| Chức năng | File | Ghi chú |
|---|---|---|
| Gọi API + tự refresh khi 401 | `public/assets/js/api.js` | `api.get/post/patch/del`, `refreshSession()` |
| Quản lý phiên, kiểm tra quyền | `public/assets/js/auth.js` | `requireAuth()`, `hasRole()`, `HOME_BY_ROLE` |
| Menu sidebar theo vai trò | `public/assets/js/layout.js` | `mountLayout()`, `NAV_SECTIONS` |
| Định dạng tiền/số/ngày, toast, modal | `public/assets/js/ui.js` | `formatCurrency`, `toast`, `confirmDialog`… |
| Trang đăng nhập | `public/login.html` → `public/assets/js/pages/login.js` | |
| Trang tổng quan | `public/assets/js/pages/dashboard.js` | |
| Trang danh mục (nhóm hàng, ĐVT, kho) | `public/assets/js/pages/catalogs.js` | |
| Trang sản phẩm | `public/assets/js/pages/products.js` | |
| Trang người dùng | `public/assets/js/pages/users.js` | |
| Trang tồn kho | `public/assets/js/pages/inventories.js` | |
| Trang nhập kho | `public/assets/js/pages/stock-imports.js` | |
| Trang đề nghị cấp hàng | `public/assets/js/pages/requisitions.js` | |
| Trang phiếu xuất kho | `public/assets/js/pages/deliveries.js` | |
| Trang trả hàng | `public/assets/js/pages/returns.js` | |
| Trang bán hàng | `public/assets/js/pages/sales.js` | |

---

## 4. Bốn luồng nghiệp vụ cốt lõi (nên nhớ kỹ)

### 4.1 Luồng cấp hàng — trọng tâm đồ án

```text
[STORE_MANAGER]  POST /requisitions                → PENDING
[ADMIN|KHO]      PATCH /requisitions/:id/approve   → APPROVED (có thể giảm số lượng)
[ADMIN|KHO]      POST /deliveries                 → PENDING  (CHƯA trừ tồn)
[ADMIN|KHO]      PATCH /deliveries/:id/approve     → APPROVED (TRỪ tồn kho theo warehouseId của phiếu)
[STORE_MANAGER]  PATCH /deliveries/:id/confirm     → RECEIVED (CỘNG tồn cửa hàng theo số thực nhận)
[ADMIN|KHO]      POST /deliveries/:id/supplement   → phiếu bổ sung cho phần thiếu
```

**3 điểm ăn điểm khi bị hỏi:**

1. **Duyệt đề nghị KHÔNG tự tạo phiếu xuất** — cố ý để kho kiểm soát số lượng thực xuất (`requisitions.service.ts` → `approve()`).
2. **Tạo phiếu xuất CHƯA trừ tồn** — chỉ trừ ở bước duyệt phiếu xuất (`deliveries.service.ts` → `create()` vs `approve()`).
3. **Nhận hàng ghi số thực nhận**, phần chênh lệch sinh ra phiếu xuất bổ sung qua `parentDeliveryId` (`deliveries.service.ts` → `confirm()`, `supplement()`).

Bảng trạng thái tương ứng: `RequisitionStatus`, `DeliveryStatus` trong `src/common/enums/`.

### 4.2 Luồng trả hàng (ngược chiều cấp hàng)

```text
[STORE_MANAGER]  POST /returns                 → PENDING   (chưa đổi tồn)
[ADMIN|KHO]      PATCH /returns/:id/approve    → APPROVED  (TRỪ tồn cửa hàng)
[ADMIN|KHO]      PATCH /returns/:id/confirm    → RECEIVED  (CỘNG tồn kho theo warehouseId của phiếu xuất gốc)
```

File: `src/modules/returns/returns.service.ts` — lý do trả là enum `ReturnReason`, bắt buộc khi tạo phiếu.

### 4.3 Luồng bán hàng tại quầy

```text
[CH]  GET  /sales/sellable-products  → mặt hàng còn tồn tại cửa hàng
[CH]  POST /sales                    → RECORDED (snapshot giá + trừ tồn, 1 transaction)
[ADMIN|CH] PATCH /sales/:id/cancel   → CANCELLED (hoàn tồn, BẮT BUỘC lý do)
```

- Giá lấy từ `product_units.price` lúc lưu → **sửa giá sau này không làm đổi doanh thu lịch sử** (`sale-item.entity.ts` cột `unitPrice`).
- Nhân viên chỉ thấy đơn mình tạo; quản lý cửa hàng thấy cả cửa hàng (`sales.service.ts` → `findAll()`).
- Huỷ phiếu lưu `cancelReason`, `cancelledBy`, `cancelledAt` để **kiểm toán** (`sale.entity.ts`).

### 4.4 Luồng nhập kho

```text
[ADMIN|KHO]  POST /stock-imports → tạo phiếu PN... + CỘNG tồn kho của kho nhập (1 transaction)
```

File: `src/modules/stock-imports/stock-imports.service.ts` → `create()`.

---

## 5. Nguyên tắc quan trọng trong code

| Nguyên tắc | Nằm ở đâu | Nội dung |
|---|---|---|
| **Deny-by-default** | `src/guards/roles.guard.ts` | Endpoint không khai báo `@Roles(...)` bị chặn **403**, trừ khi có `@Public()`. Thêm vai trò mới không tự động có quyền. |
| **Mọi thay đổi tồn kho đi qua 1 hàm** | `src/modules/inventories/inventories.service.ts` → `adjustStock()` | Vừa cập nhật số tồn vừa ghi 1 dòng thẻ kho, chặn tồn âm. |
| **Tồn kho lưu theo ĐVT cơ bản** | `inventory.entity.ts` + `toBaseQuantity()` | Mọi dòng phiếu lưu song song `quantity` (theo ĐVT chọn) và `baseQuantity`. |
| **Không tin `storeId`/`locationId` từ client** | `sales`, `requisitions`, `returns`, `inventories`, `locations`, `dashboard` service | Lấy từ token; nếu client gửi khác thì bị ép lại hoặc bỏ qua. |
| **Phạm vi theo kho (multi-warehouse)** | `src/common/warehouse/warehouse-scope.ts` → `buildWarehouseScope()` | QL kho chỉ thấy chứng từ của kho mình quản lý (`user.locationId`); cửa hàng chỉ thấy kho được gán; `warehouseId` phiếu xuất lấy từ đề nghị, phiếu trả lấy từ phiếu xuất gốc — không chọn "kho active đầu tiên". |
| **Transaction khi đổi tồn** | 5 service kho/trả/bán | `dataSource.transaction(...)` để không lưu nửa vời khi tồn không đủ. |
| **Snapshot giá** | `sales.service.ts` → `prepareItems()` | Doanh thu lịch sử bất biến. |
| **Mã phiếu theo ngày** | `generateCode()` ở 5 service | `PN` nhập · `DN` đề nghị · `PX` xuất · `PT` trả · `BH` bán + `YYYYMMDD` + số thứ tự. |

---

## 6. Ma trận phân quyền (ai làm được gì)

Ký hiệu: `A` = ADMIN · `K` = WAREHOUSE_MANAGER (quản lý kho) · `C` = STORE_MANAGER (quản lý cửa hàng) · `N` = STORE_STAFF (nhân viên bán hàng).

| Nhóm chức năng | A | K | C | N |
|---|:--:|:--:|:--:|:--:|
| Đăng nhập / profile / logout | ✓ | ✓ | ✓ | ✓ |
| Quản lý tài khoản | ✓ | | | |
| Tạo/sửa kho, nhóm hàng, ĐVT, sản phẩm | ✓ | | | |
| Xem danh mục, sản phẩm | ✓ | ✓ | ✓ | ✓ |
| Xem tồn kho | ✓ | ✓ | ✓ (CH mình) | ✓ (CH mình) |
| Xem lịch sử giao dịch (thẻ kho) | ✓ | ✓ | ✓ | |
| Nhập kho | ✓ | ✓ | | |
| Tạo đề nghị cấp hàng | | | ✓ | |
| Duyệt / từ chối đề nghị | ✓ | ✓ | | |
| Xem đề nghị, phiếu xuất, phiếu trả | ✓ | ✓ | ✓ (CH mình) | |
| Tạo / duyệt / huỷ phiếu xuất | ✓ | ✓ | | |
| Xác nhận nhận hàng | ✓ | | ✓ (CH mình) | |
| Tạo phiếu trả hàng | | | ✓ | |
| Duyệt / xác nhận nhận hàng trả | ✓ | ✓ | | |
| Bán hàng tại quầy | | | ✓ | ✓ |
| Xem phiếu bán | ✓ (tất cả) | ✓ (tất cả) | ✓ (CH mình) | ✓ (chỉ đơn mình) |
| Huỷ phiếu bán | ✓ | | ✓ (CH mình) | |
| Xem dashboard / báo cáo | ✓ | ✓ | ✓ (CH mình) | |

Chi tiết từng endpoint: xem mục 8 bên dưới hoặc `docs/architecture.md`.

---

## 7. Bảng dữ liệu (18 entity)

| Entity | Bảng | Ý nghĩa | File |
|---|---|---|---|
| `User` | `users` | Tài khoản, mật khẩu băm, vai trò, cửa hàng | `src/entities/user.entity.ts` |
| `Location` | `locations` | Kho / cửa hàng (`type`; cửa hàng có thể gắn kho cha qua `warehouseId`) | `src/entities/location.entity.ts` |
| `Category` | `categories` | Nhóm hàng | `src/entities/category.entity.ts` |
| `Unit` | `units` | Đơn vị tính | `src/entities/unit.entity.ts` |
| `Product` | `products` | Sản phẩm (SKU) | `src/entities/product.entity.ts` |
| `ProductUnit` | `product_units` | Quy đổi ĐVT + giá bán theo ĐVT | `src/entities/product-unit.entity.ts` |
| `Inventory` | `inventories` | Tồn hiện tại theo địa điểm (unique location+product) | `src/entities/inventory.entity.ts` |
| `InventoryTransaction` | `inventory_transactions` | Thẻ kho (mọi biến động tồn) | `src/entities/inventory-transaction.entity.ts` |
| `StockImport` | `stock_imports` | Phiếu nhập kho | `src/entities/stock-import.entity.ts` |
| `StockImportItem` | `stock_import_items` | Dòng phiếu nhập | `src/entities/stock-import-item.entity.ts` |
| `Requisition` | `requisitions` | Đề nghị cấp hàng | `src/entities/requisition.entity.ts` |
| `RequisitionItem` | `requisition_items` | Dòng đề nghị + số duyệt | `src/entities/requisition-item.entity.ts` |
| `Delivery` | `deliveries` | Phiếu xuất kho (+ `parentDeliveryId` cho phiếu bổ sung) | `src/entities/delivery.entity.ts` |
| `DeliveryItem` | `delivery_items` | Dòng xuất + số thực nhận | `src/entities/delivery-item.entity.ts` |
| `StockReturn` | `returns` | Phiếu trả hàng | `src/entities/stock-return.entity.ts` |
| `StockReturnItem` | `return_items` | Dòng trả hàng | `src/entities/stock-return-item.entity.ts` |
| `Sale` | `sales` | Phiếu bán (hoá đơn) + dấu vết huỷ | `src/entities/sale.entity.ts` |
| `SaleItem` | `sale_items` | Dòng bán + giá snapshot | `src/entities/sale-item.entity.ts` |

Sơ đồ quan hệ chi tiết: `docs/erd.md`.

---

## 8. Bảng endpoint (65 endpoint, tiền tố `/api`)

### Auth — `src/modules/auth/auth.controller.ts`
| Method | Path | Quyền |
|---|---|---|
| POST | `/auth/login` | Public |
| POST | `/auth/refresh` | Public |
| POST | `/auth/logout` | Mọi vai trò |
| GET | `/auth/profile` | Mọi vai trò |

### Users — `src/modules/users/users.controller.ts`
| Method | Path | Quyền |
|---|---|---|
| GET | `/users` | ADMIN |
| GET | `/users/:id` | ADMIN |
| POST | `/users` | ADMIN |
| PATCH | `/users/:id` | ADMIN |
| DELETE | `/users/:id` | ADMIN |

### Locations / Categories / Units / Products
| Module | Endpoint | Quyền xem | Quyền ghi |
|---|---|---|---|
| `locations` | `GET /locations`, `GET /locations/:id` | Mọi vai trò | ADMIN |
| `categories` | `GET /categories`, `GET /categories/:id` | Mọi vai trò | ADMIN |
| `units` | `GET /units`, `GET /units/:id` | Mọi vai trò | ADMIN |
| `products` | `GET /products`, `GET /products/:id` | Mọi vai trò | ADMIN |

### Inventories — `src/modules/inventories/inventories.controller.ts`
| Method | Path | Quyền |
|---|---|---|
| GET | `/inventories` | Mọi vai trò (nhân viên bị ép về cửa hàng mình) |
| GET | `/inventories/history` | ADMIN, KHO, quản lý cửa hàng |

### Stock imports — `src/modules/stock-imports/stock-imports.controller.ts`
| Method | Path | Quyền |
|---|---|---|
| GET | `/stock-imports` | ADMIN, KHO |
| GET | `/stock-imports/:id` | ADMIN, KHO |
| POST | `/stock-imports` | ADMIN, KHO |

### Requisitions — `src/modules/requisitions/requisitions.controller.ts`
| Method | Path | Quyền |
|---|---|---|
| GET | `/requisitions` | ADMIN, KHO, quản lý cửa hàng |
| GET | `/requisitions/:id` | ADMIN, KHO, quản lý cửa hàng |
| POST | `/requisitions` | Quản lý cửa hàng |
| PATCH | `/requisitions/:id/approve` | ADMIN, KHO |
| PATCH | `/requisitions/:id/reject` | ADMIN, KHO |
| PATCH | `/requisitions/:id/cancel` | ADMIN, quản lý cửa hàng |

### Deliveries — `src/modules/deliveries/deliveries.controller.ts`
| Method | Path | Quyền |
|---|---|---|
| GET | `/deliveries`, `GET /deliveries/:id` | ADMIN, KHO, quản lý cửa hàng |
| POST | `/deliveries` | ADMIN, KHO |
| PATCH | `/deliveries/:id/approve` | ADMIN, KHO |
| PATCH | `/deliveries/:id/confirm` | ADMIN, quản lý cửa hàng |
| POST | `/deliveries/:id/supplement` | ADMIN, KHO |
| PATCH | `/deliveries/:id/cancel` | ADMIN, KHO |

### Returns — `src/modules/returns/returns.controller.ts`
| Method | Path | Quyền |
|---|---|---|
| GET | `/returns`, `GET /returns/:id` | ADMIN, KHO, quản lý cửa hàng |
| POST | `/returns` | Quản lý cửa hàng |
| PATCH | `/returns/:id/approve` | ADMIN, KHO |
| PATCH | `/returns/:id/reject` | ADMIN, KHO |
| PATCH | `/returns/:id/confirm` | ADMIN, KHO |
| PATCH | `/returns/:id/cancel` | ADMIN, quản lý cửa hàng |

### Sales — `src/modules/sales/sales.controller.ts`
| Method | Path | Quyền |
|---|---|---|
| GET | `/sales` | Mọi vai trò (phạm vi theo vai trò) |
| GET | `/sales/sellable-products` | Quản lý cửa hàng, nhân viên |
| GET | `/sales/sellers` | ADMIN, KHO, quản lý cửa hàng |
| GET | `/sales/:id` | Mọi vai trò (phạm vi theo vai trò) |
| POST | `/sales` | Quản lý cửa hàng, nhân viên |
| PATCH | `/sales/:id/cancel` | ADMIN, quản lý cửa hàng |

### Dashboard — `src/modules/dashboard/dashboard.controller.ts`
| Method | Path |
|---|---|
| GET | `/dashboard/summary` |
| GET | `/dashboard/revenue-by-store` |
| GET | `/dashboard/revenue-trend` |
| GET | `/dashboard/category-structure` |
| GET | `/dashboard/top-products` |

→ Tất cả chỉ dành cho khối văn phòng (ADMIN, KHO, quản lý cửa hàng); nhân viên bán hàng bị chặn 403.

---

## 9. Câu hỏi thầy hay hỏi — trả lời 1 câu + chỉ file

| Câu hỏi | Trả lời ngắn | File |
|---|---|---|
| "Tạo đề nghị cấp hàng nằm ở đâu?" | `POST /requisitions` → `RequisitionsService.create()`, cửa hàng lấy từ token | `src/modules/requisitions/requisitions.service.ts` |
| "Vì sao duyệt đề nghị không tự xuất kho?" | Cố ý tách bước để kho kiểm soát số lượng thực xuất | `requisitions.service.ts` → `approve()` |
| "Tồn kho bị thay đổi ở những chỗ nào?" | Chỉ một hàm `adjustStock()`; 5 nghiệp vụ gọi nó: nhập, duyệt xuất, nhận hàng, duyệt trả, nhận trả, bán/huỷ bán | `src/modules/inventories/inventories.service.ts` |
| "Làm sao biết tồn kho thay đổi vì lý do gì?" | Mỗi lần đổi tồn ghi 1 dòng `inventory_transactions` có `type` + `refType/refId` | `inventory-transaction.entity.ts`, enum `InventoryTransactionType` |
| "Phân quyền chặn ở đâu?" | 2 tầng: `RolesGuard` (route, deny-by-default) + service (phạm vi dữ liệu) | `src/guards/roles.guard.ts`, `sales.service.ts` → `findAll()` |
| "Vì sao nhân viên không thấy đơn của người khác?" | Service ép `createdBy = user.id` và `storeId = user.locationId` | `sales.service.ts` → `findAll()` |
| "Nếu thêm vai trò mới thì có tự có quyền không?" | Không — deny-by-default, phải khai báo `@Roles` cho từng endpoint | `src/guards/roles.guard.ts` |
| "Giá bán thay đổi có làm sai doanh thu cũ?" | Không — giá snapshot vào `sale_items.unit_price` | `sales.service.ts` → `prepareItems()` |
| "Vì sao huỷ phiếu bán bắt buộc lý do?" | Vừa hoàn tồn vừa loại phiếu khỏi doanh thu → cần dấu vết kiểm toán | `cancel-sale.dto.ts`, `sales.service.ts` → `cancel()` |
| "Một sản phẩm có nhiều đơn vị tính không?" | Có — bảng `product_units` (hệ số + giá riêng mỗi ĐVT) | `product-unit.entity.ts` |
| "Tồn kho lưu đơn vị nào?" | Luôn theo ĐVT cơ bản, quy đổi qua `toBaseQuantity` | `inventory.entity.ts`, `common/utils/unit-conversion.ts` |
| "Có chống tạo 2 phiếu xuất cho 1 đề nghị không?" | Có — kiểm tra `parentDeliveryId IS NULL` trước khi tạo phiếu chính | `deliveries.service.ts` → `create()` |
| "Phiếu xuất bổ sung liên kết thế nào?" | Trỏ về phiếu gốc qua `parentDeliveryId`, chỉ tạo được khi phiếu gốc đã RECEIVED | `delivery.entity.ts`, `deliveries.service.ts` → `supplement()` |
| "Transaction dùng ở đâu?" | 5 service có đổi tồn: nhập, xuất, trả, bán, đề nghị | `dataSource.transaction()` trong các service tương ứng |
| "Mã phiếu sinh thế nào?" | `<tiền tố><YYYYMMDD><STT 3 số>`, đếm theo ngày | `generateCode()` ở 5 service |
| "Token lưu ở đâu, an toàn không?" | Access + refresh trong cookie **httpOnly** (JS không đọc được), refresh lưu dạng hash bcrypt trong DB | `auth.controller.ts` → `setAuthCookies()`, `auth.service.ts` |
| "Access token hết hạn thì sao?" | Frontend tự gọi `/auth/refresh` khi gặp 401, chỉ 1 lần cho các request đồng thời | `public/assets/js/api.js` → `refreshSession()` |
| "Validation đầu vào ở đâu?" | `ValidationPipe` toàn cục + DTO class-validator; loại bỏ trường lạ | `src/main.ts`, `src/modules/*/dto/*.dto.ts` |
| "Lỗi trả về có thống nhất không?" | Có — `AllExceptionsFilter` + `TransformInterceptor` | `src/exceptions/`, `src/interceptors/` |
| "Frontend gọi API thế nào?" | Qua `api.js` (fetch + cookie), mỗi trang 1 file trong `pages/` | `public/assets/js/` |

---

## 10. Tài khoản & dữ liệu demo

| Username | Password | Vai trò | Cửa hàng |
|---|---|---|---|
| `admin` | `Admin@123` | ADMIN | — |
| `khohang` | `Kho@123` | Quản lý kho | KHO_TT |
| `kho2` | `Kho2@123` | Quản lý kho | KHO_2 |
| `ch01` / `ch02` / `ch03` | `Ch@123` | Quản lý cửa hàng | CH01 / CH02 (thuộc KHO_TT) · CH03 (thuộc KHO_2) |
| `nv01`, `nv02` | `Nv@123` | Nhân viên bán hàng | CH01 |
| `nv03` | `Nv@123` | Nhân viên bán hàng | CH02 |

Seed sẵn các trạng thái để demo: đề nghị chờ duyệt / đã duyệt / bị từ chối, phiếu xuất nhận thiếu, phiếu xuất bổ sung, phiếu trả chờ duyệt và đã nhận, **chuỗi multi-warehouse CH03 → KHO_2** (đề nghị `DN20261208007` → phiếu xuất `PX20261208006` → phiếu trả `PT20261208004` trả về đúng KHO_2). Chi tiết kịch bản: `docs/demo.md` và `docs/quy-trinh-demo.md`.

---

## 11. Lệnh chạy

```bash
npm install
npm run db:create     # tạo database từ .env
npm run seed          # nạp dữ liệu mẫu
npm run start:dev     # chạy dev, mặc định http://localhost:3000
npm run build         # biên dịch
npm test              # unit test (49 test)
```

E2E theo luồng nghiệp vụ (cần server đang chạy):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\e2e-phase2.ps1      # luồng kho
powershell -ExecutionPolicy Bypass -File scripts\e2e-phase3.ps1      # bán hàng + dashboard
powershell -ExecutionPolicy Bypass -File scripts\test-role-matrix.ps1 # ma trận phân quyền
powershell -ExecutionPolicy Bypass -File scripts\test-sellable.ps1    # hàng còn tồn
powershell -ExecutionPolicy Bypass -File scripts\test-sales-audit.ps1 # huỷ phiếu + kiểm toán
```

---

## 12. Tài liệu liên quan trong dự án

| File | Nội dung |
|---|---|
| `README.md` | Giới thiệu, cài đặt, danh sách API, ví dụ gọi |
| `docs/architecture.md` | Kiến trúc chi tiết, bản đồ module, endpoint, luồng |
| `docs/erd.md` | Sơ đồ quan hệ thực thể, cột và khoá ngoại |
| `docs/use-case.md` | Danh sách use case theo vai trò |
| `docs/demo.md` | Kịch bản demo và tài khoản mẫu |
| `docs/chuong-2-phan-tich-thiet-ke.md` | Chương 2 báo cáo: phân tích & thiết kế |
| `docs/phuong-an-phat-trien-tinh-nang.md` | Phương án phát triển tính năng |
