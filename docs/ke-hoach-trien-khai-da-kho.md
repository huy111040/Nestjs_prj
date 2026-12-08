# Kế hoạch triển khai Multi-warehouse — Phương án B (bản chốt để giao code)

> **Trạng thái: đã duyệt phương án B. Đây là bản hướng dẫn triển khai, KHÔNG phải code.**
>
> Cách dùng: giao cho model local làm **tuần tự STEP 0 → STEP 13**. Mỗi bước có danh sách file, thay đổi cụ thể, tiêu chí "xong" và lệnh kiểm tra. **Không nhảy bước** vì các bước sau phụ thuộc bước trước.
>
> Căn cứ: `.codegraph/codegraph.db` (index `complete`, khớp HEAD `44827c89…`: 243 file / 3.110 node / 7.267 edge), `docs/phuong-an-phat-trien-tinh-nang.md §3.12 (T10)`, `FLOW_AUDIT.md P2-09`.

---

## 0. Các quyết định đã chốt (không hỏi lại)

| Quyết định | Nội dung |
|---|---|
| Phương án | **B** — hỗ trợ nhiều kho, không chặn kho thứ 2 |
| Seed demo | **Có thêm kho `KHO_2`**, kèm dữ liệu mẫu chứng minh luồng chạy |
| Phiếu trả | **Truy vết phiếu xuất gốc**: thêm `returns.delivery_id`, kho trả = `delivery.warehouseId` |
| QL kho | **Bắt buộc có `locationId`** trỏ tới một `WAREHOUSE` (lúc tạo/sửa tài khoản) |
| Báo cáo Word | **Có lọc theo kho** (`warehouseId`) trong đợt này |
| Phạm vi | Không làm A6 chuyển kho nội bộ (để đợt sau) |

### Nguyên tắc bắt buộc khi viết code

1. **Không bao giờ** chọn kho bằng `findOne({ where: { type: WAREHOUSE, isActive: true }, order: { id: 'ASC' } })`. Xoá hoàn toàn pattern này ở `deliveries.service.ts:252-255`, `returns.service.ts:155-158`, `requisitions.js:215-216`.
2. `warehouseId` luôn lấy từ nguồn có thẩm quyền:
   - `WAREHOUSE_MANAGER` → `user.locationId`;
   - `STORE_MANAGER` / `STORE_STAFF` → `store.warehouse_id`;
   - `ADMIN` → `warehouseId` trong request (hoặc suy từ cửa hàng/phiếu gốc nếu có).
3. Kho đích phải tồn tại, `type = WAREHOUSE`, `isActive = true`, nếu không → `400`.
4. `WAREHOUSE_MANAGER` chỉ xem/duyệt/sửa chứng từ và tồn kho của **kho mình**; khác kho → `403`.
5. Dữ liệu cũ phải được backfill để không lỗi sau migration.

### Sơ đồ nguồn `warehouseId` (chuỗi nghiệp vụ)

```
locations(KHO_TT, KHO_2)
   └─ locations.warehouse_id  (CH01,CH02 -> KHO_TT ; CH03 -> KHO_2)
        └─ requisitions.warehouse_id   (suy từ cửa hàng lúc tạo đề nghị)
             └─ deliveries.warehouse_id (kế thừa từ đề nghị)
                  └─ returns.delivery_id → returns.warehouse_id (kế thừa từ phiếu xuất gốc)
                       └─ inventories.location_id (kho nhận hàng trả)
```

---

## STEP 0 — Kiểm tra môi trường & backup

- Chạy `git status --short`: chỉ được phép có file `.md` này là thay đổi mới; không được đè code đang có.
- Xác nhận `synchronize: false` ở `src/app.module.ts:76` **và** `src/database/data-source.ts:26`. (Lưu ý: `FLOW_AUDIT.md` P2-10 nói `synchronize: true` là cũ, sẽ cập nhật ở STEP 11.)
- Backup DB trước migration.
- **Xong khi:** có backup, `git status` sạch (ngoài file plan), `npm run migration:show` chạy được.

---

## STEP 1 — Migration + entity

**File mới:** `src/database/migrations/<timestamp>-MultiWarehouse.ts`

Thêm cột/ràng buộc:

| Bảng | Cột mới | Kiểu & ràng buộc | Backfill |
|---|---|---|---|
| `locations` | `warehouse_id` | `int NULL`, self-FK → `locations(id)`, `ON DELETE SET NULL`, có index | Mọi `type = STORE` lấy kho active đầu tiên (`KHO_TT`) |
| `requisitions` | `warehouse_id` | `int NOT NULL`, FK → `locations(id)`, `ON DELETE RESTRICT`, có index | Lấy `locations.warehouse_id` của `store_id` tương ứng |
| `returns` | `delivery_id` | `int NULL`, FK → `deliveries(id)`, `ON DELETE RESTRICT`, có index | Best-effort: phiếu `RECEIVED`/`PARTIALLY_RECEIVED` đầu tiên cùng `store_id` |

`down()`: drop FK/index/cột theo thứ tự ngược lại.

**Entity cần sửa:**
- `src/entities/location.entity.ts`: thêm `warehouseId?: number | null` + relation `warehouse?: Location` (self-reference, `SET NULL`). Giải thích trong comment: cột này chỉ có nghĩa với `STORE`.
- `src/entities/requisition.entity.ts`: thêm `warehouseId: number` (bắt buộc) + relation `warehouse: Location` để frontend hiển thị tên kho.
- `src/entities/stock-return.entity.ts`: thêm `deliveryId?: number | null` + relation `delivery: Delivery` (`@ManyToOne`). Giữ nguyên `warehouseId`.
- `deliveries.warehouse_id`, `stock_imports.location_id` **không đổi**.
- `src/entities/index.ts`: giữ nguyên danh sách export (không thêm entity mới).

**Xong khi:** `npm run typecheck` pass; sau `npm run migration:run` có 3 cột mới và `SELECT COUNT(*) FROM requisitions WHERE warehouse_id IS NULL = 0`.

---

## STEP 2 — Helper scope dùng chung

**File mới:** `src/common/warehouse/warehouse-scope.ts`

Viết 3 hàm thuần (dễ unit-test), dùng chung cho mọi service:

| Hàm | Nhiệm vụ |
|---|---|
| `resolveWarehouseForWrite(repo\|manager, user, requestedWarehouseId?, storeId?)` | Trả về `Location` kho đích theo bảng quyết định bên dưới; kiểm tra tồn tại + `type` + `isActive`; nếu sai → `BadRequestException` / `ForbiddenException`. |
| `assertWarehouseAccess(user, warehouseId)` | `WAREHOUSE_MANAGER` mà `warehouseId !== user.locationId` → `ForbiddenException`. Các role còn lại pass. |
| `buildWarehouseScope(user, requestedWarehouseId?)` | Trả về `number \| undefined`: `WAREHOUSE_MANAGER` → ép `user.locationId`; `ADMIN` → `requestedWarehouseId`; role cửa hàng → kho của cửa hàng họ (gọi ở service có `user.locationId`). |

Bảng quyết định của `resolveWarehouseForWrite`:

| Role | Nguồn | Client truyền khác đi |
|---|---|---|
| ADMIN | `requestedWarehouseId`; nếu thiếu và có `storeId` → `store.warehouse_id`; vẫn thiếu → `400 'Phải chọn kho'` | Được chọn |
| WAREHOUSE_MANAGER | `user.locationId` (bắt buộc có) | `403` |
| STORE_MANAGER / STORE_STAFF | `store.warehouse_id` | Bỏ qua / `403` |

**Xong khi:** helper được import ở STEP 4–8; không còn logic chọn kho trùng lặp trong service.

---

## STEP 3 — QL kho bắt buộc có `locationId`

- `src/modules/users/users.service.ts`, hàm `resolveLocation` (`:171-207`): nhánh `Role.WAREHOUSE_MANAGER` đổi từ "có `locationId` thì validate" thành **bắt buộc**; nếu thiếu → `BadRequestException('Quản lý kho phải được gán kho')`; nếu có thì validate `type === WAREHOUSE` như hiện tại (`:196-204`).
- `src/modules/users/dto/create-user.dto.ts`, `update-user.dto.ts`: giữ `locationId` optional ở DTO (service tự enforce), chỉ cập nhật comment.
- `src/modules/users/users.controller.ts`: không đổi.
- `src/passport/jwt.strategy.ts:42-48`: đã trả `locationId` — **không đổi**, chỉ kiểm chứng.
- `public/assets/js/pages/users.js:169-190`: khi role `WAREHOUSE_MANAGER`, disable/hiện require cho select location, lọc option `type = WAREHOUSE`.

**Xong khi:** tạo/sửa tài khoản `WAREHOUSE_MANAGER` thiếu kho → 400; `khohang` vẫn dùng được (seed đã có `KHO_TT`).

---

## STEP 4 — Cửa hàng có kho phục vụ & CRUD locations

- `src/modules/locations/locations.service.ts`:
  - `findAll`: join kèm `warehouse` để trả `warehouseCode/warehouseName`; cho ADMIN lọc `warehouseId`.
  - `create` / `update` (`:105-130`): nếu `type = STORE` và có `warehouseId` thì validate tồn tại + đúng loại `WAREHOUSE` + active; nếu `WAREHOUSE` thì `warehouseId` phải `null`.
  - `remove`: giữ nguyên `RESTRICT` của FK.
- `src/modules/locations/dto/create-location.dto.ts`, `update-location.dto.ts`: thêm `warehouseId?: number`.
- `public/assets/js/pages/catalogs.js`: form thêm select "Kho phục vụ" (chỉ hiện với `STORE`, options lấy `GET /locations?type=WAREHOUSE&isActive=true`), hiển thị cột kho trong bảng.

**Xong khi:** tạo cửa hàng gán sai kho (gán vào cửa hàng khác) → 400; `GET /locations?type=STORE` trả về `warehouseId`.

---

## STEP 5 — Đề nghị cấp hàng mang `warehouseId`

- `src/modules/requisitions/requisitions.service.ts`:
  - `create` (`:136-169`): sau khi lấy `store`, đọc `store.warehouseId`; nếu `null` → `400 'Cửa hàng chưa được gán kho phục vụ'`; lưu `warehouseId` vào entity. `CreateRequisitionDto` **không thêm field** (chỉ `STORE_MANAGER` tạo, controller `:50`).
  - `findOne` (`:112-…`): `leftJoinAndSelect('requisition.warehouse', 'warehouse')` để frontend dùng `warehouse.id/name`.
  - `findAll` (`:54-110`): `leftJoinAndSelect` warehouse; `WAREHOUSE_MANAGER` → `andWhere('requisition.warehouseId = :wid', { wid: user.locationId })`; ADMIN → lọc `query.warehouseId`.
  - `approve` / `reject`: gọi `assertWarehouseAccess(user, requisition.warehouseId)` trước khi đổi trạng thái.
- `src/modules/requisitions/dto/query-requisitions.dto.ts`: thêm `warehouseId?: number`.
- `src/modules/requisitions/requisitions.controller.ts`: không đổi role.
- `public/assets/js/pages/requisitions.js`: **xoá** dòng `sort(...)[0]` ở `:215-216`; dùng `activeDetail.warehouse.id` và `.name` cho API check tồn `GET /inventories?locationId=<id>&productId=...` và câu chú thích ở `:244`.

**Xong khi:** đề nghị do CH03 tạo có `warehouseId = KHO_2.id`; modal duyệt hiện tên đúng kho; QL kho KHO_TT không duyệt được đề nghị của KHO_2.

---

## STEP 6 — Phiếu xuất kho kế thừa kho từ đề nghị

- `src/modules/deliveries/deliveries.service.ts`:
  - `create` (`:230-313`): **xoá** `findOne(Location, ... order id ASC)` ở `:252-255`; thay bằng `const warehouse = await resolveWarehouseForWrite(manager, user, undefined, requisition.storeId)` rồi override bằng `requisition.warehouseId` (nguồn authority, ADMIN không được đổi khác); dùng `warehouse.id` ở `:281`.
  - `CreateDeliveryDto` **không thêm** `warehouseId`.
  - `findAll` (`:120-160`): `WAREHOUSE_MANAGER` → ép `warehouseId = user.locationId`, bỏ qua `query.warehouseId` khác; ADMIN dùng filter có sẵn (`:146-149`).
  - `findOne` / `assertCanView` (`:557-566`): thêm nhánh `WAREHOUSE_MANAGER` so `delivery.warehouseId` → 403 nếu khác.
  - `approve` (`:315-…`), `confirm`, tạo phiếu bổ sung: trước khi trừ/cộng tồn gọi `assertWarehouseAccess` với `delivery.warehouseId`.
  - Các emit event thêm `warehouseId` (tuỳ chọn).
- `src/modules/events/events.types.ts`: thêm `warehouseId?: number | null` vào `DomainEvent`.

**Xong khi:** không còn cụm `type: LocationType.WAREHOUSE, isActive: true, order: { id: 'ASC' }` trong file; W2 có tồn 1000 / W1 có 0 → xuất từ đề nghị của store gắn W2 thành công, tồn W2 giảm, W1 không đổi.

---

## STEP 7 — Phiếu trả truy vết phiếu xuất gốc

- `src/entities/stock-return.entity.ts`: đã thêm `deliveryId` ở STEP 1; đảm bảo relation `delivery` load được.
- `src/modules/returns/dto/create-return.dto.ts`: thêm `deliveryId: number` (`@Type(() => Number)`, `@IsInt()`) — **bắt buộc**.
- `src/modules/returns/returns.service.ts`:
  - `create` (`:143-201`): **xoá** `findOne(order id ASC)` ở `:155-158`. Load `delivery` theo `dto.deliveryId`; validate: tồn tại, `delivery.storeId === user.locationId` (với role cửa hàng), `status ∈ { RECEIVED, PARTIALLY_RECEIVED }`; lấy `warehouseId = delivery.warehouseId`, kiểm tra kho còn active; lưu `deliveryId` + `warehouseId` vào `StockReturn` (`:172-183`).
  - `findAll` (`:60-…`): join kèm `delivery`; thêm filter `warehouseId` và scope `WAREHOUSE_MANAGER`.
  - `findOne` (`:…`, `assertCanView` `:438-447`): thêm nhánh scope theo `stockReturn.warehouseId`.
  - `approve` / `reject` / `confirm`: gọi `assertWarehouseAccess` với `stockReturn.warehouseId`.
- `src/modules/returns/dto/query-returns.dto.ts`: thêm `warehouseId?: number`.
- `public/returns.html`: trong `#return-form` thêm `<select id="return-delivery" name="deliveryId" required>` và nhãn "Phiếu xuất gốc *".
- `public/assets/js/pages/returns.js`: khi mở modal tạo, gọi `GET /deliveries?storeId=<cửa hàng>&status=RECEIVED&limit=100` (và `PARTIALLY_RECEIVED`) để fill option `PX… — kho …`; lúc submit (`:244`) gửi thêm `deliveryId: Number(form.elements.deliveryId.value)`; hiển thị tên kho/trong chi tiết.

**Xong khi:** mọi phiếu trả mới đều có `delivery_id`; confirm cộng tồn đúng `delivery.warehouseId`; QL kho khác bị 403; không còn `order id ASC` trong file.

---

## STEP 8 — Nhập kho & tồn kho theo phạm vi kho

- `src/modules/stock-imports/stock-imports.service.ts`:
  - `create` (`:99-108`): giữ check `location.type === WAREHOUSE`; thêm `WAREHOUSE_MANAGER` → `locationId` phải bằng `user.locationId`, nếu khác → 403.
  - `findAll`: `WAREHOUSE_MANAGER` → ép `locationId = user.locationId`; ADMIN giữ `query.locationId` (DTO đã có từ trước).
- `src/modules/inventories/inventories.service.ts`:
  - `resolveLocationId` (`:203-214`): thêm nhánh `WAREHOUSE_MANAGER` trả `user.locationId` và bỏ qua `requestedLocationId` khác (hiện mới chỉ xử lý `STORE_MANAGER`/`STORE_STAFF`).
  - `findAll` / `findHistory`: dùng hàm trên (đã gọi ở `:48`, `:89`).
- `src/common/utils/unit-conversion.ts` / `adjustStock` (`:149-194`): **không đổi**, vẫn là hàm ghi sổ duy nhất.

**Xong khi:** W1 manager gọi `GET /inventories?locationId=W2` chỉ thấy tồn W1 hoặc 403; không nhập được vào kho khác.

---

## STEP 9 — Dashboard & báo cáo Word có lọc kho

- `src/modules/dashboard/dto/query-dashboard.dto.ts`: thêm `warehouseId?: number` vào `QueryDashboardDto` **và** `ExportDashboardWordDto`.
- `src/modules/dashboard/dashboard.service.ts`:
  - Thêm helper nội bộ `resolveWarehouseScope(user, query.warehouseId)` dùng rule của STEP 2; validate kho active.
  - `summary` (`:79-152`), `revenueByStore` (`:154`), `categoryStructure`, `topProducts`, `applySaleFilters` (`:~500`): khi có `warehouseId` → lọc qua `sale.store.warehouseId` (join `sale.store`) và `store.warehouseId` cho danh sách cửa hàng.
  - `lowStockQb` (`:352-376`) và low-stock trong `getMonthlyReportData`: `andWhere('inventory.locationId = :wid')` khi lọc kho; giữ order ưu tiên `WAREHOUSE` trước (`:367-370`).
  - `countDocumentStatuses` (`:511-532`): với requisition/delivery/return lọc `doc.warehouseId = :wid`.
  - `getMonthlyStockImports` (`:534-553`): thêm filter `imp.locationId = :wid`.
  - `getMonthlyTransferDetails` (`:560-623`): thêm `andWhere('delivery.warehouseId = :wid')`.
  - `activeStores` (`:406-411`): khi lọc kho, chỉ lấy `STORE` có `warehouseId = wid`.
  - `getMonthlyReportData` (`:317-495`):
    - `scopeLabel`: nếu lọc kho → `` `${wh.code} — ${wh.name}` ``; nếu lọc cửa hàng → giữ cũ; nếu cả hai → `storeId` thắng hoặc báo 400 (chọn một và ghi comment).
    - `isSystemWide = storeId === undefined && warehouseId === undefined`.
    - Trả thêm `warehouseId / warehouseCode / warehouseName` vào object.
- `src/modules/dashboard/dashboard-word-report.builder.ts`:
  - `MonthlyReportData` (`:23-…`): thêm `warehouseId?`, `warehouseCode?`, `warehouseName?`.
  - `buildMetaTable` (`:338-352`): thêm dòng `Phạm vi kho: <code> — <name>` khi có; giữ dòng "Địa chỉ cửa hàng".
  - Sửa các text hardcode "Kho trung tâm" ở `:513-514`, `:717-718` thành "các kho" khi hệ thống có nhiều kho; giữ nguyên khi `isSystemWide` và chỉ một kho (tuỳ chọn, ưu tiên nói chung).
  - `buildSignatureBlock` (`:385`): rightTitle theo `isSystemWide` như cũ.
- `public/assets/js/pages/dashboard.js`: thêm `warehouseId` vào `currentFilters()` (`:50-52`) và vào params gọi API ở `:128`, `:163`; select kho lấy `GET /locations?type=WAREHOUSE&isActive=true`, với QL kho thì khoá theo `profile.locationId`.

**Xong khi:** `GET /dashboard/summary?warehouseId=W2`, export Word `?warehouseId=W2` chỉ có số liệu W2; footer Word ghi đúng tên kho; unit test builder vẫn pass (cập nhật fixture nếu cần).

---

## STEP 10 — Seed `KHO_2` + dữ liệu mẫu

- `src/database/seeds/data/locations.seed.ts`:
  - Thêm kho: `{ code: 'KHO_2', name: 'Kho phụ Đà Nẵng', type: WAREHOUSE, address, phone, isActive: true }`.
  - Thêm `warehouseCode` vào 3 store: `CH01 → KHO_TT`, `CH02 → KHO_TT`, `CH03 → KHO_2`.
- `src/database/seeds/data/users.seed.ts`: thêm `{ username: 'kho2', password: 'Kho2@123', fullName: 'Quản lý kho phụ', role: WAREHOUSE_MANAGER, locationCode: 'KHO_2' }` (tổng 9 tài khoản).
- `src/database/seeds/data/stock-imports.seed.ts`: thêm 1 phiếu nhập vào `KHO_2` (cùng logic seed.ts hiện tại dùng `warehouse.id` — đổi thành map theo `locationId`/`warehouseCode`).
- `src/database/seeds/data/phase2.seed.ts`:
  - `RequisitionSeed` thêm `warehouseCode?` (hoặc suy từ store); `ReturnSeed` thêm `deliveryIndex: number` (bắt buộc).
  - Thêm 1 chuỗi mẫu cho CH03/KHO_2: đề nghị `codeIndex: 7`, phiếu xuất `codeIndex: 6`, phiếu trả `codeIndex: 4`, `returnSeeds[].deliveryIndex` trỏ tới phiếu xuất mới.
- `src/database/seeds/seed.ts`:
  - Tạo `locationById` map; set `warehouseId` cho mỗi store khi tạo location (`:104-106`).
  - Đề nghị (`:376-391`): `warehouseId = warehouseForStore(store).id`.
  - Phiếu xuất (`:443-456`): `warehouseId = requisition.warehouseId` (thay `warehouse.id`).
  - Phiếu trả (`:532-545`): `delivery = deliveryByIndex.get(seed.deliveryIndex)`, `deliveryId = delivery.id`, `warehouseId = delivery.warehouseId`.
- `public/login.html` (`:105-120`): thêm dòng demo `kho2 / Kho2@123`.
- `README.md` (`:3`, `:38`): cập nhật "2 kho + 3 cửa hàng", 9 tài khoản, 4 phiếu nhập, 7 đề nghị, 6 phiếu xuất, 4 phiếu trả.

**Xong khi:** `npm run db:create && npm run migration:run && npm run seed` chạy sạch; `SELECT code,type,warehouse_id FROM locations` cho thấy CH03 → KHO_2; đăng nhập `kho2` thấy đúng dữ liệu CH03.

---

## STEP 11 — Cập nhật tài liệu

- `FLOW_AUDIT.md` P2-09: đổi thành "đã xử lý bởi multi-warehouse", giữ link tới plan.
- `FLOW_AUDIT.md` P2-10: cập nhật nhận xét `synchronize` thành `false` (đã đúng ở code).
- `docs/phuong-an-phat-trien-tinh-nang.md §3.12 (T10)`: thêm dòng "Đã triển khai theo `docs/ke-hoach-trien-khai-da-kho.md`".
- `docs/tong-hop-chuc-nang.md`, `docs/quy-trinh-demo.md`, `docs/demo1.md`: thêm bước chọn kho / demo KHO_2 nếu cần.

**Xong khi:** không còn doc nào nói hệ thống chỉ đúng với 1 kho mà không có nhãn "đã xử lý".

---

## STEP 12 — Test

**Sửa fixture cũ (bắt buộc, nếu không test cũ sẽ fail):**
- `test/flow-audit-p1.e2e-spec.ts:95-96`: sau khi tạo store & warehouse, set `store.warehouseId = warehouse.id` rồi save lại.
- Middleware giả lập user qua `x-test-role` (`:80`): user `WAREHOUSE_MANAGER` phải có `locationId = warehouse.id`.
- Mọi chỗ tạo return qua API trong test (`POST /api/returns`) phải gửi thêm `deliveryId` lấy từ phiếu xuất đã tạo.
- `test/dashboard-export-word.e2e-spec.ts`: set `warehouseId` cho ch01/ch02/warehouse; user mô phỏng WAREHOUSE_MANAGER có `locationId`; cập nhật expectation `scopeLabel` nếu bị đổi.

**Test mới** `test/multi-warehouse.e2e-spec.ts` (7 case):

| # | Case | Kỳ vọng |
|---|---|---|
| 1 | W1 tồn 0 / W2 tồn 1000; CH03 (→W2) tạo đề nghị | `warehouseId === W2.id` |
| 2 | `kho2` tạo + duyệt phiếu xuất | `delivery.warehouseId === W2.id`; tồn W2 giảm, W1 không đổi; không lỗi "Tồn kho không đủ" |
| 3 | `khohang` (W1) xem/duyệt phiếu của W2 | `403` |
| 4 | CH03 tạo return với `deliveryId` của phiếu W2 + confirm | `return.deliveryId`/`warehouseId` đúng W2; tồn W2 tăng, W1 không đổi |
| 5 | `khohang` nhập kho vào W2 | `403` |
| 6 | ADMIN tạo xuất/trả với kho inactive hoặc `deliveryId` sai cửa hàng | `400` |
| 7 | `GET /dashboard/summary?warehouseId=W2` + export Word `?warehouseId=W2` | Chỉ số liệu W2, `warehouseName` đúng |

**Xong khi:** `npm run typecheck`, `npm run build`, `npm run test:e2e` đều pass.

---

## STEP 13 — Migration, smoke & rollback

1. `npm run migration:show` → chưa apply.
2. `npm run migration:run`.
3. Kiểm tra backfill:
   - `SELECT COUNT(*) FROM requisitions WHERE warehouse_id IS NULL` → 0.
   - `SELECT COUNT(*) FROM returns WHERE delivery_id IS NULL` → ghi nhận; nếu > 0, giữ cột nullable và ghi chú legacy (không ép NOT NULL trong đợt này).
4. `npm run typecheck && npm run build && npm run test:e2e`.
5. Nếu DB trống: `npm run seed`; nếu DB có sẵn: chạy script backfill trong migration là đủ.
6. Restart app, smoke 2 luồng: đăng nhập `khohang` và `kho2`, mỗi luồng tạo 1 phiếu xuất + 1 phiếu trả, kiểm tra tồn độc lập.
7. **Rollback:** `npm run migration:revert` + revert code bằng git. Có backup DB từ STEP 0.

**Xong khi:** app chạy, 2 kho thao tác độc lập, dashboard/Word lọc kho đúng.

---

## Tiêu chí nghiệm thu tổng

- [ ] Có 2 kho `KHO_TT`, `KHO_2` và CH03 gắn `KHO_2`; đăng nhập `kho2` được.
- [ ] Không còn pattern chọn kho đầu tiên trong `deliveries.service.ts`, `returns.service.ts`, `requisitions.js`.
- [ ] Mọi đề nghị/xuất/trả/nhập đều có `warehouseId` từ nguồn có thẩm quyền; phiếu trả có `deliveryId`.
- [ ] QL kho có `locationId` bắt buộc; khác kho → 403 ở mọi endpoint đọc/ghi/duyệt.
- [ ] Tồn W1/W2 độc lập, không còn lỗi âm do nhầm kho.
- [ ] Dashboard + báo cáo Word lọc được `warehouseId`, hiển thị đúng tên kho.
- [ ] `typecheck`, `build`, `test:e2e` pass; docs cập nhật.

---

## Ghi chú cho model local

- **Đừng** thay đổi `adjustStock` — đây là hàm ghi sổ duy nhất, mọi module đã đi qua nó.
- **Đừng** thêm `warehouseId` vào `CreateDeliveryDto` — phiếu xuất luôn kế thừa từ đề nghị.
- **Đừng** cho phép client truyền `warehouseId` để ghi đè với role cửa hàng/QL kho.
- Nếu gặp chỗ nào trong code chưa khớp với số dòng trong plan, **ưu tiên tên hàm/file**, báo lại chênh lệch thay vì tự đổi thiết kế.
