# CHƯƠNG 2: PHÂN TÍCH THIẾT KẾ CHƯƠNG TRÌNH

> **Đề tài:** Xây dựng Website ERP quản lý vật tư giữa kho trung tâm và các cửa hàng cho chuỗi tạp hoá
> **Công nghệ:** NestJS 11 · TypeORM 0.3 · MySQL · Bootstrap 5 (HTML + ES Module)
>
> Toàn bộ nội dung trong chương này được tổng hợp trực tiếp từ mã nguồn dự án (`src/`, `public/`), nên số liệu, tên bảng, tên cột và tên endpoint khớp chính xác với chương trình đang chạy.

---

## MỤC LỤC

- [2.1. Tổng quan bài toán và phạm vi hệ thống](#21-tổng-quan-bài-toán-và-phạm-vi-hệ-thống)
- [2.2. Xác định yêu cầu hệ thống](#22-xác-định-yêu-cầu-hệ-thống)
- [2.3. Phân tích các đối tượng (lớp thực thể) trong Website](#23-phân-tích-các-đối-tượng-lớp-thực-thể-trong-website)
- [2.4. Phân tích chức năng của Website](#24-phân-tích-chức-năng-của-website)
- [2.5. Phân tích cơ sở dữ liệu](#25-phân-tích-cơ-sở-dữ-liệu)
- [2.6. Thiết kế chương trình](#26-thiết-kế-chương-trình)
- [2.7. Thiết kế giao diện](#27-thiết-kế-giao-diện)
- [2.8. Các quy tắc nghiệp vụ và xử lý lỗi](#28-các-quy-tắc-nghiệp-vụ-và-xử-lý-lỗi)
- [2.9. Tổng kết chương](#29-tổng-kết-chương)

---

## 2.1. Tổng quan bài toán và phạm vi hệ thống

### 2.1.1. Bài toán thực tế

Một chuỗi cửa hàng tạp hoá gồm **01 kho trung tâm** và **03 cửa hàng bán lẻ**. Công việc quản lý vật tư hằng ngày được thực hiện thủ công bằng sổ sách hoặc Excel, dẫn đến các vấn đề:

| Vấn đề | Hậu quả |
|---|---|
| Cửa hàng đặt hàng qua điện thoại / tin nhắn, không có biên bản | Không truy vết được ai yêu cầu, yêu cầu khi nào, kho đã duyệt bao nhiêu |
| Xuất kho ghi sổ riêng, cửa hàng nhận ghi sổ riêng | Chênh lệch tồn kho giữa kho – cửa hàng không phát hiện được |
| Hàng thiếu/hỏng khi giao không có cơ chế bù | Cửa hàng chịu thiệt hoặc kho mất hàng không rõ nguyên nhân |
| Bán hàng ghi sổ tay, giá thay đổi theo thời gian | Doanh thu hồi tố bị sai lệch, không đối soát được theo nhân viên |
| Không có báo cáo tổng hợp | Quản lý không biết cửa hàng nào bán tốt, mặt hàng nào sắp hết |

Hệ thống ERP được xây dựng nhằm **số hoá toàn bộ chuỗi cung ứng nội bộ** nói trên: từ lúc cửa hàng phát sinh nhu cầu, kho duyệt và xuất hàng, cửa hàng nhận hàng, bán cho khách, cho đến khi trả hàng về kho.

### 2.1.2. Mục tiêu của hệ thống

1. **Quản lý tập trung** danh mục nhóm hàng, đơn vị tính, sản phẩm và giá bán.
2. **Kiểm soát chặt chẽ** dòng chảy vật tư: Nhập kho → Xuất kho → Nhận hàng → Bán hàng → Trả hàng.
3. **Mọi thay đổi tồn kho đều có chứng từ và lịch sử** — không có thao tác nào làm thay đổi số tồn mà không ghi lại.
4. **Phân quyền theo vai trò và phạm vi dữ liệu**: mỗi người chỉ thao tác đúng phần việc và đúng cửa hàng được giao.
5. **Cung cấp báo cáo** doanh thu, cơ cấu nhóm hàng, mặt hàng bán chạy, hàng sắp hết.

### 2.1.3. Phạm vi hệ thống

**Trong phạm vi (In-scope):**

- Quản lý danh mục: kho/cửa hàng, nhóm hàng, đơn vị tính, sản phẩm, tài khoản người dùng.
- Nghiệp vụ kho: nhập kho, đề nghị cấp hàng, phiếu xuất kho (kể cả xuất bổ sung), trả hàng.
- Nghiệp vụ cửa hàng: nhận hàng, bán hàng tại quầy, huỷ phiếu bán.
- Báo cáo: dashboard tổng hợp, doanh thu theo cửa hàng, xu hướng doanh thu, cơ cấu nhóm hàng, top sản phẩm.
- Xác thực và phân quyền theo 4 vai trò.

**Ngoài phạm vi (Out-of-scope):**

- Quản lý nhà cung cấp, công nợ, hoá đơn điện tử với cơ quan thuế.
- Kết nối thiết bị bán hàng (máy in hoá đơn, máy quét mã vạch), thanh toán trực tuyến.
- Quản lý lô hàng và hạn sử dụng theo từng lô (chỉ ghi nhận lý do trả "hết hạn").
- Quản lý ca làm việc và chấm công nhân viên.

---

## 2.2. Xác định yêu cầu hệ thống

### 2.2.1. Tác nhân (Actor) của hệ thống

Hệ thống định nghĩa **4 vai trò** trong enum `Role` (`src/common/enums/role.enum.ts`):

| Mã vai trò | Tên hiển thị | Phạm vi làm việc | Mô tả nhiệm vụ |
|---|---|---|---|
| `ADMIN` | Quản trị viên | Toàn hệ thống | Quản lý tài khoản, danh mục; duyệt/từ chối mọi phiếu; xem toàn bộ báo cáo; huỷ phiếu bán |
| `WAREHOUSE_MANAGER` | Quản lý kho | Kho trung tâm | Nhập kho, duyệt đề nghị cấp hàng, tạo–duyệt phiếu xuất, tạo phiếu bổ sung, duyệt và xác nhận hàng trả |
| `STORE_MANAGER` | Quản lý cửa hàng | 01 cửa hàng được gán | Tạo đề nghị cấp hàng, xác nhận nhận hàng, tạo phiếu trả, bán hàng, xem báo cáo **của cửa hàng mình**, huỷ phiếu bán của cửa hàng mình |
| `STORE_STAFF` | Nhân viên bán hàng | 01 cửa hàng được gán | Chỉ bán hàng tại quầy, tra cứu tồn kho và danh mục; **không** xem số liệu tổng hợp, **không** duyệt/huỷ phiếu |

> **Ghi chú thiết kế:** vai trò `STORE_STAFF` là vai trò được bổ sung ở giai đoạn sau, khi chuỗi mở rộng nhân sự quầy. Sự xuất hiện của vai trò này là lý do hệ thống áp dụng nguyên tắc **"đóng mặc định" (deny-by-default)** trong phân quyền — xem mục 2.4.3.

### 2.2.2. Yêu cầu chức năng (Functional Requirements)

| Mã | Nhóm chức năng | Mô tả yêu cầu |
|---|---|---|
| F01 | Xác thực | Đăng nhập bằng username/mật khẩu; cấp access token + refresh token; làm mới phiên; đăng xuất; xem hồ sơ |
| F02 | Tài khoản | Admin tạo, sửa, khoá/xoá tài khoản; gán vai trò và gán cửa hàng đúng loại địa điểm |
| F03 | Danh mục địa điểm | Quản lý kho trung tâm và các cửa hàng (mã, tên, loại, địa chỉ, điện thoại, trạng thái) |
| F04 | Danh mục hàng hoá | Quản lý nhóm hàng, đơn vị tính, sản phẩm (SKU) kèm cấu hình quy đổi ĐVT và giá bán từng ĐVT |
| F05 | Nhập kho | Lập phiếu nhập vào kho trung tâm, cộng tồn kho ngay khi lập phiếu |
| F06 | Đề nghị cấp hàng | Cửa hàng lập đề nghị; kho duyệt (có thể giảm số lượng) hoặc từ chối kèm lý do; cửa hàng huỷ đề nghị |
| F07 | Xuất kho | Kho tạo phiếu xuất từ đề nghị đã duyệt; duyệt phiếu (trừ tồn kho); huỷ phiếu; tạo phiếu bổ sung |
| F08 | Nhận hàng | Cửa hàng xác nhận số lượng thực nhận; hệ thống cộng tồn cửa hàng theo số thực nhận |
| F09 | Trả hàng | Cửa hàng lập phiếu trả kèm lý do; kho duyệt (trừ tồn cửa hàng) và xác nhận nhận (cộng tồn kho) |
| F10 | Bán hàng | Nhân viên/quản lý cửa hàng lập đơn bán tại quầy; snapshot giá; trừ tồn cửa hàng ngay |
| F11 | Huỷ phiếu bán | Admin/quản lý cửa hàng huỷ phiếu, bắt buộc nhập lý do, hoàn lại tồn kho |
| F12 | Tồn kho | Xem số tồn theo địa điểm và mặt hàng; xem lịch sử (thẻ kho) mọi giao dịch phát sinh |
| F13 | Báo cáo | Dashboard tổng hợp; doanh thu theo cửa hàng; xu hướng doanh thu; cơ cấu nhóm hàng; top sản phẩm |
| F14 | Trải nghiệm | Giao diện theo vai trò, menu ẩn/hiện theo quyền, tìm kiếm – lọc – phân trang trên mọi danh sách |

### 2.2.3. Yêu cầu phi chức năng (Non-Functional Requirements)

| Mã | Loại | Yêu cầu | Cách hiện thực trong dự án |
|---|---|---|---|
| N01 | **Toàn vẹn dữ liệu** | Không cho phép tồn kho âm; mọi cập nhật tồn kho phải có chứng từ | `InventoriesService.adjustStock()` kiểm tra `nextQuantity < 0` và ném lỗi; mọi thay đổi đi kèm 1 dòng `inventory_transactions` |
| N02 | **Nhất quán giao dịch** | Phiếu và các dòng chi tiết, tồn kho phải cập nhật đồng thời | Toàn bộ nghiệp vụ chạy trong `dataSource.transaction(...)` của TypeORM |
| N03 | **Bảo mật** | Mật khẩu không lưu dạng plain text; token không lưu client-side bằng JS | `bcrypt` hash mật khẩu; access/refresh token lưu trong **httpOnly cookie** |
| N04 | **Phân quyền** | Không endpoint nào mở công khai do thiếu cấu hình | `RolesGuard` chặn 403 mọi endpoint thiếu `@Roles()`, trừ `@Public()` |
| N05 | **Cách ly dữ liệu** | Người dùng cửa hàng không xem được dữ liệu cửa hàng khác | Chặn ở tầng service: ép `storeId`/`locationId` theo token, không tin tham số client |
| N06 | **Kiểm toán** | Biết ai làm gì, lúc nào, vì sao | Mọi bảng nghiệp vụ có `createdBy`, `approvedBy`, `receivedBy`, `cancelledBy`, lý do huỷ/từ chối |
| N07 | **Kiểm tra dữ liệu vào** | Dữ liệu sai không được vào tầng nghiệp vụ | `ValidationPipe` toàn cục: `whitelist`, `forbidNonWhitelisted`, `transform`; DTO khai báo ràng buộc `class-validator` |
| N08 | **Định dạng phản hồi** | Client nhận một cấu trúc thống nhất | `TransformInterceptor` bọc `{ success, data }`; `AllExceptionsFilter` chuẩn hoá lỗi |
| N09 | **Truy vết vận hành** | Có log để tra cứu khi sự cố | Winston ghi `logs/combined.log`, `logs/error.log`; `LoggerMiddleware` log mọi request |
| N10 | **Hiệu năng** | Danh sách lớn không tải hết một lần | Phân trang thống nhất `page` / `limit` (mặc định 20, tối đa 100), trả kèm `meta.totalPages` |
| N11 | **Tiền tệ** | Sai số làm tròn không tích luỹ | `decimal(15,2)` cho tiền, `decimal(15,3)` cho số lượng; làm tròn qua `roundMoney` |
| N12 | **Đa ĐVT** | Một sản phẩm bán/nhập theo nhiều đơn vị | Bảng `product_units` với `factor`; quy đổi tập trung qua `toBaseQuantity` |

---

## 2.3. Phân tích các đối tượng (lớp thực thể) trong Website

Phần này phân tích các đối tượng nghiệp vụ được ánh xạ thành **lớp thực thể (Entity)** trong TypeORM tại thư mục `src/entities/`. Hệ thống có **18 đối tượng**, chia thành **4 nhóm** theo vai trò trong bài toán.

### 2.3.1. Sơ đồ tổng quát các nhóm đối tượng

```mermaid
flowchart TB
    subgraph DM["1. Đối tượng danh mục (Master Data)"]
        U["User<br/>Người dùng"]
        L["Location<br/>Kho/Cửa hàng"]
        C["Category<br/>Nhóm hàng"]
        UT["Unit<br/>Đơn vị tính"]
        P["Product<br/>Sản phẩm"]
        PU["ProductUnit<br/>Quy đổi & giá theo ĐVT"]
    end

    subgraph TK["2. Đối tượng tồn kho (Inventory)"]
        INV["Inventory<br/>Số tồn theo địa điểm"]
        TRX["InventoryTransaction<br/>Lịch sử giao dịch"]
    end

    subgraph CT["3. Đối tượng chứng từ (Documents)"]
        SI["StockImport<br/>Phiếu nhập kho"]
        SII["StockImportItem"]
        RQ["Requisition<br/>Đề nghị cấp hàng"]
        RQI["RequisitionItem"]
        DL["Delivery<br/>Phiếu xuất kho"]
        DLI["DeliveryItem"]
        RT["StockReturn<br/>Phiếu trả hàng"]
        RTI["StockReturnItem"]
        SA["Sale<br/>Phiếu bán hàng"]
        SAI["SaleItem"]
    end

    subgraph SU["4. Hạ tầng kỹ thuật"]
        EP["Endpoint / Controller"]
        SVC["Service nghiệp vụ"]
        GD["Guard phân quyền"]
    end

    C -->|1..n| P
    UT -->|1..n| P
    P -->|1..n| PU
    UT -->|1..n| PU
    L -->|1..n| U
    L -->|1..n| INV
    P -->|1..n| INV
    L -->|1..n| TRX
    P -->|1..n| TRX
    RQ -->|1..n| RQI
    RQ -->|1..n| DL
    DL -->|1..n| DLI
    DL -->|0..1| DL
    RT -->|1..n| RTI
    SA -->|1..n| SAI
```

### 2.3.2. Nhóm 1 — Đối tượng danh mục (Master Data)

Đây là các đối tượng "ít thay đổi, được tham chiếu nhiều", đóng vai trò nền tảng cho mọi chứng từ.

#### a) `User` — Người dùng (`users`)

| Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa nghiệp vụ |
|---|---|---|---|
| `id` | int | PK, auto | Khóa chính |
| `username` | varchar(50) | **UNIQUE**, NOT NULL | Tên đăng nhập, không trùng |
| `passwordHash` | varchar(255) | NOT NULL | Mật khẩu đã băm bằng `bcrypt` (cost 10) — **không bao giờ lưu plain text** |
| `fullName` | varchar(100) | NOT NULL | Họ tên hiển thị |
| `role` | enum `Role` | NOT NULL | Vai trò, quyết định toàn bộ quyền hạn |
| `locationId` | int | FK → `locations.id`, NULL, `ON DELETE SET NULL` | Địa điểm làm việc; NULL với ADMIN, bắt buộc với STORE_SIDE |
| `isActive` | boolean | default `true` | Khoá tài khoản mà không xoá dữ liệu lịch sử |
| `refreshTokenHash` | varchar(255) | NULL | Băm của refresh token hiện hành — cho phép **thu hồi phiên** khi logout hoặc đổi mật khẩu |
| `createdAt` / `updatedAt` | datetime | auto | Thời điểm tạo/cập nhật |

**Phân tích:**
- `locationId` là **cơ chế cách ly dữ liệu cốt lõi**: với vai trò `STORE_MANAGER`/`STORE_STAFF`, toàn bộ truy vấn đều bị ép theo giá trị này. Nếu tài khoản cửa hàng chưa được gán `locationId`, mọi thao tác dữ liệu sẽ báo lỗi `403` thay vì âm thầm thấy toàn bộ hệ thống.
- `refreshTokenHash` cho phép **một phiên hoạt động tại một thời điểm**: đăng nhập mới ghi đè token cũ, đổi mật khẩu xoá token (`updateData.refreshTokenHash = null`).

#### b) `Location` — Kho / Cửa hàng (`locations`)

| Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | int | PK | Khóa chính |
| `code` | varchar(20) | **UNIQUE** | Mã địa điểm (vd: `KHO_TT`, `CH01`) |
| `name` | varchar(150) | NOT NULL | Tên địa điểm |
| `type` | enum `LocationType` | NOT NULL, `WAREHOUSE` \| `STORE` | Phân biệt kho trung tâm và cửa hàng |
| `address` | varchar(255) | NULL | Địa chỉ |
| `phone` | varchar(20) | NULL | Điện thoại liên hệ |
| `isActive` | boolean | default `true` | Ngừng hoạt động thay vì xoá |

**Phân tích — vì sao dùng một bảng cho cả kho và cửa hàng?**
Kho và cửa hàng có cùng cấu trúc thuộc tính và cùng tham gia vào các luồng nghiệp vụ (xuất từ kho → nhập vào cửa hàng). Gộp vào một bảng với cột `type` giúp:
- Bảng `inventories` chỉ cần **một** khóa ngoại `locationId` thay vì phải tách `warehouseId` / `storeId` ở nhiều bảng.
- Bảng `inventory_transactions` dùng chung được cho cả kho và cửa hàng.
- Ràng buộc "phiếu nhập chỉ vào kho trung tâm" được kiểm tra ở tầng nghiệp vụ (`location.type !== LocationType.WAREHOUSE`).

#### c) `Category` — Nhóm hàng (`categories`)

| Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | int | PK | Khóa chính |
| `name` | varchar(100) | **UNIQUE** | Tên nhóm (Đồ uống, Bánh kẹo, …) |
| `description` | varchar(255) | NULL | Mô tả |

**Phân tích:** nhóm hàng dùng để phân loại và **làm cơ sở cho báo cáo cơ cấu nhóm hàng** (`categoryStructure`). Vì vậy nhóm hàng chỉ được xoá khi không còn sản phẩm trực thuộc (kiểm tra `productCount > 0` trong `CategoriesService.remove`).

#### d) `Unit` — Đơn vị tính (`units`)

| Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | int | PK | Khóa chính |
| `name` | varchar(50) | **UNIQUE** | Lon, Lốc, Thùng, Chai, Gói, Kg, Hộp, Cái, Quyển, Bịch, Bao, Cuộn, Cây |

**Phân tích:** `Unit` là danh mục **dùng chung toàn hệ thống** (không gắn với một sản phẩm cụ thể). Mối quan hệ "sản phẩm này dùng đơn vị này với hệ số bao nhiêu, giá bao nhiêu" được tách sang `ProductUnit`.

#### e) `Product` — Sản phẩm (`products`)

| Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | int | PK | Khóa chính |
| `sku` | varchar(30) | **UNIQUE** | Mã hàng hoá |
| `name` | varchar(150) | NOT NULL | Tên sản phẩm |
| `categoryId` | int | FK → `categories.id`, `ON DELETE RESTRICT` | Nhóm hàng |
| `baseUnitId` | int | FK → `units.id`, `ON DELETE RESTRICT` | **Đơn vị cơ bản** — mọi tồn kho lưu theo đơn vị này |
| `isActive` | boolean | default `true` | Ngừng kinh doanh thay vì xoá |
| `productUnits` | 1..n | cascade | Cấu hình quy đổi và giá theo ĐVT |

**Trường phái sinh (không lưu trong DB):** `product.productUnits` là quan hệ `OneToMany` có `cascade: true`, cho phép tạo/sửa sản phẩm và cấu hình đơn vị trong cùng một thao tác.

**Phân tích — vì sao cần "đơn vị cơ bản"?**
Sản phẩm tạp hoá được mua/bán ở nhiều cấp: *1 thùng = 24 lon*, *1 lốc = 6 lon*. Nếu lưu tồn theo đơn vị nhập thì cùng một hàng sẽ có nhiều con số tồn khác nhau (12 thùng + 3 lốc + 5 lon) và không thể trừ kho chính xác. Giải pháp: **quy tất cả về đơn vị cơ bản (lon)** để lưu tồn, còn chứng từ lưu cả `quantity` (theo ĐVT nhập) và `baseQuantity` (đã quy đổi) để truy vết.

#### f) `ProductUnit` — Quy đổi và giá theo đơn vị (`product_units`)

| Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | int | PK | Khóa chính |
| `productId` | int | FK → `products.id`, `ON DELETE CASCADE` | Sản phẩm |
| `unitId` | int | FK → `units.id`, `ON DELETE RESTRICT` | Đơn vị tính |
| `factor` | int | NOT NULL | Số đơn vị cơ bản trong 1 đơn vị này |
| `price` | decimal(15,2) | default 0 | Giá bán theo đơn vị này (VND) |

**Ràng buộc:** `UNIQUE(productId, unitId)` — mỗi sản phẩm chỉ cấu hình một lần cho một đơn vị.

**Ví dụ minh hoạ:**

| Sản phẩm | ĐVT | factor | price (VND) | Diễn giải |
|---|---|---|---|---|
| Nước ngọt lon | Lon | 1 | 10.000 | Đơn vị cơ bản |
| Nước ngọt lon | Lốc | 6 | 57.000 | 1 lốc = 6 lon, giá lẻ theo lốc rẻ hơn |
| Nước ngọt lon | Thùng | 24 | 216.000 | 1 thùng = 24 lon |

**Quy tắc bắt buộc** (`ProductsService.validateUnits`):
1. Danh sách ĐVT không được trùng.
2. Mọi ĐVT phải tồn tại trong bảng `units`.
3. Danh sách **phải bao gồm đơn vị cơ bản**.
4. Đơn vị cơ bản **phải có `factor = 1`**.

### 2.3.3. Nhóm 2 — Đối tượng tồn kho (Inventory)

#### a) `Inventory` — Số tồn hiện tại (`inventories`)

| Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | int | PK | Khóa chính |
| `locationId` | int | FK → `locations.id`, `ON DELETE CASCADE` | Địa điểm giữ hàng |
| `productId` | int | FK → `products.id`, `ON DELETE CASCADE` | Sản phẩm |
| `quantity` | decimal(15,3) | default 0 | **Số tồn, luôn tính theo đơn vị cơ bản** |
| `updatedAt` | datetime | auto | Lần thay đổi gần nhất |

**Ràng buộc:** `UNIQUE(locationId, productId)` — tại mỗi địa điểm, mỗi sản phẩm chỉ có **đúng một** dòng tồn.

**Phân tích:** đây là đối tượng **dữ liệu dẫn xuất (derived state)** — về lý thuyết có thể tính lại bằng `SUM(quantityChange)` từ `InventoryTransaction`. Việc lưu riêng mang lại:
- Đọc tồn kho nhanh (`O(1)` thay vì tổng hợp toàn bộ lịch sử).
- Có chỗ đặt ràng buộc "không âm" ngay tại thời điểm ghi.
- Kiểm chứng chéo: `quantity` phải bằng tổng `quantityChange` — dùng để phát hiện sai lệch.

#### b) `InventoryTransaction` — Lịch sử giao dịch / Thẻ kho (`inventory_transactions`)

| Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | int | PK | Khóa chính |
| `locationId` | int | FK → `locations.id`, `ON DELETE CASCADE` | Địa điểm phát sinh |
| `productId` | int | FK → `products.id`, `ON DELETE CASCADE` | Sản phẩm |
| `quantityChange` | decimal(15,3) | NOT NULL | **Số thay đổi có dấu**: dương = nhập, âm = xuất |
| `type` | enum `InventoryTransactionType` | NOT NULL | Loại giao dịch |
| `refType` | varchar(50) | NULL | Loại chứng từ nguồn (`STOCK_IMPORT`, `DELIVERY`, `RETURN`, `SALE`) |
| `refId` | int | NULL | Id chứng từ nguồn |
| `note` | varchar(255) | NULL | Diễn giải tự sinh (vd: "Xuất kho theo phiếu PX20251124001") |
| `createdBy` | int | NULL | Người thực hiện |
| `createdAt` | datetime | auto | Thời điểm |

**Phân tích — đây là đối tượng quan trọng nhất về mặt kiểm toán.** Bảng này là **nhật ký chỉ ghi thêm (append-only)** — không bao giờ sửa/xoá. Cặp (`refType`, `refId`) tạo liên kết lỏng về chứng từ gốc, cho phép từ một giao dịch truy ngược ra phiếu gây ra nó.

**Ánh xạ loại giao dịch → nghiệp vụ → dấu của `quantityChange`:**

| `type` | Nghiệp vụ phát sinh | Địa điểm | Dấu | Chứng từ (`refType`) |
|---|---|---|---|---|
| `IMPORT` | Lập phiếu nhập kho | Kho trung tâm | **+** | `STOCK_IMPORT` |
| `DELIVERY_OUT` | Duyệt phiếu xuất kho | Kho trung tâm | **−** | `DELIVERY` |
| `DELIVERY_IN` | Cửa hàng xác nhận nhận hàng | Cửa hàng | **+** | `DELIVERY` |
| `RETURN_OUT` | Duyệt phiếu trả hàng | Cửa hàng | **−** | `RETURN` |
| `RETURN_IN` | Kho xác nhận nhận hàng trả | Kho trung tâm | **+** | `RETURN` |
| `SALE` | Lập phiếu bán | Cửa hàng | **−** | `SALE` |
| `SALE` | Huỷ phiếu bán (hoàn tồn) | Cửa hàng | **+** | `SALE` |

> Lưu ý: huỷ phiếu bán dùng lại `type = SALE` nhưng ghi `quantityChange` dương, phân biệt bằng nội dung `note`. Xem thêm mục 2.8.

### 2.3.4. Nhóm 3 — Đối tượng chứng từ (Documents)

Cả 5 loại chứng từ đều theo **một khuôn mẫu chung**: *bảng cha (header) + bảng chi tiết (line items)*. Điều này cho phép một phiếu chứa nhiều mặt hàng.

#### Mẫu thiết kế chung của chứng từ

```mermaid
classDiagram
    class Header {
        +int id
        +string code UK
        +enum status
        +string note
        +int createdBy
        +int approvedBy
        +datetime approvedAt
        +datetime createdAt
    }
    class LineItem {
        +int id
        +int headerId FK
        +int productId FK
        +int unitId FK
        +decimal quantity
        +decimal baseQuantity
    }
    Header "1" --> "1..n" LineItem : cascade
```

**Quy ước chung cho mọi chứng từ:**

| Quy ước | Nội dung | Lý do |
|---|---|---|
| `code` UNIQUE | Sinh tự động theo ngày: `<TIỀN TỐ><YYYYMMDD><STT 3 số>` | Tra cứu nhanh bằng mắt, không trùng |
| `baseQuantity` | Số lượng đã quy đổi sang ĐVT cơ bản, lưu song song `quantity` | Truy vết được "nhập 2 thùng" nhưng cộng tồn 48 lon |
| `items` cascade | Lưu cha và các dòng trong **một** lệnh `save()` | Đảm bảo transaction, không có phiếu "mồ côi" |
| `createdBy/approvedBy/receivedBy` | Lưu id người thao tác (không FK cứng) | Giữ nguyên lịch sử kể cả khi xoá tài khoản |

**Tiền tố mã phiếu:**

| Chứng từ | Tiền tố | Ví dụ |
|---|---|---|
| Phiếu nhập kho | `PN` | `PN20251124001` |
| Đề nghị cấp hàng | `DN` | `DN20251124003` |
| Phiếu xuất kho | `PX` | `PX20251124002` |
| Phiếu trả hàng | `PT` | `PT20251124001` |
| Phiếu bán hàng | `BH` | `BH20251124018` |

#### a) `StockImport` + `StockImportItem` — Phiếu nhập kho

**`stock_imports`** — phần đầu phiếu:

| Thuộc tính | Kiểu | Ràng buộc |
|---|---|---|
| `id` | int | PK |
| `code` | varchar(30) | **UNIQUE** |
| `locationId` | int | FK → `locations.id`, `ON DELETE RESTRICT` |
| `note` | varchar(255) | NULL |
| `createdBy` | int | NOT NULL |
| `createdAt` | datetime | auto |

**`stock_import_items`** — dòng chi tiết:

| Thuộc tính | Kiểu | Ràng buộc |
|---|---|---|
| `id` | int | PK |
| `importId` | int | FK → `stock_imports.id`, `ON DELETE CASCADE` |
| `productId` | int | FK → `products.id`, `ON DELETE RESTRICT` |
| `unitId` | int | FK → `units.id`, `ON DELETE RESTRICT` |
| `quantity` | decimal(15,3) | NOT NULL — số lượng theo ĐVT nhập |
| `baseQuantity` | decimal(15,3) | NOT NULL — số lượng đã quy đổi |

**Phân tích:** phiếu nhập **không có trạng thái** vì là nghiệp vụ một bước: lập phiếu đồng thời cộng tồn kho. `locationId` bắt buộc trỏ tới `type = WAREHOUSE` — không thể nhập hàng trực tiếp vào cửa hàng.

#### b) `Requisition` + `RequisitionItem` — Đề nghị cấp hàng

**`requisitions`**:

| Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | int | PK | |
| `code` | varchar(30) | **UNIQUE** | `DN…` |
| `storeId` | int | FK → `locations.id`, `ON DELETE RESTRICT` | Cửa hàng đề nghị |
| `status` | enum `RequisitionStatus` | default `PENDING` | Trạng thái xử lý |
| `note` | varchar(255) | NULL | Ghi chú của cửa hàng |
| `createdBy` | int | NOT NULL | Người lập (quản lý cửa hàng) |
| `approvedBy` | int | NULL | Người duyệt/từ chối |
| `approvedAt` | datetime | NULL | Thời điểm duyệt |
| `rejectReason` | varchar(255) | NULL | **Lý do từ chối — bắt buộc khi từ chối** |

**`requisition_items`**:

| Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | int | PK | |
| `requisitionId` | int | FK → `requisitions.id`, `ON DELETE CASCADE` | |
| `productId` | int | FK → `products.id` | |
| `unitId` | int | FK → `units.id` | |
| `quantity` | decimal(15,3) | NOT NULL | **Số lượng cửa hàng yêu cầu** |
| `baseQuantity` | decimal(15,3) | NOT NULL | Đã quy đổi |
| `approvedQuantity` | decimal(15,3) | **NULL** | **Số lượng kho duyệt** (có thể ≤ yêu cầu) |
| `approvedBaseQuantity` | decimal(15,3) | **NULL** | Đã quy đổi theo số duyệt |

**Phân tích — thiết kế hai cặp số lượng:**
Việc lưu **cả số yêu cầu và số duyệt** là điểm thiết kế cốt lõi. Kho có thể duyệt ít hơn yêu cầu (ví dụ cửa hàng xin 10 thùng nhưng kho chỉ còn 6 thùng). Nếu chỉ lưu một con số, hệ thống sẽ mất khả năng trả lời câu hỏi *"cửa hàng xin bao nhiêu, kho duyệt bao nhiêu, lý do chênh lệch là gì"*. Quy tắc kiểm tra khi duyệt:

```
0 ≤ approvedQuantity ≤ quantity
```

#### c) `Delivery` + `DeliveryItem` — Phiếu xuất kho

**`deliveries`**:

| Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | int | PK | |
| `code` | varchar(30) | **UNIQUE** | `PX…` |
| `requisitionId` | int | FK → `requisitions.id`, `ON DELETE RESTRICT` | Đề nghị nguồn |
| `warehouseId` | int | FK → `locations.id`, `ON DELETE RESTRICT` | Kho xuất |
| `storeId` | int | FK → `locations.id`, `ON DELETE RESTRICT` | Cửa hàng nhận |
| `parentDeliveryId` | int | FK → `deliveries.id`, **self-reference**, NULL, `ON DELETE SET NULL` | **Phiếu bổ sung** trỏ về phiếu gốc |
| `status` | enum `DeliveryStatus` | default `PENDING` | |
| `note` | varchar(255) | NULL | |
| `createdBy` | int | NOT NULL | |
| `approvedBy` | int | NULL | Kho duyệt xuất |
| `approvedAt` | datetime | NULL | |
| `receivedBy` | int | NULL | Cửa hàng xác nhận nhận |
| `receivedAt` | datetime | NULL | |

**`delivery_items`**:

| Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | int | PK | |
| `deliveryId` | int | FK → `deliveries.id`, `ON DELETE CASCADE` | |
| `productId` | int | FK → `products.id` | |
| `unitId` | int | FK → `units.id` | |
| `quantity` | decimal(15,3) | NOT NULL | **Số kho xuất** |
| `baseQuantity` | decimal(15,3) | NOT NULL | Đã quy đổi |
| `receivedQuantity` | decimal(15,3) | **NULL** | **Số cửa hàng thực nhận** |
| `receivedBaseQuantity` | decimal(15,3) | **NULL** | Đã quy đổi |
| `note` | varchar(255) | NULL | Ghi chú thiếu/hỏng từng dòng |

**Phân tích — quan hệ tự tham chiếu `parentDeliveryId`:**
Đây là cách mô hình hoá nghiệp vụ **"giao thiếu thì giao bù"**. Khi cửa hàng xác nhận chỉ nhận 8/10 thùng, kho tạo một phiếu xuất mới cho 2 thùng còn thiếu. Phiếu mới có `parentDeliveryId` trỏ về phiếu gốc, tạo thành chuỗi:

```text
PX20251124001 (gốc: xuất 10 thùng, nhận 8)
      └── PX20251124002 (bổ sung: xuất 2 thùng)
```

Quy tắc nghiệp vụ đi kèm: **một đề nghị chỉ có đúng một phiếu xuất chính** (`parentDeliveryId IS NULL`), nhưng có thể có nhiều phiếu bổ sung.

#### d) `StockReturn` + `StockReturnItem` — Phiếu trả hàng

**`returns`**:

| Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | int | PK | |
| `code` | varchar(30) | **UNIQUE** | `PT…` |
| `storeId` | int | FK → `locations.id`, RESTRICT | Cửa hàng trả |
| `warehouseId` | int | FK → `locations.id`, RESTRICT | Kho nhận |
| `status` | enum `ReturnStatus` | default `PENDING` | |
| `reason` | enum `ReturnReason` | **NOT NULL** | **Lý do trả — bắt buộc** |
| `note` | varchar(255) | NULL | |
| `rejectReason` | varchar(255) | NULL | Lý do kho từ chối |
| `createdBy` | int | NOT NULL | |
| `approvedBy` / `approvedAt` | int / datetime | NULL | Kho duyệt |
| `receivedBy` / `receivedAt` | int / datetime | NULL | Kho xác nhận nhận |

**Enum `ReturnReason`:**

| Giá trị | Ý nghĩa |
|---|---|
| `DAMAGED` | Hàng hỏng |
| `EXPIRED` | Hết hạn sử dụng |
| `WRONG_ITEM` | Giao sai mặt hàng |
| `EXCESS` | Thừa so với đơn |
| `OTHER` | Lý do khác (ghi chi tiết ở `note`) |

**`return_items`** — tương tự `delivery_items`: `returnId`, `productId`, `unitId`, `quantity`, `baseQuantity`, `receivedQuantity`, `receivedBaseQuantity`, `note`.

**Phân tích — vì sao trả hàng cần 3 bước?**
`PENDING → APPROVED → RECEIVED`. Lý do:
- **PENDING**: cửa hàng khai báo, tồn kho **chưa đổi** — tránh việc cửa hàng tự dời hàng ra khỏi sổ.
- **APPROVED**: kho đồng ý nhận → trừ tồn cửa hàng. Đây là lúc hàng rời khỏi cửa hàng trên giấy tờ.
- **RECEIVED**: kho đếm thực tế → cộng tồn kho theo **số thực nhận**. Cho phép số thực nhận nhỏ hơn số khai báo (hàng hỏng nặng hơn khi vận chuyển).

#### e) `Sale` + `SaleItem` — Phiếu bán hàng

**`sales`**:

| Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | int | PK | |
| `code` | varchar(30) | **UNIQUE** | `BH…` |
| `storeId` | int | FK → `locations.id`, RESTRICT | Cửa hàng bán |
| `saleDate` | **date** | NOT NULL | Ngày bán (khác `createdAt` — cho phép nhập bù doanh thu ngày trước) |
| `status` | enum `SaleStatus` | default `RECORDED` | `RECORDED` \| `CANCELLED` |
| `totalRevenue` | decimal(15,2) | default 0 | **Tổng doanh thu đã chốt** |
| `note` | varchar(255) | NULL | |
| `cancelReason` | varchar(255) | NULL | **Lý do huỷ — bắt buộc khi huỷ** |
| `cancelledBy` | int | NULL | Người huỷ (có thể khác người bán) |
| `cancelledAt` | datetime | NULL | Thời điểm huỷ |
| `createdBy` | int | NOT NULL | Người bán |

**`sale_items`**:

| Thuộc tính | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | int | PK | |
| `saleId` | int | FK → `sales.id`, `ON DELETE CASCADE` | |
| `productId` | int | FK → `products.id` | |
| `unitId` | int | FK → `units.id` | ĐVT lúc bán |
| `quantity` | decimal(15,3) | NOT NULL | Số lượng bán theo ĐVT |
| `baseQuantity` | decimal(15,3) | NOT NULL | Đã quy đổi |
| `unitPrice` | decimal(15,2) | NOT NULL | **Giá snapshot tại thời điểm bán** |
| `revenue` | decimal(15,2) | NOT NULL | **`= quantity × unitPrice`** |

**Phân tích — cơ chế "snapshot giá" (điểm thiết kế quan trọng nhất):**

Giả sử ngày 01/11 bán 10 lon nước ngọt giá 10.000đ → doanh thu 100.000đ. Ngày 05/11 admin tăng giá lên 12.000đ. Nếu `sale_items` chỉ lưu `productId` và `quantity`, khi xem lại doanh thu tháng 11 hệ thống sẽ tính 10 × 12.000 = 120.000đ — **sai lịch sử**.

Bằng cách **sao chép `unitPrice` vào dòng bán tại thời điểm lập phiếu**, doanh thu đã ghi là bất biến. Đây cũng là lý do `totalRevenue` được lưu ở bảng cha thay vì tính lại bằng `SUM()` mỗi lần báo cáo.

**Quan hệ với `User`:** `Sale.creator` là `@ManyToOne` tới `User` nhưng khai báo `createForeignKeyConstraints: false` — chỉ dùng để đọc tên người bán khi hiển thị, **không** tạo khóa ngoại thật vì cột `created_by` đã tồn tại và không muốn chặn việc xoá tài khoản.

### 2.3.5. Bảng ánh xạ đối tượng ↔ nghiệp vụ

| Đối tượng (Entity) | Bảng | Loại | Nghiệp vụ sử dụng | Số cột chính |
|---|---|---|---|---|
| `User` | `users` | Danh mục | Xác thực, tài khoản, ghi nhận người thao tác | 9 |
| `Location` | `locations` | Danh mục | Kho/cửa hàng, phạm vi dữ liệu | 8 |
| `Category` | `categories` | Danh mục | Phân loại, báo cáo cơ cấu | 5 |
| `Unit` | `units` | Danh mục | Đơn vị tính | 2 |
| `Product` | `products` | Danh mục | Sản phẩm, tồn kho, bán hàng | 8 |
| `ProductUnit` | `product_units` | Danh mục | Quy đổi ĐVT, giá bán | 5 |
| `Inventory` | `inventories` | Tồn kho | Xem tồn | 4 |
| `InventoryTransaction` | `inventory_transactions` | Tồn kho | Thẻ kho, kiểm toán | 9 |
| `StockImport` | `stock_imports` | Chứng từ | Nhập kho | 6 |
| `StockImportItem` | `stock_import_items` | Chứng từ | Nhập kho | 6 |
| `Requisition` | `requisitions` | Chứng từ | Đề nghị cấp hàng | 11 |
| `RequisitionItem` | `requisition_items` | Chứng từ | Đề nghị cấp hàng | 8 |
| `Delivery` | `deliveries` | Chứng từ | Xuất kho, bổ sung, nhận hàng | 14 |
| `DeliveryItem` | `delivery_items` | Chứng từ | Xuất kho, nhận hàng | 9 |
| `StockReturn` | `returns` | Chứng từ | Trả hàng | 13 |
| `StockReturnItem` | `return_items` | Chứng từ | Trả hàng | 9 |
| `Sale` | `sales` | Chứng từ | Bán hàng, huỷ phiếu | 13 |
| `SaleItem` | `sale_items` | Chứng từ | Bán hàng, doanh thu | 7 |

---

## 2.4. Phân tích chức năng của Website

### 2.4.1. Sơ đồ use case tổng quát

```mermaid
flowchart LR
    ADMIN(["👤 Quản trị viên<br/>ADMIN"])
    KHO(["👤 Quản lý kho<br/>WAREHOUSE_MANAGER"])
    CH(["👤 Quản lý cửa hàng<br/>STORE_MANAGER"])
    NV(["👤 Nhân viên bán hàng<br/>STORE_STAFF"])

    subgraph S1["Xác thực & Tài khoản"]
        UC01(("UC01<br/>Đăng nhập"))
        UC02(("UC02<br/>Làm mới phiên / Đăng xuất"))
        UC03(("UC03<br/>Quản lý tài khoản"))
    end

    subgraph S2["Danh mục"]
        UC04(("UC04<br/>Quản lý kho / cửa hàng"))
        UC05(("UC05<br/>Quản lý nhóm hàng"))
        UC06(("UC06<br/>Quản lý đơn vị tính"))
        UC07(("UC07<br/>Quản lý sản phẩm<br/>& giá theo ĐVT"))
    end

    subgraph S3["Kho & Tồn kho"]
        UC08(("UC08<br/>Nhập kho"))
        UC09(("UC09<br/>Xem tồn kho"))
        UC10(("UC10<br/>Xem lịch sử giao dịch"))
    end

    subgraph S4["Cấp hàng"]
        UC11(("UC11<br/>Tạo đề nghị cấp hàng"))
        UC12(("UC12<br/>Duyệt / Từ chối đề nghị"))
        UC13(("UC13<br/>Huỷ đề nghị"))
        UC14(("UC14<br/>Tạo phiếu xuất kho"))
        UC15(("UC15<br/>Duyệt phiếu xuất"))
        UC16(("UC16<br/>Xác nhận nhận hàng"))
        UC17(("UC17<br/>Tạo phiếu xuất bổ sung"))
        UC18(("UC18<br/>Huỷ phiếu xuất"))
    end

    subgraph S5["Trả hàng"]
        UC19(("UC19<br/>Tạo phiếu trả"))
        UC20(("UC20<br/>Duyệt / Từ chối phiếu trả"))
        UC21(("UC21<br/>Kho xác nhận nhận trả"))
        UC22(("UC22<br/>Huỷ phiếu trả"))
    end

    subgraph S6["Bán hàng"]
        UC23(("UC23<br/>Tra mặt hàng còn tồn"))
        UC24(("UC24<br/>Lập phiếu bán"))
        UC25(("UC25<br/>Tra cứu phiếu bán"))
        UC26(("UC26<br/>Huỷ phiếu bán"))
    end

    subgraph S7["Báo cáo"]
        UC27(("UC27<br/>Dashboard tổng hợp"))
        UC28(("UC28<br/>Doanh thu theo cửa hàng"))
        UC29(("UC29<br/>Xu hướng doanh thu"))
        UC30(("UC30<br/>Cơ cấu nhóm hàng"))
        UC31(("UC31<br/>Top sản phẩm"))
    end

    ADMIN --> UC01
    ADMIN --> UC02
    ADMIN --> UC03
    ADMIN --> UC04
    ADMIN --> UC05
    ADMIN --> UC06
    ADMIN --> UC07
    ADMIN --> UC08
    ADMIN --> UC09
    ADMIN --> UC10
    ADMIN --> UC12
    ADMIN --> UC14
    ADMIN --> UC15
    ADMIN --> UC17
    ADMIN --> UC18
    ADMIN --> UC20
    ADMIN --> UC21
    ADMIN --> UC25
    ADMIN --> UC26
    ADMIN --> UC27
    ADMIN --> UC28
    ADMIN --> UC29
    ADMIN --> UC30
    ADMIN --> UC31

    KHO --> UC01
    KHO --> UC02
    KHO --> UC09
    KHO --> UC10
    KHO --> UC08
    KHO --> UC12
    KHO --> UC14
    KHO --> UC15
    KHO --> UC17
    KHO --> UC18
    KHO --> UC20
    KHO --> UC21
    KHO --> UC25
    KHO --> UC27
    KHO --> UC28
    KHO --> UC29
    KHO --> UC30
    KHO --> UC31

    CH --> UC01
    CH --> UC02
    CH --> UC09
    CH --> UC11
    CH --> UC13
    CH --> UC16
    CH --> UC19
    CH --> UC22
    CH --> UC23
    CH --> UC24
    CH --> UC25
    CH --> UC26
    CH --> UC27
    CH --> UC28
    CH --> UC29
    CH --> UC30
    CH --> UC31

    NV --> UC01
    NV --> UC02
    NV --> UC09
    NV --> UC23
    NV --> UC24
    NV --> UC25

    UC12 -.->|include| UC14
    UC16 -.->|extend| UC17
    UC24 -.->|include| UC23
    UC24 -.->|include| UC09
```

### 2.4.2. Ma trận phân quyền chi tiết

Ký hiệu: ✅ = được phép · 👁 = chỉ xem · — = không có quyền · **CH** = chỉ cửa hàng được gán · **Mình** = chỉ dữ liệu do chính mình tạo

| STT | Chức năng | ADMIN | QUẢN LÝ KHO | QUẢN LÝ CH | NHÂN VIÊN |
|---:|---|:---:|:---:|:---:|:---:|
| 1 | Đăng nhập / Đăng xuất | ✅ | ✅ | ✅ | ✅ |
| 2 | Quản lý tài khoản | ✅ | — | — | — |
| 3 | Quản lý kho / cửa hàng | ✅ | 👁 | 👁 **CH** | 👁 **CH** |
| 4 | Quản lý nhóm hàng | ✅ | 👁 | 👁 | 👁 |
| 5 | Quản lý đơn vị tính | ✅ | 👁 | 👁 | 👁 |
| 6 | Quản lý sản phẩm & giá | ✅ | 👁 | 👁 | 👁 |
| 7 | Nhập kho | ✅ | ✅ | — | — |
| 8 | Xem tồn kho | ✅ Tất cả | ✅ Tất cả | 👁 **CH** | 👁 **CH** |
| 9 | Xem lịch sử giao dịch | ✅ | ✅ | 👁 **CH** | — |
| 10 | Tạo đề nghị cấp hàng | — | — | ✅ | — |
| 11 | Duyệt / Từ chối đề nghị | ✅ | ✅ | — | — |
| 12 | Huỷ đề nghị | ✅ | — | ✅ **CH** | — |
| 13 | Tạo phiếu xuất kho | ✅ | ✅ | — | — |
| 14 | Duyệt phiếu xuất | ✅ | ✅ | — | — |
| 15 | Xác nhận nhận hàng | ✅ | — | ✅ **CH** | — |
| 16 | Tạo phiếu xuất bổ sung | ✅ | ✅ | — | — |
| 17 | Huỷ phiếu xuất | ✅ | ✅ | — | — |
| 18 | Tạo phiếu trả hàng | — | — | ✅ | — |
| 19 | Duyệt / Từ chối phiếu trả | ✅ | ✅ | — | — |
| 20 | Kho xác nhận nhận trả | ✅ | ✅ | — | — |
| 21 | Huỷ phiếu trả | ✅ | — | ✅ **CH** | — |
| 22 | Lập phiếu bán | — | — | ✅ | ✅ |
| 23 | Xem phiếu bán | ✅ Tất cả | ✅ Tất cả | 👁 **CH** | 👁 **Mình** |
| 24 | Huỷ phiếu bán | ✅ | — | ✅ **CH** | — |
| 25 | Dashboard & báo cáo | ✅ Tất cả | ✅ Tất cả | 👁 **CH** | — |

### 2.4.3. Nguyên tắc phân quyền: "Đóng mặc định" (Deny-by-default)

Đây là **quyết định kiến trúc quan trọng** của hệ thống, được thể hiện trong `src/guards/roles.guard.ts`.

**Vấn đề đặt ra:** cách làm phổ biến là *"cho phép tất cả, trừ khi bị chặn"*. Với hệ thống này, nhân viên bán hàng (`STORE_STAFF`) được thêm vào **sau** khi các API đã tồn tại. Nếu theo cách "mở mặc định", chỉ cần một controller quên khai báo `@Roles()` là nhân viên bán hàng có ngay quyền xem doanh thu toàn chuỗi hoặc huỷ phiếu.

**Giải pháp đã chọn:** guard chặn `403` với **mọi endpoint không khai báo `@Roles(...)`**, trừ endpoint có `@Public()`.

```text
Request → JwtAuthGuard → (có @Public? có → cho qua)
                       → (không → xác thực JWT, sai/thiếu → 401)
         → RolesGuard  → (không có @Roles? → 403 "chưa được cấu hình quyền")
                       → (role ∉ danh sách? → 403 "không có quyền")
                       → Controller
```

**Hệ quả tích cực:**
- Khi thêm vai trò mới, vai trò đó **mặc định không có quyền gì** — phải thêm tay vào từng endpoint.
- Mọi quyền đều **hiển thị tường minh** ngay trong controller, dễ rà soát.
- Rủi ro do lập trình viên quên khai báo được chuyển từ "lộ dữ liệu" thành "API không dùng được" — lỗi an toàn hơn nhiều.

**Nhóm quyền dùng chung** (`src/common/constants/role-groups.ts`) — tránh lặp danh sách vai trò ở từng controller:

| Hằng số | Thành phần | Dùng cho |
|---|---|---|
| `ALL_STAFF` | ADMIN, WAREHOUSE_MANAGER, STORE_MANAGER, STORE_STAFF | Đọc danh mục, xem tồn kho, xem phiếu bán |
| `BACK_OFFICE` | ADMIN, WAREHOUSE_MANAGER, STORE_MANAGER | Xem số liệu tổng hợp, lịch sử giao dịch, duyệt/từ chối phiếu |
| `WAREHOUSE_SIDE` | ADMIN, WAREHOUSE_MANAGER | Nghiệp vụ kho |
| `STORE_SIDE` | STORE_MANAGER, STORE_STAFF | Bán hàng tại quầy |

### 2.4.4. Phân quyền hai lớp: Route + Tầng dữ liệu

Chặn ở route **chưa đủ**. Cùng là vai trò `STORE_MANAGER`, quản lý cửa hàng CH01 phải **không** xem được dữ liệu của CH02 — nhưng `@Roles(Role.STORE_MANAGER)` không phân biệt được điều này.

Vì vậy hệ thống áp dụng **lớp chặn thứ hai tại tầng service**, theo nguyên tắc: *không tin tham số định danh do client gửi lên; luôn lấy từ token.*

| Service | Hàm bảo vệ | Cơ chế |
|---|---|---|
| `sales` | `resolveStoreId` / `assertStoreAccount` / `assertCanView` | STORE_STAFF: ép `storeId = locationId` **và** `createdBy = userId`; STORE_MANAGER: ép `storeId = locationId` |
| `inventories` | `resolveLocationId` | STORE_SIDE bị ép về cửa hàng của mình, bỏ qua `locationId` gửi lên |
| `locations` | `resolveScopedLocationId` | STORE_SIDE chỉ thấy đúng cửa hàng của mình |
| `dashboard` | `resolveStoreId` | Chặn STORE_STAFF (403); ép STORE_MANAGER về cửa hàng mình |
| `requisitions` | `assertCanView` | STORE_MANAGER chỉ xem đề nghị của cửa hàng mình |
| `deliveries` | `assertCanView` / kiểm tra trong `confirm` | STORE_MANAGER chỉ xem/xác nhận phiếu của cửa hàng mình |

**Ví dụ minh hoạ (`SalesService.findAll`):**

```typescript
if (user.role === Role.STORE_STAFF) {
  // Bỏ qua hoàn toàn storeId/createdBy trong query string
  qb.andWhere('sale.storeId = :storeId', { storeId: user.locationId });
  qb.andWhere('sale.createdBy = :createdBy', { createdBy: user.id });
} else if (user.role === Role.STORE_MANAGER) {
  qb.andWhere('sale.storeId = :storeId', { storeId: user.locationId });
  // chỉ được lọc thêm theo nhân viên, không được đổi cửa hàng
  if (query.createdBy) { /* ... */ }
}
```

### 2.4.5. Danh sách chức năng chi tiết

#### Nhóm A — Xác thực & Tài khoản

| Mã | Chức năng | Tác nhân | Mô tả & quy tắc |
|---|---|---|---|
| CN-A1 | Đăng nhập | Tất cả | Nhập username/mật khẩu. Xác thực bằng `bcrypt.compare`. Tài khoản `isActive = false` → 403 "Tài khoản đã bị khoá". Thành công → cấp **access token** (JWT, mặc định 15 phút) + **refresh token** (7 ngày), cả hai lưu trong **httpOnly cookie**. Ghi băm refresh token vào `users.refreshTokenHash` |
| CN-A2 | Làm mới phiên | Tất cả | Đọc refresh token từ cookie hoặc body; xác minh chữ ký; so khớp băm với DB. Hợp lệ → cấp cặp token mới (xoay vòng token) |
| CN-A3 | Đăng xuất | Tất cả | Xoá 2 cookie và đặt `refreshTokenHash = null` → **thu hồi phiên trên mọi thiết bị** |
| CN-A4 | Xem hồ sơ | Tất cả | Trả thông tin công khai (đã loại `passwordHash`, `refreshTokenHash`) |
| CN-A5 | Danh sách tài khoản | ADMIN | Lọc theo từ khóa (username/họ tên), vai trò, địa điểm; phân trang |
| CN-A6 | Tạo tài khoản | ADMIN | Ràng buộc: username 3–50 ký tự và **không trùng**; mật khẩu 6–72 ký tự; họ tên 2–100. Gán địa điểm theo vai trò: ADMIN → NULL; STORE_MANAGER / STORE_STAFF → **bắt buộc** và phải là `type = STORE`; WAREHOUSE_MANAGER → nếu có thì phải là `type = WAREHOUSE` |
| CN-A7 | Sửa tài khoản | ADMIN | Đổi họ tên, vai trò, địa điểm, trạng thái. Nếu đổi mật khẩu → băm lại và **xoá `refreshTokenHash`** (buộc đăng nhập lại) |
| CN-A8 | Xoá tài khoản | ADMIN | **Không cho xoá chính mình** (`id === currentUserId`) |

#### Nhóm B — Quản lý danh mục

| Mã | Chức năng | Tác nhân | Mô tả & quy tắc |
|---|---|---|---|
| CN-B1 | Quản lý kho/cửa hàng | ADMIN ghi; mọi vai trò đọc | CRUD theo mã (`code` UNIQUE) và `type`. "Xoá" = `isActive = false` (giữ lịch sử). Vai trò cửa hàng chỉ đọc được cửa hàng mình |
| CN-B2 | Quản lý nhóm hàng | ADMIN ghi; mọi vai trò đọc | CRUD. Tên UNIQUE. **Không xoá được** khi còn sản phẩm thuộc nhóm (thông báo: "còn N sản phẩm thuộc nhóm này") |
| CN-B3 | Quản lý đơn vị tính | ADMIN ghi; mọi vai trò đọc | CRUD. Tên UNIQUE |
| CN-B4 | Quản lý sản phẩm | ADMIN ghi; mọi vai trò đọc | Tạo sản phẩm kèm danh sách ĐVT. Ràng buộc: SKU UNIQUE; nhóm hàng và ĐVT cơ bản phải tồn tại; danh sách ĐVT không trùng; **phải chứa ĐVT cơ bản**; ĐVT cơ bản **`factor = 1`**. Sửa: nếu đổi ĐVT cơ bản thì **bắt buộc gửi kèm** danh sách ĐVT. "Xoá" = ngừng kinh doanh (`isActive = false`) |

#### Nhóm C — Kho & Tồn kho

| Mã | Chức năng | Tác nhân | Mô tả & quy tắc |
|---|---|---|---|
| CN-C1 | Xem tồn kho | `ALL_STAFF` | Danh sách tồn theo địa điểm + sản phẩm; lọc theo `locationId`, `productId`, từ khóa (tên/SKU); phân trang. STORE_SIDE bị ép về cửa hàng mình |
| CN-C2 | Xem lịch sử giao dịch | `BACK_OFFICE` | "Thẻ kho": lọc theo địa điểm, sản phẩm, loại giao dịch, khoảng thời gian, từ khóa. Sắp xếp mới nhất trước |
| CN-C3 | Nhập kho | ADMIN, QUẢN LÝ KHO | Chọn kho (bắt buộc `type = WAREHOUSE`), danh sách mặt hàng (sản phẩm, ĐVT, số lượng ≥ 0,001). **Cộng tồn kho ngay** khi lưu, trong cùng transaction |

#### Nhóm D — Cấp hàng (Đề nghị → Xuất kho → Nhận hàng)

| Mã | Chức năng | Tác nhân | Mô tả & quy tắc |
|---|---|---|---|
| CN-D1 | Tạo đề nghị | QUẢN LÝ CH | Cửa hàng **lấy từ token**, không từ request. Chỉ chọn sản phẩm `isActive = true` và ĐVT thuộc đúng sản phẩm đó. Tạo ở trạng thái `PENDING` |
| CN-D2 | Duyệt đề nghị | ADMIN, QUẢN LÝ KHO | Chỉ duyệt được đề nghị `PENDING`. Có thể duyệt **giảm số lượng** từng dòng: `0 ≤ duyệt ≤ yêu cầu`. Hệ thống tính `approvedBaseQuantity`. Chuyển `APPROVED` |
| CN-D3 | Từ chối đề nghị | ADMIN, QUẢN LÝ KHO | Chỉ với `PENDING`. **Bắt buộc nhập lý do** → lưu `rejectReason`, chuyển `REJECTED` |
| CN-D4 | Huỷ đề nghị | ADMIN, QUẢN LÝ CH | Chỉ với `PENDING`. QUẢN LÝ CH chỉ huỷ được đề nghị của cửa hàng mình |
| CN-D5 | Tạo phiếu xuất | ADMIN, QUẢN LÝ KHO | Chỉ từ đề nghị `APPROVED`. **Mỗi đề nghị chỉ một phiếu xuất chính** (`parentDeliveryId IS NULL`). Chỉ lấy các dòng duyệt > 0. Tự động chọn kho trung tâm đang hoạt động. Chuyển đề nghị → `DELIVERY_CREATED`. **Chưa trừ tồn kho** |
| CN-D6 | Duyệt phiếu xuất | ADMIN, QUẢN LÝ KHO | Chỉ với `PENDING`. **Trừ tồn kho trung tâm** theo `baseQuantity`; chuyển đề nghị → `FULFILLED` |
| CN-D7 | Xác nhận nhận hàng | ADMIN, QUẢN LÝ CH | Chỉ với phiếu `APPROVED`. QUẢN LÝ CH chỉ xác nhận phiếu của cửa hàng mình. Nhập **số thực nhận** từng dòng: `0 ≤ thực nhận ≤ số xuất`, kèm ghi chú. Hệ thống **cộng tồn cửa hàng theo số thực nhận**; chuyển `RECEIVED` |
| CN-D8 | Tạo phiếu bổ sung | ADMIN, QUẢN LÝ KHO | Chỉ từ phiếu đã `RECEIVED`. Tính phần thiếu `= số xuất − số thực nhận`; nếu không có dòng thiếu → báo lỗi. Tạo phiếu mới `PENDING` với `parentDeliveryId` |
| CN-D9 | Huỷ phiếu xuất | ADMIN, QUẢN LÝ KHO | Chỉ với `PENDING` (chưa ảnh hưởng tồn kho) |

#### Nhóm E — Trả hàng

| Mã | Chức năng | Tác nhân | Mô tả & quy tắc |
|---|---|---|---|
| CN-E1 | Tạo phiếu trả | QUẢN LÝ CH | Cửa hàng, kho lấy từ token/hệ thống. **Bắt buộc chọn lý do** (`DAMAGED`/`EXPIRED`/`WRONG_ITEM`/`EXCESS`/`OTHER`). Trạng thái `PENDING`, **chưa đổi tồn kho** |
| CN-E2 | Duyệt phiếu trả | ADMIN, QUẢN LÝ KHO | Chỉ với `PENDING`. **Trừ tồn cửa hàng** chuyển `APPROVED` |
| CN-E3 | Từ chối phiếu trả | ADMIN, QUẢN LÝ KHO | Chỉ với `PENDING`. Bắt buộc lý do → `REJECTED` |
| CN-E4 | Kho xác nhận nhận | ADMIN, QUẢN LÝ KHO | Chỉ với phiếu `APPROVED`. Nhập số thực nhận (`0 ≤ thực nhận ≤ số khai`). **Cộng tồn kho trung tâm** chuyển `RECEIVED` |
| CN-E5 | Huỷ phiếu trả | ADMIN, QUẢN LÝ CH | Chỉ với `PENDING`. QUẢN LÝ CH chỉ huỷ phiếu của cửa hàng mình |

#### Nhóm F — Bán hàng

| Mã | Chức năng | Tác nhân | Mô tả & quy tắc |
|---|---|---|---|
| CN-F1 | Tra mặt hàng còn tồn | STORE_SIDE | Trả các sản phẩm `isActive` và có tồn **> 0** tại đúng cửa hàng của người dùng, kèm từng ĐVT với `availableInUnit = Math.floor(tồn / factor)`. Chỉ ĐVT còn bán được mới hiện ra |
| CN-F2 | Lập phiếu bán | STORE_SIDE | Mỗi lần lưu = một hoá đơn. Cửa hàng lấy từ token. Giá lấy từ `product_units.price` và **snapshot** vào dòng bán. Doanh thu = `Σ(quantity × unitPrice)`, làm tròn qua `roundMoney`. **Trừ tồn cửa hàng ngay** trong cùng transaction — nếu tồn không đủ thì huỷ toàn bộ phiếu |
| CN-F3 | Xem danh sách phiếu bán | `ALL_STAFF` | STORE_STAFF: chỉ đơn mình tạo; QUẢN LÝ CH: đơn của cửa hàng mình + lọc theo người bán; ADMIN/KHO: toàn bộ + lọc theo cửa hàng và người bán. Kèm tên và vai trò người bán |
| CN-F4 | Tra người bán | `BACK_OFFICE` | Chỉ trả tài khoản **thực sự đã lập ít nhất một phiếu**, dùng đổ bộ lọc đối soát |
| CN-F5 | Huỷ phiếu bán | ADMIN, QUẢN LÝ CH | Chỉ với `RECORDED`. **Bắt buộc nhập lý do 3–255 ký tự**. **Hoàn tồn kho** chuyển `CANCELLED`, lưu `cancelledBy` + `cancelledAt` để kiểm toán |

#### Nhóm G — Báo cáo & Thống kê

| Mã | Chức năng | Tác nhân | Mô tả |
|---|---|---|---|
| CN-G1 | Dashboard tổng hợp | `BACK_OFFICE` | Doanh thu, số phiếu bán, tổng sản lượng bán; số đề nghị chờ duyệt; số phiếu xuất chờ duyệt; số phiếu chờ cửa hàng xác nhận; số phiếu trả chờ duyệt; số dòng tồn dưới ngưỡng **(ngưỡng = 20 đơn vị cơ bản)** |
| CN-G2 | Doanh thu theo cửa hàng | `BACK_OFFICE` | Nhóm theo cửa hàng: mã, tên, doanh thu, số phiếu. Sắp giảm dần theo doanh thu |
| CN-G3 | Xu hướng doanh thu | `BACK_OFFICE` | Nhóm theo **ngày** hoặc **tháng** (`DATE_FORMAT`), sắp tăng dần theo kỳ |
| CN-G4 | Cơ cấu nhóm hàng | `BACK_OFFICE` | Dựa trên phiếu xuất `APPROVED`/`RECEIVED`: số lượng và giá trị theo nhóm, kèm **% tỷ trọng** |
| CN-G5 | Top sản phẩm | `BACK_OFFICE` | Top N (1–50, mặc định 10) theo **doanh thu** hoặc **số lượng** |

> Mọi báo cáo chỉ tính trên phiếu bán `status = RECORDED` — phiếu `CANCELLED` bị loại khỏi doanh thu, đảm bảo huỷ phiếu là "xoá" doanh thu một cách có kiểm soát.

### 2.4.6. Luồng nghiệp vụ chi tiết

#### Luồng 1: Cấp hàng Kho → Cửa hàng (luồng chính của hệ thống)

```mermaid
sequenceDiagram
    autonumber
    actor CH as Quản lý cửa hàng
    actor K as Admin / Quản lý kho
    participant HT as Hệ thống
    participant DB as MySQL

    CH->>HT: POST /api/requisitions
    HT->>HT: Kiểm tra SĐT, ĐVT thuộc sản phẩm
    HT->>DB: Tạo Requisition + Items (PENDING)
    HT-->>CH: DN20251124001

    K->>HT: PATCH /api/requisitions/:id/approve
    HT->>HT: Kiểm tra 0 ≤ duyệt ≤ yêu cầu
    HT->>DB: status = APPROVED

    K->>HT: POST /api/deliveries { requisitionId }
    HT->>HT: Kiểm tra chưa có phiếu xuất chính
    HT->>DB: Tạo Delivery + Items (PENDING)<br/>Requisition → DELIVERY_CREATED
    Note over HT,DB: CHƯA trừ tồn kho

    K->>HT: PATCH /api/deliveries/:id/approve
    HT->>DB: BEGIN TRANSACTION
    HT->>DB: Inventory(kho) −= baseQuantity<br/>+ ghi InventoryTransaction (DELIVERY_OUT)
    HT->>DB: Delivery → APPROVED<br/>Requisition → FULFILLED
    HT->>DB: COMMIT

    CH->>HT: PATCH /api/deliveries/:id/confirm { thực nhận }
    HT->>HT: Kiểm tra 0 ≤ thực nhận ≤ số xuất
    HT->>DB: BEGIN TRANSACTION
    HT->>DB: Inventory(cửa hàng) += receivedBaseQuantity<br/>+ ghi InventoryTransaction (DELIVERY_IN)
    HT->>DB: Delivery → RECEIVED
    HT->>DB: COMMIT

    opt Có thiếu / hỏng
        K->>HT: POST /api/deliveries/:id/supplement
        HT->>DB: Tạo Delivery bổ sung<br/>parentDeliveryId = phiếu gốc
    end
```

**Điểm then chốt về thiết kế:** *duyệt đề nghị **không** tự tạo phiếu xuất*. Đây là thao tác thủ công có chủ đích để kho kiểm soát số lượng thực xuất (ví dụ: kho còn ít hàng, cho xuất một phần trước).

**Bảng chuyển trạng thái:**

| Trạng thái đề nghị | Ý nghĩa | Ai chuyển tới |
|---|---|---|
| `PENDING` | Chờ kho duyệt | Hệ thống khi CH tạo |
| `APPROVED` | Kho đã duyệt | ADMIN/KHO qua `approve` |
| `DELIVERY_CREATED` | Đã có phiếu xuất chính | Hệ thống khi `POST /deliveries` |
| `FULFILLED` | Đã xuất xong | Hệ thống khi duyệt phiếu xuất |
| `REJECTED` | Bị từ chối | ADMIN/KHO qua `reject` |
| `CANCELLED` | Cửa hàng huỷ | CH/ADMIN qua `cancel` |

#### Luồng 2: Trả hàng Cửa hàng → Kho

```mermaid
sequenceDiagram
    autonumber
    actor CH as Quản lý cửa hàng
    actor K as Admin / Quản lý kho
    participant HT as Hệ thống

    CH->>HT: POST /api/returns (bắt buộc reason)
    HT->>HT: PENDING — tồn kho CHƯA đổi
    K->>HT: PATCH /api/returns/:id/approve
    HT->>HT: TRỪ tồn cửa hàng (RETURN_OUT) → APPROVED
    K->>HT: PATCH /api/returns/:id/confirm (số thực nhận)
    HT->>HT: CỘNG tồn kho (RETURN_IN) → RECEIVED
```

#### Luồng 3: Bán hàng tại quầy

```mermaid
sequenceDiagram
    autonumber
    actor NV as Nhân viên / QL cửa hàng
    actor QL as Quản lý cửa hàng / Admin
    participant HT as Hệ thống

    NV->>HT: GET /api/sales/sellable-products
    HT-->>NV: Mặt hàng còn tồn + ĐVT bán được

    NV->>HT: POST /api/sales { items }
    HT->>HT: Lấy giá từ product_units → snapshot
    HT->>HT: revenue = quantity × unitPrice
    HT->>HT: BEGIN — tạo Sale + Items<br/>trừ tồn cửa hàng (SALE)<br/>— COMMIT
    HT-->>NV: BH20251124018

    opt Bán nhầm / khách trả hàng
        QL->>HT: PATCH /api/sales/:id/cancel { reason }
        HT->>HT: BẮT BUỘC lý do 3–255 ký tự
        HT->>HT: Hoàn tồn (SALE, quantityChange > 0)<br/>→ CANCELLED + lưu cancelledBy/At
    end
```

#### Luồng 4: Nhập kho

```text
[ADMIN | QUẢN LÝ KHO]  POST /api/stock-imports
        │
        ├─ Kiểm tra location.type == WAREHOUSE
        ├─ Kiểm tra sản phẩm tồn tại, ĐVT thuộc sản phẩm
        ├─ baseQuantity = quantity × factor  (toBaseQuantity)
        ├─ BEGIN TRANSACTION
        │    ├─ Tạo StockImport + Items
        │    ├─ Inventory(kho) += baseQuantity
        │    └─ Ghi InventoryTransaction (IMPORT)
        └─ COMMIT   (không có bước duyệt — một bước)
```

### 2.4.7. Sơ đồ trạng thái các chứng từ

```mermaid
stateDiagram-v2
    [*] --> PENDING: Cửa hàng tạo đề nghị
    PENDING --> APPROVED: Kho duyệt
    PENDING --> REJECTED: Kho từ chối
    PENDING --> CANCELLED: Cửa hàng huỷ
    APPROVED --> DELIVERY_CREATED: Tạo phiếu xuất
    DELIVERY_CREATED --> FULFILLED: Duyệt phiếu xuất
    REJECTED --> [*]
    CANCELLED --> [*]
    FULFILLED --> [*]
```

```mermaid
stateDiagram-v2
    state "Phiếu xuất kho" as DL {
        [*] --> PENDING: Kho tạo từ đề nghị
        PENDING --> APPROVED: Kho duyệt (trừ tồn kho)
        PENDING --> CANCELLED: Kho huỷ
        APPROVED --> RECEIVED: Cửa hàng xác nhận (cộng tồn CH)
        RECEIVED --> [*]
    }
```

```mermaid
stateDiagram-v2
    state "Phiếu trả hàng" as RT {
        [*] --> PENDING: Cửa hàng tạo (kèm lý do)
        PENDING --> APPROVED: Kho duyệt (trừ tồn CH)
        PENDING --> REJECTED: Kho từ chối
        PENDING --> CANCELLED: Cửa hàng huỷ
        APPROVED --> RECEIVED: Kho xác nhận (cộng tồn kho)
    }
```

```mermaid
stateDiagram-v2
    state "Phiếu bán hàng" as S {
        [*] --> RECORDED: Lập đơn (trừ tồn CH)
        RECORDED --> CANCELLED: Huỷ (bắt buộc lý do, hoàn tồn)
    }
```

### 2.4.8. Bảng tổng hợp API (65 endpoint)

Tiền tố chung `/api`. Cột **Quyền** là giá trị `@Roles` thực tế trong controller.

**Auth — `/api/auth`**

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| POST | `/auth/login` | Public | Đăng nhập, set cookie access + refresh |
| POST | `/auth/refresh` | Public | Làm mới access token |
| POST | `/auth/logout` | `ALL_STAFF` | Xoá cookie, thu hồi refresh token |
| GET | `/auth/profile` | `ALL_STAFF` | Hồ sơ người dùng hiện tại |

**Users — `/api/users`** (toàn bộ: ADMIN)

| Method | Path | Chức năng |
|---|---|---|
| GET | `/users` | Danh sách tài khoản |
| GET | `/users/:id` | Chi tiết tài khoản |
| POST | `/users` | Tạo tài khoản |
| PATCH | `/users/:id` | Sửa tài khoản |
| DELETE | `/users/:id` | Xoá tài khoản |

**Locations — `/api/locations`**

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/locations` | `ALL_STAFF` | Danh sách kho/cửa hàng (STORE_SIDE chỉ thấy CH mình) |
| GET | `/locations/:id` | `ALL_STAFF` | Chi tiết địa điểm |
| POST | `/locations` | ADMIN | Tạo địa điểm |
| PATCH | `/locations/:id` | ADMIN | Sửa địa điểm |
| DELETE | `/locations/:id` | ADMIN | Ngừng hoạt động |

**Categories — `/api/categories`**

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/categories` | `ALL_STAFF` | Danh sách nhóm hàng (kèm số sản phẩm) |
| GET | `/categories/:id` | `ALL_STAFF` | Chi tiết nhóm hàng |
| POST | `/categories` | ADMIN | Tạo nhóm hàng |
| PATCH | `/categories/:id` | ADMIN | Sửa nhóm hàng |
| DELETE | `/categories/:id` | ADMIN | Xoá nhóm hàng (chặn nếu còn sản phẩm) |

**Units — `/api/units`**

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/units` | `ALL_STAFF` | Danh sách ĐVT |
| GET | `/units/:id` | `ALL_STAFF` | Chi tiết ĐVT |
| POST | `/units` | ADMIN | Tạo ĐVT |
| PATCH | `/units/:id` | ADMIN | Sửa ĐVT |
| DELETE | `/units/:id` | ADMIN | Xoá ĐVT |

**Products — `/api/products`**

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/products` | `ALL_STAFF` | Danh sách sản phẩm kèm giá theo ĐVT |
| GET | `/products/:id` | `ALL_STAFF` | Chi tiết sản phẩm |
| POST | `/products` | ADMIN | Tạo sản phẩm + cấu hình ĐVT |
| PATCH | `/products/:id` | ADMIN | Sửa sản phẩm |
| DELETE | `/products/:id` | ADMIN | Ngừng kinh doanh |

**Inventories — `/api/inventories`**

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/inventories` | `ALL_STAFF` | Số tồn theo địa điểm |
| GET | `/inventories/history` | `BACK_OFFICE` | Lịch sử giao dịch (thẻ kho) |

**Stock imports — `/api/stock-imports`** (toàn bộ: ADMIN, WAREHOUSE_MANAGER)

| Method | Path | Chức năng |
|---|---|---|
| GET | `/stock-imports` | Danh sách phiếu nhập |
| GET | `/stock-imports/:id` | Chi tiết phiếu nhập |
| POST | `/stock-imports` | Tạo phiếu nhập (cộng tồn kho) |

**Requisitions — `/api/requisitions`**

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/requisitions` | `BACK_OFFICE` | Danh sách đề nghị |
| GET | `/requisitions/:id` | `BACK_OFFICE` | Chi tiết đề nghị |
| POST | `/requisitions` | STORE_MANAGER | Tạo đề nghị cho CH mình |
| PATCH | `/requisitions/:id/approve` | ADMIN, WAREHOUSE_MANAGER | Duyệt (có thể giảm SL) |
| PATCH | `/requisitions/:id/reject` | ADMIN, WAREHOUSE_MANAGER | Từ chối (kèm lý do) |
| PATCH | `/requisitions/:id/cancel` | ADMIN, STORE_MANAGER | Huỷ đề nghị |

**Deliveries — `/api/deliveries`**

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/deliveries` | `BACK_OFFICE` | Danh sách phiếu xuất |
| GET | `/deliveries/:id` | `BACK_OFFICE` | Chi tiết phiếu xuất |
| POST | `/deliveries` | ADMIN, WAREHOUSE_MANAGER | Tạo phiếu xuất từ đề nghị đã duyệt |
| PATCH | `/deliveries/:id/approve` | ADMIN, WAREHOUSE_MANAGER | Duyệt, trừ tồn kho |
| PATCH | `/deliveries/:id/confirm` | ADMIN, STORE_MANAGER | Xác nhận số thực nhận |
| POST | `/deliveries/:id/supplement` | ADMIN, WAREHOUSE_MANAGER | Tạo phiếu xuất bổ sung |
| PATCH | `/deliveries/:id/cancel` | ADMIN, WAREHOUSE_MANAGER | Huỷ phiếu xuất |

**Returns — `/api/returns`**

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/returns` | `BACK_OFFICE` | Danh sách phiếu trả |
| GET | `/returns/:id` | `BACK_OFFICE` | Chi tiết phiếu trả |
| POST | `/returns` | STORE_MANAGER | Tạo phiếu trả (kèm lý do) |
| PATCH | `/returns/:id/approve` | ADMIN, WAREHOUSE_MANAGER | Duyệt, trừ tồn cửa hàng |
| PATCH | `/returns/:id/reject` | ADMIN, WAREHOUSE_MANAGER | Từ chối |
| PATCH | `/returns/:id/confirm` | ADMIN, WAREHOUSE_MANAGER | Kho xác nhận nhận hàng |
| PATCH | `/returns/:id/cancel` | ADMIN, STORE_MANAGER | Huỷ phiếu trả |

**Sales — `/api/sales`**

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/sales` | `ALL_STAFF` | Danh sách phiếu bán (theo phạm vi vai trò) |
| GET | `/sales/sellable-products` | `STORE_SIDE` | Mặt hàng còn tồn tại CH mình |
| GET | `/sales/sellers` | `BACK_OFFICE` | Người bán thực sự có phiếu |
| GET | `/sales/:id` | `ALL_STAFF` | Chi tiết phiếu bán |
| POST | `/sales` | `STORE_SIDE` | Lập phiếu bán |
| PATCH | `/sales/:id/cancel` | ADMIN, STORE_MANAGER | Huỷ phiếu, hoàn tồn |

**Dashboard — `/api/dashboard`** (toàn bộ: `BACK_OFFICE`)

| Method | Path | Chức năng |
|---|---|---|
| GET | `/dashboard/summary` | Số liệu tổng hợp |
| GET | `/dashboard/revenue-by-store` | Doanh thu theo cửa hàng |
| GET | `/dashboard/revenue-trend` | Xu hướng doanh thu theo ngày/tháng |
| GET | `/dashboard/category-structure` | Cơ cấu nhóm hàng xuất kho |
| GET | `/dashboard/top-products` | Top sản phẩm |

---

## 2.5. Phân tích cơ sở dữ liệu

### 2.5.1. Hệ quản trị CSDL và quy ước thiết kế

| Hạng mục | Lựa chọn | Lý do |
|---|---|---|
| Hệ quản trị | **MySQL 8** (charset `utf8mb4`, timezone `+07:00`) | Hỗ trợ tiếng Việt đầy đủ, phổ biến, miễn phí |
| ORM | **TypeORM 0.3** với `synchronize: true` | Ánh xạ entity → bảng tự động, đồng bộ schema khi phát triển |
| Số bảng | **18 bảng** | 6 danh mục + 2 tồn kho + 10 chứng từ (5 cha + 5 chi tiết) |
| Đặt tên bảng | Số nhiều, snake_case | `users`, `inventory_transactions`, `product_units` |
| Đặt tên cột | **snake_case trong DB**, `camelCase` trong code | Dùng `@Column({ name: '...' })` để ánh xạ |
| Khóa chính | `id` INT AUTO_INCREMENT | Đơn giản, đủ cho quy mô chuỗi cửa hàng |
| Thời gian | `createdAt` (CreateDateColumn), `updatedAt` (UpdateDateColumn) | Tự động cập nhật bởi TypeORM |
| Số lượng | `decimal(15,3)` | Hỗ trợ đơn vị lẻ (0.5 kg), tránh sai số dấu phẩy động |
| Tiền tệ | `decimal(15,2)` | Đơn vị VND, 2 chữ số thập phân |
| Xoá mềm | `isActive` với `users`, `locations`, `products` | Giữ nguyên lịch sử chứng từ tham chiếu |
| Xoá thật | `categories`, `units` (khi không còn tham chiếu) | Danh mục thuần tuý |

**Chuyển kiểu `decimal`:** MySQL trả `decimal` về dạng **string** để tránh mất chính xác. Dự án dùng `decimalTransformer` (`src/common/transformers/decimal.transformer.ts`) để chuyển sang `number` khi đọc và format khi ghi.

### 2.5.2. Sơ đồ ERD đầy đủ

```mermaid
erDiagram
    LOCATIONS ||--o{ USERS : "gán tài khoản"
    LOCATIONS ||--o{ INVENTORIES : "có tồn"
    LOCATIONS ||--o{ INVENTORY_TRANSACTIONS : "phát sinh"
    LOCATIONS ||--o{ STOCK_IMPORTS : "nhập vào"
    LOCATIONS ||--o{ REQUISITIONS : "cửa hàng đề nghị"
    LOCATIONS ||--o{ DELIVERIES : "kho xuất"
    LOCATIONS ||--o{ DELIVERIES : "cửa hàng nhận"
    LOCATIONS ||--o{ RETURNS : "cửa hàng trả"
    LOCATIONS ||--o{ RETURNS : "kho nhận"
    LOCATIONS ||--o{ SALES : "cửa hàng bán"

    CATEGORIES ||--o{ PRODUCTS : "phân loại"
    UNITS ||--o{ PRODUCTS : "đơn vị cơ bản"
    PRODUCTS ||--o{ PRODUCT_UNITS : "cấu hình"
    UNITS ||--o{ PRODUCT_UNITS : "dùng"
    PRODUCTS ||--o{ INVENTORIES : "tồn"
    PRODUCTS ||--o{ INVENTORY_TRANSACTIONS : "phát sinh"

    STOCK_IMPORTS ||--|{ STOCK_IMPORT_ITEMS : "gồm"
    PRODUCTS ||--o{ STOCK_IMPORT_ITEMS : ""

    REQUISITIONS ||--|{ REQUISITION_ITEMS : "gồm"
    PRODUCTS ||--o{ REQUISITION_ITEMS : ""

    REQUISITIONS ||--o{ DELIVERIES : "sinh ra"
    DELIVERIES ||--|{ DELIVERY_ITEMS : "gồm"
    PRODUCTS ||--o{ DELIVERY_ITEMS : ""
    DELIVERIES ||--o{ DELIVERIES : "bổ sung"

    RETURNS ||--|{ RETURN_ITEMS : "gồm"
    PRODUCTS ||--o{ RETURN_ITEMS : ""

    SALES ||--|{ SALE_ITEMS : "gồm"
    PRODUCTS ||--o{ SALE_ITEMS : ""

    USERS {
        int id PK
        varchar username UK
        varchar password_hash
        varchar full_name
        enum role
        int location_id FK
        boolean is_active
        varchar refresh_token_hash
        datetime created_at
        datetime updated_at
    }

    LOCATIONS {
        int id PK
        varchar code UK
        varchar name
        enum type
        varchar address
        varchar phone
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    CATEGORIES {
        int id PK
        varchar name UK
        varchar description
        datetime created_at
        datetime updated_at
    }

    UNITS {
        int id PK
        varchar name UK
    }

    PRODUCTS {
        int id PK
        varchar sku UK
        varchar name
        int category_id FK
        int base_unit_id FK
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    PRODUCT_UNITS {
        int id PK
        int product_id FK
        int unit_id FK
        int factor
        decimal price
    }

    INVENTORIES {
        int id PK
        int location_id FK
        int product_id FK
        decimal quantity
        datetime updated_at
    }

    INVENTORY_TRANSACTIONS {
        int id PK
        int location_id FK
        int product_id FK
        decimal quantity_change
        enum type
        varchar ref_type
        int ref_id
        varchar note
        int created_by
        datetime created_at
    }

    STOCK_IMPORTS {
        int id PK
        varchar code UK
        int location_id FK
        varchar note
        int created_by
        datetime created_at
    }

    STOCK_IMPORT_ITEMS {
        int id PK
        int import_id FK
        int product_id FK
        int unit_id FK
        decimal quantity
        decimal base_quantity
    }

    REQUISITIONS {
        int id PK
        varchar code UK
        int store_id FK
        enum status
        varchar note
        int created_by
        int approved_by
        datetime approved_at
        varchar reject_reason
        datetime created_at
        datetime updated_at
    }

    REQUISITION_ITEMS {
        int id PK
        int requisition_id FK
        int product_id FK
        int unit_id FK
        decimal quantity
        decimal base_quantity
        decimal approved_quantity
        decimal approved_base_quantity
    }

    DELIVERIES {
        int id PK
        varchar code UK
        int requisition_id FK
        int warehouse_id FK
        int store_id FK
        int parent_delivery_id FK
        enum status
        varchar note
        int created_by
        int approved_by
        datetime approved_at
        int received_by
        datetime received_at
        datetime created_at
        datetime updated_at
    }

    DELIVERY_ITEMS {
        int id PK
        int delivery_id FK
        int product_id FK
        int unit_id FK
        decimal quantity
        decimal base_quantity
        decimal received_quantity
        decimal received_base_quantity
        varchar note
    }

    RETURNS {
        int id PK
        varchar code UK
        int store_id FK
        int warehouse_id FK
        enum status
        enum reason
        varchar note
        varchar reject_reason
        int created_by
        int approved_by
        datetime approved_at
        int received_by
        datetime received_at
        datetime created_at
        datetime updated_at
    }

    RETURN_ITEMS {
        int id PK
        int return_id FK
        int product_id FK
        int unit_id FK
        decimal quantity
        decimal base_quantity
        decimal received_quantity
        decimal received_base_quantity
        varchar note
    }

    SALES {
        int id PK
        varchar code UK
        int store_id FK
        date sale_date
        enum status
        decimal total_revenue
        varchar note
        varchar cancel_reason
        int cancelled_by
        datetime cancelled_at
        int created_by
        datetime created_at
        datetime updated_at
    }

    SALE_ITEMS {
        int id PK
        int sale_id FK
        int product_id FK
        int unit_id FK
        decimal quantity
        decimal base_quantity
        decimal unit_price
        decimal revenue
    }
```

### 2.5.3. Từ điển dữ liệu — chi tiết từng bảng

#### Bảng `users` — Người dùng

| STT | Cột | Kiểu | Null | Khóa | Mặc định | Mô tả |
|---:|---|---|:---:|---|---|---|
| 1 | `id` | INT | Không | **PK** | AUTO | Khóa chính |
| 2 | `username` | VARCHAR(50) | Không | **UK** | — | Tên đăng nhập |
| 3 | `password_hash` | VARCHAR(255) | Không | | — | Mật khẩu băm bcrypt |
| 4 | `full_name` | VARCHAR(100) | Không | | — | Họ tên |
| 5 | `role` | ENUM | Không | | — | `ADMIN`, `WAREHOUSE_MANAGER`, `STORE_MANAGER`, `STORE_STAFF` |
| 6 | `location_id` | INT | Có | **FK** → `locations.id` | NULL | Địa điểm làm việc; `ON DELETE SET NULL` |
| 7 | `is_active` | TINYINT(1) | Không | | 1 | Trạng thái hoạt động |
| 8 | `refresh_token_hash` | VARCHAR(255) | Có | | NULL | Băm refresh token hiện hành |
| 9 | `created_at` | DATETIME | Không | | auto | Thời điểm tạo |
| 10 | `updated_at` | DATETIME | Không | | auto | Thời điểm cập nhật |

#### Bảng `locations` — Kho / Cửa hàng

| STT | Cột | Kiểu | Null | Khóa | Mặc định | Mô tả |
|---:|---|---|:---:|---|---|---|
| 1 | `id` | INT | Không | **PK** | AUTO | Khóa chính |
| 2 | `code` | VARCHAR(20) | Không | **UK** | — | Mã địa điểm |
| 3 | `name` | VARCHAR(150) | Không | | — | Tên địa điểm |
| 4 | `type` | ENUM | Không | | — | `WAREHOUSE`, `STORE` |
| 5 | `address` | VARCHAR(255) | Có | | NULL | Địa chỉ |
| 6 | `phone` | VARCHAR(20) | Có | | NULL | Điện thoại |
| 7 | `is_active` | TINYINT(1) | Không | | 1 | Trạng thái hoạt động |
| 8 | `created_at` | DATETIME | Không | | auto | |
| 9 | `updated_at` | DATETIME | Không | | auto | |

#### Bảng `categories` — Nhóm hàng

| STT | Cột | Kiểu | Null | Khóa | Mô tả |
|---:|---|---|:---:|---|---|
| 1 | `id` | INT | Không | **PK** | Khóa chính |
| 2 | `name` | VARCHAR(100) | Không | **UK** | Tên nhóm hàng |
| 3 | `description` | VARCHAR(255) | Có | | Mô tả |
| 4 | `created_at` | DATETIME | Không | | |
| 5 | `updated_at` | DATETIME | Không | | |

#### Bảng `units` — Đơn vị tính

| STT | Cột | Kiểu | Null | Khóa | Mô tả |
|---:|---|---|:---:|---|---|
| 1 | `id` | INT | Không | **PK** | Khóa chính |
| 2 | `name` | VARCHAR(50) | Không | **UK** | Tên ĐVT |

#### Bảng `products` — Sản phẩm

| STT | Cột | Kiểu | Null | Khóa | Mặc định | Mô tả |
|---:|---|---|:---:|---|---|---|
| 1 | `id` | INT | Không | **PK** | AUTO | Khóa chính |
| 2 | `sku` | VARCHAR(30) | Không | **UK** | — | Mã hàng hoá |
| 3 | `name` | VARCHAR(150) | Không | | — | Tên sản phẩm |
| 4 | `category_id` | INT | Không | **FK** → `categories.id` | — | Nhóm hàng; `ON DELETE RESTRICT` |
| 5 | `base_unit_id` | INT | Không | **FK** → `units.id` | — | Đơn vị cơ bản; `ON DELETE RESTRICT` |
| 6 | `is_active` | TINYINT(1) | Không | | 1 | Đang kinh doanh |
| 7 | `created_at` | DATETIME | Không | | auto | |
| 8 | `updated_at` | DATETIME | Không | | auto | |

#### Bảng `product_units` — Quy đổi và giá theo ĐVT

| STT | Cột | Kiểu | Null | Khóa | Mặc định | Mô tả |
|---:|---|---|:---:|---|---|---|
| 1 | `id` | INT | Không | **PK** | AUTO | Khóa chính |
| 2 | `product_id` | INT | Không | **FK** → `products.id` | — | `ON DELETE CASCADE` |
| 3 | `unit_id` | INT | Không | **FK** → `units.id` | — | `ON DELETE RESTRICT` |
| 4 | `factor` | INT | Không | | — | Số ĐVT cơ bản trong 1 ĐVT này |
| 5 | `price` | DECIMAL(15,2) | Không | | 0 | Giá bán theo ĐVT (VND) |

> **Ràng buộc UNIQUE tổ hợp:** `UNIQUE(product_id, unit_id)`

#### Bảng `inventories` — Số tồn

| STT | Cột | Kiểu | Null | Khóa | Mặc định | Mô tả |
|---:|---|---|:---:|---|---|---|
| 1 | `id` | INT | Không | **PK** | AUTO | |
| 2 | `location_id` | INT | Không | **FK** → `locations.id` | — | `ON DELETE CASCADE` |
| 3 | `product_id` | INT | Không | **FK** → `products.id` | — | `ON DELETE CASCADE` |
| 4 | `quantity` | DECIMAL(15,3) | Không | | 0 | **Số tồn theo ĐVT cơ bản** |
| 5 | `updated_at` | DATETIME | Không | | auto | |

> **Ràng buộc UNIQUE tổ hợp:** `UNIQUE(location_id, product_id)` · **Ràng buộc nghiệp vụ:** `quantity ≥ 0` (kiểm tra ở tầng ứng dụng)

#### Bảng `inventory_transactions` — Lịch sử giao dịch

| STT | Cột | Kiểu | Null | Khóa | Mô tả |
|---:|---|---|:---:|---|---|
| 1 | `id` | INT | Không | **PK** | |
| 2 | `location_id` | INT | Không | **FK** → `locations.id` | `ON DELETE CASCADE` |
| 3 | `product_id` | INT | Không | **FK** → `products.id` | `ON DELETE CASCADE` |
| 4 | `quantity_change` | DECIMAL(15,3) | Không | | **Số thay đổi có dấu** |
| 5 | `type` | ENUM | Không | | `IMPORT`, `DELIVERY_OUT`, `DELIVERY_IN`, `RETURN_OUT`, `RETURN_IN`, `SALE` |
| 6 | `ref_type` | VARCHAR(50) | Có | | `STOCK_IMPORT`, `DELIVERY`, `RETURN`, `SALE` |
| 7 | `ref_id` | INT | Có | | Id chứng từ nguồn |
| 8 | `note` | VARCHAR(255) | Có | | Diễn giải |
| 9 | `created_by` | INT | Có | | Người thực hiện |
| 10 | `created_at` | DATETIME | Không | | Thời điểm phát sinh |

#### Bảng `stock_imports` — Phiếu nhập kho

| STT | Cột | Kiểu | Null | Khóa | Mô tả |
|---:|---|---|:---:|---|---|
| 1 | `id` | INT | Không | **PK** | |
| 2 | `code` | VARCHAR(30) | Không | **UK** | Mã phiếu, vd `PN20251124001` |
| 3 | `location_id` | INT | Không | **FK** → `locations.id` | Kho nhập; `ON DELETE RESTRICT` |
| 4 | `note` | VARCHAR(255) | Có | | Ghi chú |
| 5 | `created_by` | INT | Không | | Người lập |
| 6 | `created_at` | DATETIME | Không | | Thời điểm lập |

#### Bảng `stock_import_items` — Chi tiết phiếu nhập

| STT | Cột | Kiểu | Null | Khóa | Mô tả |
|---:|---|---|:---:|---|---|
| 1 | `id` | INT | Không | **PK** | |
| 2 | `import_id` | INT | Không | **FK** → `stock_imports.id` | `ON DELETE CASCADE` |
| 3 | `product_id` | INT | Không | **FK** → `products.id` | `ON DELETE RESTRICT` |
| 4 | `unit_id` | INT | Không | **FK** → `units.id` | `ON DELETE RESTRICT` |
| 5 | `quantity` | DECIMAL(15,3) | Không | | Số lượng theo ĐVT nhập |
| 6 | `base_quantity` | DECIMAL(15,3) | Không | | Số lượng đã quy đổi |

#### Bảng `requisitions` — Đề nghị cấp hàng

| STT | Cột | Kiểu | Null | Khóa | Mặc định | Mô tả |
|---:|---|---|:---:|---|---|---|
| 1 | `id` | INT | Không | **PK** | AUTO | |
| 2 | `code` | VARCHAR(30) | Không | **UK** | — | Mã phiếu, vd `DN20251124001` |
| 3 | `store_id` | INT | Không | **FK** → `locations.id` | — | Cửa hàng đề nghị; `ON DELETE RESTRICT` |
| 4 | `status` | ENUM | Không | | `PENDING` | `PENDING`, `APPROVED`, `DELIVERY_CREATED`, `REJECTED`, `FULFILLED`, `CANCELLED` |
| 5 | `note` | VARCHAR(255) | Có | | NULL | Ghi chú |
| 6 | `created_by` | INT | Không | | — | Người lập |
| 7 | `approved_by` | INT | Có | | NULL | Người duyệt/từ chối |
| 8 | `approved_at` | DATETIME | Có | | NULL | Thời điểm duyệt |
| 9 | `reject_reason` | VARCHAR(255) | Có | | NULL | Lý do từ chối |
| 10 | `created_at` | DATETIME | Không | | auto | |
| 11 | `updated_at` | DATETIME | Không | | auto | |

#### Bảng `requisition_items` — Chi tiết đề nghị

| STT | Cột | Kiểu | Null | Khóa | Mô tả |
|---:|---|---|:---:|---|---|
| 1 | `id` | INT | Không | **PK** | |
| 2 | `requisition_id` | INT | Không | **FK** → `requisitions.id` | `ON DELETE CASCADE` |
| 3 | `product_id` | INT | Không | **FK** → `products.id` | |
| 4 | `unit_id` | INT | Không | **FK** → `units.id` | |
| 5 | `quantity` | DECIMAL(15,3) | Không | | **Số lượng yêu cầu** |
| 6 | `base_quantity` | DECIMAL(15,3) | Không | | Đã quy đổi |
| 7 | `approved_quantity` | DECIMAL(15,3) | **Có** | | **Số lượng kho duyệt** |
| 8 | `approved_base_quantity` | DECIMAL(15,3) | **Có** | | Đã quy đổi theo số duyệt |

#### Bảng `deliveries` — Phiếu xuất kho

| STT | Cột | Kiểu | Null | Khóa | Mặc định | Mô tả |
|---:|---|---|:---:|---|---|---|
| 1 | `id` | INT | Không | **PK** | AUTO | |
| 2 | `code` | VARCHAR(30) | Không | **UK** | — | Mã phiếu, vd `PX20251124001` |
| 3 | `requisition_id` | INT | Không | **FK** → `requisitions.id` | — | Đề nghị nguồn |
| 4 | `warehouse_id` | INT | Không | **FK** → `locations.id` | — | Kho xuất |
| 5 | `store_id` | INT | Không | **FK** → `locations.id` | — | Cửa hàng nhận |
| 6 | `parent_delivery_id` | INT | Có | **FK** → `deliveries.id` | NULL | Phiếu gốc (xuất bổ sung); `ON DELETE SET NULL` |
| 7 | `status` | ENUM | Không | | `PENDING` | `PENDING`, `APPROVED`, `RECEIVED`, `CANCELLED` |
| 8 | `note` | VARCHAR(255) | Có | | NULL | |
| 9 | `created_by` | INT | Không | | — | Người tạo |
| 10 | `approved_by` | INT | Có | | NULL | Kho duyệt |
| 11 | `approved_at` | DATETIME | Có | | NULL | |
| 12 | `received_by` | INT | Có | | NULL | Cửa hàng xác nhận |
| 13 | `received_at` | DATETIME | Có | | NULL | |
| 14 | `created_at` | DATETIME | Không | | auto | |
| 15 | `updated_at` | DATETIME | Không | | auto | |

#### Bảng `delivery_items` — Chi tiết phiếu xuất

| STT | Cột | Kiểu | Null | Khóa | Mô tả |
|---:|---|---|:---:|---|---|
| 1 | `id` | INT | Không | **PK** | |
| 2 | `delivery_id` | INT | Không | **FK** → `deliveries.id` | `ON DELETE CASCADE` |
| 3 | `product_id` | INT | Không | **FK** → `products.id` | |
| 4 | `unit_id` | INT | Không | **FK** → `units.id` | |
| 5 | `quantity` | DECIMAL(15,3) | Không | | **Số kho xuất** |
| 6 | `base_quantity` | DECIMAL(15,3) | Không | | Đã quy đổi |
| 7 | `received_quantity` | DECIMAL(15,3) | **Có** | | **Số thực nhận** |
| 8 | `received_base_quantity` | DECIMAL(15,3) | **Có** | | Đã quy đổi |
| 9 | `note` | VARCHAR(255) | Có | | Ghi chú thiếu/hỏng |

#### Bảng `returns` — Phiếu trả hàng

| STT | Cột | Kiểu | Null | Khóa | Mặc định | Mô tả |
|---:|---|---|:---:|---|---|---|
| 1 | `id` | INT | Không | **PK** | AUTO | |
| 2 | `code` | VARCHAR(30) | Không | **UK** | — | Mã phiếu, vd `PT20251124001` |
| 3 | `store_id` | INT | Không | **FK** → `locations.id` | — | Cửa hàng trả |
| 4 | `warehouse_id` | INT | Không | **FK** → `locations.id` | — | Kho nhận |
| 5 | `status` | ENUM | Không | | `PENDING` | `PENDING`, `APPROVED`, `RECEIVED`, `REJECTED`, `CANCELLED` |
| 6 | `reason` | ENUM | **Không** | | — | `DAMAGED`, `EXPIRED`, `WRONG_ITEM`, `EXCESS`, `OTHER` |
| 7 | `note` | VARCHAR(255) | Có | | NULL | |
| 8 | `reject_reason` | VARCHAR(255) | Có | | NULL | |
| 9 | `created_by` | INT | Không | | — | |
| 10 | `approved_by` | INT | Có | | NULL | |
| 11 | `approved_at` | DATETIME | Có | | NULL | |
| 12 | `received_by` | INT | Có | | NULL | |
| 13 | `received_at` | DATETIME | Có | | NULL | |
| 14 | `created_at` | DATETIME | Không | | auto | |
| 15 | `updated_at` | DATETIME | Không | | auto | |

#### Bảng `return_items` — Chi tiết phiếu trả

| STT | Cột | Kiểu | Null | Khóa | Mô tả |
|---:|---|---|:---:|---|---|
| 1 | `id` | INT | Không | **PK** | |
| 2 | `return_id` | INT | Không | **FK** → `returns.id` | `ON DELETE CASCADE` |
| 3 | `product_id` | INT | Không | **FK** → `products.id` | |
| 4 | `unit_id` | INT | Không | **FK** → `units.id` | |
| 5 | `quantity` | DECIMAL(15,3) | Không | | Số lượng khai trả |
| 6 | `base_quantity` | DECIMAL(15,3) | Không | | Đã quy đổi |
| 7 | `received_quantity` | DECIMAL(15,3) | **Có** | | Số kho thực nhận |
| 8 | `received_base_quantity` | DECIMAL(15,3) | **Có** | | Đã quy đổi |
| 9 | `note` | VARCHAR(255) | Có | | |

#### Bảng `sales` — Phiếu bán hàng

| STT | Cột | Kiểu | Null | Khóa | Mặc định | Mô tả |
|---:|---|---|:---:|---|---|---|
| 1 | `id` | INT | Không | **PK** | AUTO | |
| 2 | `code` | VARCHAR(30) | Không | **UK** | — | Mã phiếu, vd `BH20251124018` |
| 3 | `store_id` | INT | Không | **FK** → `locations.id` | — | Cửa hàng bán |
| 4 | `sale_date` | **DATE** | Không | | — | Ngày bán |
| 5 | `status` | ENUM | Không | | `RECORDED` | `RECORDED`, `CANCELLED` |
| 6 | `total_revenue` | DECIMAL(15,2) | Không | | 0 | Tổng doanh thu |
| 7 | `note` | VARCHAR(255) | Có | | NULL | |
| 8 | `cancel_reason` | VARCHAR(255) | Có | | NULL | Lý do huỷ |
| 9 | `cancelled_by` | INT | Có | | NULL | Người huỷ |
| 10 | `cancelled_at` | DATETIME | Có | | NULL | Thời điểm huỷ |
| 11 | `created_by` | INT | Không | | — | Người bán |
| 12 | `created_at` | DATETIME | Không | | auto | |
| 13 | `updated_at` | DATETIME | Không | | auto | |

#### Bảng `sale_items` — Chi tiết phiếu bán

| STT | Cột | Kiểu | Null | Khóa | Mô tả |
|---:|---|---|:---:|---|---|
| 1 | `id` | INT | Không | **PK** | |
| 2 | `sale_id` | INT | Không | **FK** → `sales.id` | `ON DELETE CASCADE` |
| 3 | `product_id` | INT | Không | **FK** → `products.id` | |
| 4 | `unit_id` | INT | Không | **FK** → `units.id` | ĐVT lúc bán |
| 5 | `quantity` | DECIMAL(15,3) | Không | | Số lượng bán |
| 6 | `base_quantity` | DECIMAL(15,3) | Không | | Đã quy đổi |
| 7 | `unit_price` | DECIMAL(15,2) | Không | | **Giá snapshot** |
| 8 | `revenue` | DECIMAL(15,2) | Không | | `quantity × unit_price` |

### 2.5.4. Tổng hợp khóa ngoại và hành vi xoá

| Bảng con | Cột FK | Bảng cha | Hành vi `ON DELETE` | Lý do lựa chọn |
|---|---|---|---|---|
| `users` | `location_id` | `locations` | **SET NULL** | Xoá cửa hàng không được xoá người dùng, chỉ bỏ gán |
| `products` | `category_id` | `categories` | **RESTRICT** | Không cho xoá nhóm còn sản phẩm |
| `products` | `base_unit_id` | `units` | **RESTRICT** | Không cho xoá ĐVT đang được dùng |
| `product_units` | `product_id` | `products` | **CASCADE** | Cấu hình ĐVT không tồn tại độc lập |
| `product_units` | `unit_id` | `units` | **RESTRICT** | |
| `inventories` | `location_id` / `product_id` | `locations` / `products` | **CASCADE** | Bản ghi tồn không có ý nghĩa khi mất chủ thể |
| `inventory_transactions` | `location_id` / `product_id` | `locations` / `products` | **CASCADE** | |
| `stock_import_items` | `import_id` | `stock_imports` | **CASCADE** | Chi tiết phụ thuộc cha |
| `stock_import_items` | `product_id` / `unit_id` | `products` / `units` | **RESTRICT** | Bảo vệ lịch sử chứng từ |
| `stock_imports` | `location_id` | `locations` | **RESTRICT** | |
| `requisition_items` | `requisition_id` | `requisitions` | **CASCADE** | |
| `requisitions` | `store_id` | `locations` | **RESTRICT** | |
| `deliveries` | `requisition_id` | `requisitions` | **RESTRICT** | Không xoá đề nghị đã sinh phiếu |
| `deliveries` | `warehouse_id` / `store_id` | `locations` | **RESTRICT** | |
| `deliveries` | `parent_delivery_id` | `deliveries` | **SET NULL** | Xoá phiếu gốc vẫn giữ phiếu bổ sung |
| `delivery_items` | `delivery_id` | `deliveries` | **CASCADE** | |
| `returns` | `store_id` / `warehouse_id` | `locations` | **RESTRICT** | |
| `return_items` | `return_id` | `returns` | **CASCADE** | |
| `sales` | `store_id` | `locations` | **RESTRICT** | |
| `sale_items` | `sale_id` | `sales` | **CASCADE** | |
| `sales` | `created_by` → `User` | `users` | **Không tạo FK** (`createForeignKeyConstraints: false`) | Chỉ để đọc tên người bán; cho phép xoá tài khoản |
| `inventory_transactions` | `created_by` | — | **Không FK** | Lưu id thô để giữ lịch sử kiểm toán |
| các bảng chứng từ | `created_by`, `approved_by`, `received_by`, `cancelled_by` | — | **Không FK** | Giữ vết kiểm toán vĩnh viễn |

**Nguyên tắc nhất quán:** *chứng từ đã phát sinh là bất biến.* `RESTRICT` được dùng ở mọi nơi mà việc xoá bảng cha sẽ làm mất dấu vết nghiệp vụ; `CASCADE` chỉ dùng cho quan hệ **cha – chi tiết** thuần tuý.

### 2.5.5. Enum nghiệp vụ

| Enum | Giá trị | Ý nghĩa |
|---|---|---|
| `Role` | `ADMIN`, `WAREHOUSE_MANAGER`, `STORE_MANAGER`, `STORE_STAFF` | Vai trò người dùng |
| `LocationType` | `WAREHOUSE`, `STORE` | Loại địa điểm |
| `RequisitionStatus` | `PENDING`, `APPROVED`, `DELIVERY_CREATED`, `REJECTED`, `FULFILLED`, `CANCELLED` | Trạng thái đề nghị |
| `DeliveryStatus` | `PENDING`, `APPROVED`, `RECEIVED`, `CANCELLED` | Trạng thái phiếu xuất |
| `ReturnStatus` | `PENDING`, `APPROVED`, `RECEIVED`, `REJECTED`, `CANCELLED` | Trạng thái phiếu trả |
| `SaleStatus` | `RECORDED`, `CANCELLED` | Trạng thái phiếu bán |
| `InventoryTransactionType` | `IMPORT`, `DELIVERY_OUT`, `DELIVERY_IN`, `RETURN_OUT`, `RETURN_IN`, `SALE` | Loại giao dịch kho |
| `ReturnReason` | `DAMAGED`, `EXPIRED`, `WRONG_ITEM`, `EXCESS`, `OTHER` | Lý do trả hàng |

### 2.5.6. Chuẩn hoá dữ liệu

| Dạng chuẩn | Đáp ứng | Minh chứng |
|---|---|---|
| **1NF** — Thuộc tính nguyên tử | ✅ | Không có cột chứa danh sách (vd: không có cột `danh_sach_san_pham`); mỗi dòng chi tiết là một mặt hàng riêng |
| **2NF** — Không phụ thuộc bộ phận | ✅ | Khóa chính đơn (`id`) ở mọi bảng; thông tin sản phẩm không lặp lại trong bảng chứng từ (chỉ lưu `product_id`) |
| **3NF** — Không phụ thuộc bắc cầu | ⚠️ Có ngoại lệ **có chủ đích** | `delivery_items.base_quantity` phụ thuộc `product_units.factor`, `sale_items.unit_price` phụ thuộc `product_units.price`, `sales.total_revenue` phụ thuộc tổng các dòng |

**Biện luận cho các ngoại lệ 3NF (phi chuẩn hoá có kiểm soát):**

| Trường hợp | Vì sao chấp nhận phi chuẩn hoá |
|---|---|
| `base_quantity` (lưu song song `quantity`) | Nếu chỉ lưu `quantity` + `unit_id`, khi giá/hệ số quy đổi trong `product_units` bị sửa thì **số tồn lịch sử sẽ bị tính lại** và sai. Lưu `base_quantity` cố định thời điểm lập phiếu đảm bảo tính bất biến của chứng từ |
| `unit_price` (snapshot) | Như trên — bảo toàn doanh thu lịch sử khi bảng giá thay đổi |
| `total_revenue` | Tính lại `SUM(sale_items.revenue)` cho mỗi báo cáo là đắt; lưu sẵn giúp dashboard nhanh, và giá trị này cũng là "số đã chốt" về mặt kế toán |
| `inventories.quantity` | Dữ liệu dẫn xuất từ `inventory_transactions`, nhưng lưu sẵn để đọc nhanh và đặt ràng buộc không âm |

Nguyên tắc: **phi chuẩn hoá ở các trường "ảnh chụp lịch sử" (snapshot), chuẩn hoá ở các trường "trạng thái hiện tại"**.

### 2.5.7. Chỉ mục (Index) và ràng buộc

| Bảng | Khóa chính | Unique | Index ngầm (FK) |
|---|---|---|---|
| `users` | `id` | `username` | `location_id` |
| `locations` | `id` | `code` | — |
| `categories` | `id` | `name` | — |
| `units` | `id` | `name` | — |
| `products` | `id` | `sku` | `category_id`, `base_unit_id` |
| `product_units` | `id` | `(product_id, unit_id)` | `product_id`, `unit_id` |
| `inventories` | `id` | `(location_id, product_id)` | `location_id`, `product_id` |
| `inventory_transactions` | `id` | — | `location_id`, `product_id` |
| `stock_imports` / `requisitions` / `deliveries` / `returns` / `sales` | `id` | `code` | các FK tương ứng |

> Các truy vấn thường dùng (`ORDER BY id DESC`, lọc theo `status`, `store_id`, `sale_date`, `created_at`) đều đi qua khóa chính hoặc cột có index ngầm từ khóa ngoại, phù hợp với quy mô dữ liệu của một chuỗi tạp hoá.

### 2.5.8. Dữ liệu khởi tạo (Seed)

Dự án có bộ seed tại `src/database/seeds/` để tạo môi trường demo đầy đủ.

**Địa điểm (4):**

| Mã | Tên | Loại |
|---|---|---|
| `KHO_TT` | Kho trung tâm | `WAREHOUSE` |
| `CH01` | Cửa hàng Tạp hoá 1 | `STORE` |
| `CH02` | Cửa hàng Tạp hoá 2 | `STORE` |
| `CH03` | Cửa hàng Tạp hoá 3 | `STORE` |

**Tài khoản (8) — phủ đủ 4 vai trò:**

| Username | Vai trò | Gán địa điểm |
|---|---|---|
| `admin` | ADMIN | — |
| `khohang` | WAREHOUSE_MANAGER | `KHO_TT` |
| `ch01`, `ch02`, `ch03` | STORE_MANAGER | `CH01`, `CH02`, `CH03` |
| `nv01`, `nv02` | STORE_STAFF | `CH01` |
| `nv03` | STORE_STAFF | `CH02` |

**Nhóm hàng (5):** Đồ uống · Bánh kẹo · Nhu yếu phẩm · Văn phòng phẩm · Đồ ăn nhanh

**Đơn vị tính (13):** Lon, Lốc, Thùng, Chai, Gói, Kg, Hộp, Cái, Quyển, Bịch, Bao, Cuộn, Cây

Ngoài ra còn seed sản phẩm (kèm cấu hình ĐVT và giá), phiếu nhập, đề nghị cấp hàng, phiếu xuất, phiếu trả và phiếu bán để dashboard có số liệu ngay sau khi cài đặt.

Cách chạy seed:

```powershell
npm run db:create   # tạo database erp_taphoa nếu chưa có
npm run seed        # nạp toàn bộ dữ liệu mẫu
```

Script `seed.ts` làm mới dữ liệu bằng cách tạm tắt kiểm tra khóa ngoại (`SET FOREIGN_KEY_CHECKS = 0`), `TRUNCATE` toàn bộ 18 bảng, bật lại kiểm tra rồi nạp dữ liệu mẫu. Nhờ vậy chạy lại seed nhiều lần không bị vướng ràng buộc `RESTRICT`.

---

## 2.6. Thiết kế chương trình

### 2.6.1. Kiến trúc tổng thể

Hệ thống theo mô hình **3 lớp (3-tier)** trên nền **MVC** của NestJS, tách biệt hoàn toàn giao diện – nghiệp vụ – dữ liệu.

```mermaid
flowchart TB
    subgraph FE["TẦNG GIAO DIỆN (Presentation)"]
        HTML["11 trang HTML tĩnh<br/>public/*.html"]
        JS["Module JS theo trang<br/>public/assets/js/pages/*.js"]
        LIB["Thư viện dùng chung<br/>api.js · auth.js · ui.js · layout.js"]
    end

    subgraph BE["TẦNG NGHIỆP VỤ (Business Logic) — NestJS"]
        direction TB
        PIPE["ValidationPipe<br/>whitelist · transform"]
        G1["JwtAuthGuard<br/>xác thực"]
        G2["RolesGuard<br/>phân quyền"]
        CTRL["Controllers<br/>13 module · 65 endpoint"]
        SVC["Services<br/>quy tắc nghiệp vụ"]
        SHARED["Dùng chung<br/>adjustStock · toBaseQuantity<br/>calculateRevenue · generateCode"]
    end

    subgraph DA["TẦNG DỮ LIỆU (Data Access)"]
        REPO["TypeORM Repositories"]
        ENT["18 Entities"]
        MYSQL[("MySQL<br/>erp_taphoa")]
    end

    HTML --> JS
    JS --> LIB
    LIB -->|"HTTP /api (JSON + httpOnly cookie)"| PIPE
    PIPE --> G1
    G1 --> G2
    G2 --> CTRL
    CTRL --> SVC
    SVC --> SHARED
    SVC --> REPO
    REPO --> ENT
    ENT --> MYSQL

    SHARED -.->|"transaction"| MYSQL
```

**Bảng công nghệ sử dụng:**

| Lớp | Công nghệ | Phiên bản | Vai trò |
|---|---|---|---|
| Backend framework | NestJS | 11 | Kiến trúc module, DI, guard, pipe, interceptor |
| ORM | TypeORM | 0.3 | Ánh xạ entity, query builder, transaction |
| CSDL | MySQL | 8 | Lưu trữ |
| Xác thực | Passport + JWT | 11 / 0.7 | Local strategy, JWT strategy |
| Băm mật khẩu | bcryptjs | 3 | Hash mật khẩu & refresh token |
| Validation | class-validator, class-transformer | 0.14 / 0.5 | Ràng buộc DTO |
| Logging | Winston + nest-winston | 3.17 / 1.10 | Ghi log file |
| Frontend | HTML5 + ES Module thuần + Bootstrap | 5.3 (local) | Multi-page app, không cần build step |
| Kiểm thử | Jest + ts-jest | 29 | Unit test |

### 2.6.2. Cấu trúc thư mục dự án

```text
NestJs Project/
├── src/                              # Mã nguồn backend
│   ├── main.ts                       # Bootstrap: prefix /api, pipe, filter, interceptor, static
│   ├── app.module.ts                 # Ghép module, đăng ký guard toàn cục, middleware
│   │
│   ├── config/
│   │   ├── configuration.ts          # Đọc biến môi trường (DB, JWT, PORT)
│   │   └── env.validation.ts         # Kiểm tra biến môi trường bắt buộc
│   │
│   ├── entities/                     # 18 entity + index.ts gom danh sách
│   │   ├── user.entity.ts
│   │   ├── location.entity.ts
│   │   ├── category.entity.ts
│   │   ├── unit.entity.ts
│   │   ├── product.entity.ts
│   │   ├── product-unit.entity.ts
│   │   ├── inventory.entity.ts
│   │   ├── inventory-transaction.entity.ts
│   │   ├── stock-import.entity.ts / stock-import-item.entity.ts
│   │   ├── requisition.entity.ts / requisition-item.entity.ts
│   │   ├── delivery.entity.ts / delivery-item.entity.ts
│   │   ├── stock-return.entity.ts / stock-return-item.entity.ts
│   │   ├── sale.entity.ts / sale-item.entity.ts
│   │   └── index.ts
│   │
│   ├── modules/                      # 13 module nghiệp vụ
│   │   ├── auth/                     #   controller · service · dto · interfaces
│   │   ├── users/
│   │   ├── locations/
│   │   ├── categories/
│   │   ├── units/
│   │   ├── products/
│   │   ├── inventories/
│   │   ├── stock-imports/
│   │   ├── requisitions/
│   │   ├── deliveries/
│   │   ├── returns/
│   │   ├── sales/
│   │   └── dashboard/
│   │
│   ├── common/                       # Thành phần dùng chung
│   │   ├── constants/role-groups.ts  # ALL_STAFF, BACK_OFFICE, WAREHOUSE_SIDE, STORE_SIDE
│   │   ├── enums/                    # 8 enum nghiệp vụ
│   │   ├── utils/
│   │   │   ├── unit-conversion.ts    # toBaseQuantity
│   │   │   ├── unit-conversion.spec.ts
│   │   │   ├── revenue.ts            # calculateRevenue, roundMoney
│   │   │   └── revenue.spec.ts
│   │   └── transformers/decimal.transformer.ts
│   │
│   ├── guards/
│   │   ├── jwt-auth.guard.ts         # Chặn request chưa đăng nhập
│   │   ├── local-auth.guard.ts       # Dùng cho POST /auth/login
│   │   └── roles.guard.ts            # Deny-by-default
│   │
│   ├── decorators/
│   │   ├── public.decorator.ts       # @Public() — bỏ qua xác thực
│   │   ├── roles.decorator.ts        # @Roles(...)
│   │   └── current-user.decorator.ts # @CurrentUser()
│   │
│   ├── passport/
│   │   ├── local.strategy.ts         # Xác thực username/password
│   │   └── jwt.strategy.ts           # Xác thực JWT từ header/cookie
│   │
│   ├── interceptors/transform.interceptor.ts   # Bọc { success, data }
│   ├── exceptions/http-exception.filter.ts     # Chuẩn hoá lỗi
│   ├── middleware/logger.middleware.ts         # Log request
│   ├── logger/winston.logger.ts                # Cấu hình Winston
│   │
│   └── database/
│       ├── data-source.ts            # DataSource cho TypeORM CLI
│       ├── create-database.ts        # Script tạo DB
│       └── seeds/
│           ├── seed.ts               # Script chạy toàn bộ seed
│           └── data/                 # users, locations, categories, units,
│                                     # products, stock-imports, phase2, sales
│
├── public/                           # Mã nguồn frontend
│   ├── login.html                    # Đăng nhập (trang mặc định)
│   ├── dashboard.html                # Tổng quan
│   ├── catalogs.html                 # Nhóm hàng & ĐVT & địa điểm
│   ├── products.html
│   ├── users.html
│   ├── inventories.html
│   ├── stock-imports.html
│   ├── requisitions.html
│   ├── deliveries.html
│   ├── returns.html
│   ├── sales.html
│   └── assets/
│       ├── css/main.css
│       ├── js/api.js                 # Gọi API, xử lý 401 → refresh → retry
│       ├── js/auth.js                # Phiên đăng nhập, phân quyền phía client
│       ├── js/ui.js                  # Định dạng tiền/ngày, modal, toast, bảng
│       ├── js/layout.js              # Sidebar, topbar, menu theo vai trò
│       ├── js/pages/*.js             # 10 file điều khiển theo trang
│       └── vendor/bootstrap/         # Bootstrap 5 (local, không dùng CDN)
│
├── docs/                             # Tài liệu dự án
│   ├── chuong-2-phan-tich-thiet-ke.md   ← TÀI LIỆU NÀY
│   ├── architecture.md
│   ├── erd.md
│   ├── use-case.md
│   └── demo.md
│
├── logs/                             # Winston ghi combined.log, error.log
├── package.json
├── tsconfig.json
├── nest-cli.json
└── .env                              # Biến môi trường (không commit)
```

### 2.6.3. Thiết kế tầng xử lý request

Mọi request đi qua một chuỗi xử lý thống nhất:

```mermaid
flowchart LR
    A["Request<br/>HTTP"] --> B["LoggerMiddleware<br/>ghi log"]
    B --> C["ValidationPipe<br/>whitelist · transform<br/>forbidNonWhitelisted"]
    C -->|"dữ liệu sai → 400"| E["AllExceptionsFilter"]
    C --> D["JwtAuthGuard<br/>@Public? bỏ qua"]
    D -->|"401"| E
    D --> F["RolesGuard<br/>deny-by-default"]
    F -->|"403"| E
    F --> G["Controller"]
    G --> H["Service"]
    H -->|"transaction"| I[("Repository / MySQL")]
    I --> H
    H --> G
    G --> J["TransformInterceptor<br/>{ success, data }"]
    J --> K["Response 200"]
    E --> L["Response lỗi<br/>{ success:false, statusCode, message }"]
```

**Chi tiết từng thành phần:**

| Thành phần | File | Nhiệm vụ |
|---|---|---|
| `LoggerMiddleware` | `middleware/logger.middleware.ts` | Log method, URL, thời gian xử lý cho mọi request |
| `ValidationPipe` | `main.ts` | `whitelist: true` loại bỏ field lạ; `forbidNonWhitelisted: true` báo lỗi nếu client gửi field không khai báo; `transform: true` + `enableImplicitConversion` chuyển kiểu tự động |
| `JwtAuthGuard` | `guards/jwt-auth.guard.ts` | Kiểm tra `@Public()`; nếu không, xác thực JWT từ `Authorization: Bearer` **hoặc** cookie `access_token` |
| `RolesGuard` | `guards/roles.guard.ts` | **Deny-by-default** — endpoint không khai báo `@Roles()` → 403 |
| `AllExceptionsFilter` | `exceptions/http-exception.filter.ts` | Bắt mọi exception, trả về cấu trúc JSON thống nhất |
| `TransformInterceptor` | `interceptors/transform.interceptor.ts` | Bọc mọi response thành `{ success: true, data: ... }` |

**Cấu trúc phản hồi thống nhất:**

```json
// Thành công
{ "success": true, "data": { "items": [ ... ], "meta": { "total": 42, "page": 1, "limit": 20, "totalPages": 3 } } }

// Lỗi
{ "success": false, "statusCode": 400, "message": "Số lượng duyệt của sản phẩm #5 phải từ 0 đến 10", "timestamp": "2025-11-24T15:30:00.000Z", "path": "/api/requisitions/1/approve" }
```

### 2.6.4. Thiết kế các module backend

Mỗi module tuân theo cấu trúc chuẩn của NestJS:

```text
modules/<tên-module>/
├── <tên>.module.ts        # Khai báo controller, service, entity cần dùng
├── <tên>.controller.ts    # Định nghĩa route + @Roles (phân quyền)
├── <tên>.service.ts       # Toàn bộ quy tắc nghiệp vụ
└── dto/                   # DTO cho body + query (kèm validation)
```

| Module | Trách nhiệm | Phương thức chính | Entity |
|---|---|---|---|
| `auth` | Đăng nhập, refresh, logout, profile | `validateUser`, `login`, `refresh`, `logout` | `User` |
| `users` | Quản lý tài khoản, gán địa điểm theo vai trò | `findAll`, `create`, `update`, `remove`, `toPublicUser` | `User`, `Location` |
| `locations` | Kho trung tâm & cửa hàng | `findAll`, `findOne`, `create`, `update`, `remove` | `Location` |
| `categories` | Nhóm hàng | `findAll`, `findOne`, `create`, `update`, `remove` | `Category`, `Product` |
| `units` | Đơn vị tính | `findAll`, `findOne`, `create`, `update`, `remove` | `Unit` |
| `products` | Sản phẩm + quy đổi ĐVT + giá | `findAll`, `findOne`, `create`, `update`, `remove`, `validateUnits` | `Product`, `ProductUnit` |
| `inventories` | Tồn kho, thẻ kho, **ghi sổ tồn kho** | `findAll`, `findHistory`, **`adjustStock`** | `Inventory`, `InventoryTransaction` |
| `stock-imports` | Phiếu nhập kho | `findAll`, `findOne`, `create` | `StockImport` + items |
| `requisitions` | Đề nghị cấp hàng | `findAll`, `findOne`, `create`, `approve`, `reject`, `cancel` | `Requisition` + items |
| `deliveries` | Phiếu xuất kho, bổ sung, nhận hàng | `findAll`, `findOne`, `create`, `approve`, `confirm`, `supplement`, `cancel` | `Delivery` + items |
| `returns` | Phiếu trả hàng | `findAll`, `findOne`, `create`, `approve`, `reject`, `confirm`, `cancel` | `StockReturn` + items |
| `sales` | Bán hàng tại quầy, doanh thu | `findAll`, `findOne`, `findSellableProducts`, `findSellers`, `create`, `cancel` | `Sale` + items |
| `dashboard` | Báo cáo, thống kê | `summary`, `revenueByStore`, `revenueTrend`, `categoryStructure`, `topProducts` | Nhiều entity (read-only) |

### 2.6.5. Thiết kế điểm ghi sổ tồn kho tập trung — `adjustStock`

Đây là **thành phần quan trọng nhất của tầng nghiệp vụ**. Thay vì mỗi module tự cộng/trừ tồn kho (dễ dẫn đến sai sót và thiếu ghi log), **mọi thay đổi tồn kho đều bắt buộc đi qua một hàm duy nhất**.

```typescript
// src/modules/inventories/inventories.service.ts
async adjustStock(manager: EntityManager, params: AdjustStockParams) {
  // 1. Đọc số tồn hiện tại (hoặc coi là 0 nếu chưa có dòng)
  let inventory = await manager.findOne(Inventory, {
    where: { locationId: params.locationId, productId: params.productId },
  });
  const currentQuantity = inventory ? Number(inventory.quantity) : 0;
  const nextQuantity = currentQuantity + params.quantityChange;

  // 2. RÀNG BUỘC: không cho phép tồn âm
  if (nextQuantity < 0) {
    throw new BadRequestException(
      `Tồn kho không đủ cho sản phẩm #${params.productId} tại địa điểm #${params.locationId}`,
    );
  }

  // 3. Ghi số tồn mới
  if (!inventory) {
    inventory = manager.create(Inventory, { locationId, productId, quantity: nextQuantity });
  } else {
    inventory.quantity = nextQuantity;
  }
  await manager.save(inventory);

  // 4. Ghi lịch sử giao dịch (append-only)
  await manager.save(manager.create(InventoryTransaction, {
    locationId: params.locationId,
    productId: params.productId,
    quantityChange: params.quantityChange,
    type: params.type,
    refType: params.refType, refId: params.refId,
    note: params.note, createdBy: params.createdBy,
  }));

  return inventory;
}
```

**Đặc điểm thiết kế:**

| Đặc điểm | Lợi ích |
|---|---|
| Nhận `manager: EntityManager` thay vì tự mở transaction | Hàm **tham gia** transaction của nghiệp vụ gọi nó → tính nguyên tử trọn vẹn |
| Kiểm tra `nextQuantity < 0` trước khi ghi | Tồn kho không bao giờ âm, kể cả khi thiếu kiểm tra ở tầng trên |
| Tự tạo dòng `Inventory` nếu chưa có | Nghiệp vụ không phải khởi tạo tay |
| Luôn ghi `InventoryTransaction` | Mọi biến động đều có vết, phục vụ thẻ kho và kiểm toán |

**Các nơi gọi `adjustStock`:**

| Nghiệp vụ | Địa điểm | `quantityChange` | `type` |
|---|---|---|---|
| Nhập kho | `stock_imports.locationId` (kho) | `+baseQuantity` | `IMPORT` |
| Duyệt phiếu xuất | `deliveries.warehouseId` (kho) | `−item.baseQuantity` | `DELIVERY_OUT` |
| Xác nhận nhận hàng | `deliveries.storeId` (cửa hàng) | `+receivedBaseQuantity` | `DELIVERY_IN` |
| Duyệt phiếu trả | `returns.storeId` (cửa hàng) | `−item.baseQuantity` | `RETURN_OUT` |
| Kho nhận hàng trả | `returns.warehouseId` (kho) | `+receivedBaseQuantity` | `RETURN_IN` |
| Lập phiếu bán | `sales.storeId` (cửa hàng) | `−item.baseQuantity` | `SALE` |
| Huỷ phiếu bán | `sales.storeId` (cửa hàng) | `+item.baseQuantity` | `SALE` |

### 2.6.6. Thiết kế quy đổi đơn vị tính — `toBaseQuantity`

```typescript
// src/common/utils/unit-conversion.ts
export function toBaseQuantity(quantity: number, factor: number): number {
  if (!Number.isFinite(quantity) || quantity < 0) throw new Error('Số lượng không hợp lệ');
  if (!Number.isFinite(factor) || factor <= 0)   throw new Error('Hệ số quy đổi không hợp lệ');

  return Math.round(quantity * factor * 1000) / 1000;  // làm tròn 3 chữ số thập phân
}
```

**Ví dụ:** nhập *2 thùng* nước ngọt (`factor = 24`) → `toBaseQuantity(2, 24) = 48` lon được cộng vào tồn kho.

**Vì sao làm tròn 3 chữ số?** Cột `quantity` là `DECIMAL(15,3)`. Làm tròn ở đây đảm bảo số tính toán trong JS khớp chính xác với số lưu trong MySQL, tránh lỗi dấu phẩy động (`0.1 + 0.2 = 0.30000000000000004`).

### 2.6.7. Thiết kế tính doanh thu và snapshot giá

```typescript
// src/common/utils/revenue.ts
export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) throw new Error('Giá trị tiền không hợp lệ');
  return Math.round(value * 100) / 100;      // 2 chữ số thập phân
}

export function calculateRevenue(quantity: number, unitPrice: number): number {
  if (!Number.isFinite(quantity) || quantity < 0) throw new Error('Số lượng không hợp lệ');
  if (!Number.isFinite(unitPrice) || unitPrice < 0) throw new Error('Đơn giá không hợp lệ');
  return roundMoney(quantity * unitPrice);
}
```

**Luồng snapshot giá trong `SalesService.prepareItems`:**

```text
1. Lấy productUnit theo (productId, unitId)  →  { factor, price }
2. unitPrice = productUnit.price              ←  SNAPSHOT tại thời điểm này
3. revenue   = calculateRevenue(quantity, unitPrice)
4. baseQuantity = toBaseQuantity(quantity, productUnit.factor)
5. Lưu unitPrice + revenue vào sale_items
6. totalRevenue = roundMoney(Σ revenue)
```

Sau bước 5, kể cả admin có sửa `product_units.price`, các phiếu bán cũ **vẫn giữ nguyên** đơn giá và doanh thu.

### 2.6.8. Thiết kế sinh mã chứng từ tự động

Mọi chứng từ dùng chung một quy tắc:

```text
<TIỀN TỐ GỒM 2 KÝ TỰ><YYYYMMDD><SỐ THỨ TỰ 3 CHỮ SỐ>
```

```typescript
private async generateCode(manager: EntityManager) {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const prefix = `BX${datePart}`;               // PX / DN / PN / PT / BH
  const count = await manager.count(Delivery, { where: { code: Like(`${prefix}%`) } });
  return `${prefix}${String(count + 1).padStart(3, '0')}`;
}
```

| Ưu điểm | Lưu ý |
|---|---|
| Mã đọc được bằng mắt, biết ngay ngày lập và thứ tự trong ngày | Đếm số phiếu trong ngày nên **có thể đụng độ** khi hai quầy lưu đồng thời. Ràng buộc `UNIQUE(code)` chặn dữ liệu trùng; `SalesService` ghi chú rõ trường hợp này và yêu cầu thử lại |
| Sinh bên trong transaction nên không lộ số | Với quy mô chuỗi tạp hoá (vài chục phiếu/ngày) xung đột là rất hiếm |

### 2.6.9. Thiết kế transaction — đảm bảo toàn vẹn

**Nguyên tắc:** *mọi nghiệp vụ làm thay đổi nhiều bảng phải chạy trong một transaction duy nhất.*

**Ví dụ điển hình — `DeliveriesService.approve`:**

```typescript
await this.dataSource.transaction(async (manager) => {
  // Bước 1: trừ tồn kho + ghi lịch sử cho từng dòng hàng
  for (const item of delivery.items) {
    await this.inventoriesService.adjustStock(manager, { ... type: DELIVERY_OUT });
  }
  // Bước 2: cập nhật trạng thái phiếu xuất
  await manager.update(Delivery, delivery.id, { status: APPROVED, ... });
  // Bước 3: cập nhật trạng thái đề nghị nguồn
  await manager.update(Requisition, delivery.requisitionId, { status: FULFILLED });
});
```

**Kịch bản lỗi được xử lý:** nếu dòng hàng thứ 3 không đủ tồn, `adjustStock` ném `BadRequestException`. Toàn bộ transaction **rollback**: 2 dòng đã trừ được hoàn lại, phiếu xuất vẫn `PENDING`, đề nghị vẫn `APPROVED`. Người dùng nhận thông báo lỗi và có thể nhập lại.

**Danh sách nghiệp vụ có transaction:**

| Nghiệp vụ | Các bảng ghi trong transaction |
|---|---|
| Tạo phiếu nhập | `stock_imports`, `stock_import_items`, `inventories`, `inventory_transactions` |
| Tạo đề nghị | `requisitions`, `requisition_items` |
| Duyệt phiếu xuất | `inventories`, `inventory_transactions`, `deliveries`, `requisitions` |
| Xác nhận nhận hàng | `inventories`, `inventory_transactions`, `delivery_items`, `deliveries` |
| Duyệt phiếu trả | `inventories`, `inventory_transactions`, `returns` |
| Kho nhận hàng trả | `inventories`, `inventory_transactions`, `return_items`, `returns` |
| Lập phiếu bán | `sales`, `sale_items`, `inventories`, `inventory_transactions` |
| Huỷ phiếu bán | `inventories`, `inventory_transactions`, `sales` |
| Cập nhật sản phẩm | `products`, `product_units` |

### 2.6.10. Thiết kế xác thực bằng JWT + httpOnly cookie

```mermaid
sequenceDiagram
    autonumber
    participant B as Trình duyệt
    participant API as NestJS
    participant DB as MySQL

    B->>API: POST /api/auth/login { username, password }
    API->>DB: Tìm user theo username
    API->>API: bcrypt.compare(password, password_hash)
    API->>API: Ký access token (15m) + refresh token (7d)
    API->>DB: Lưu bcrypt(refresh token) vào users.refresh_token_hash
    API-->>B: Set-Cookie: access_token; refresh_token<br/>(httpOnly, sameSite=lax)

    Note over B,API: Các request sau gửi cookie tự động

    B->>API: GET /api/sales (Cookie: access_token)
    API->>API: jwt.strategy xác thực chữ ký + hạn
    API-->>B: 200 (nếu hợp lệ) / 401 (nếu hết hạn)

    B->>API: POST /api/auth/refresh
    API->>DB: So khớp bcrypt(refresh token) với hash đã lưu
    API-->>B: Set-Cookie cặp token MỚI (xoay vòng)

    B->>API: POST /api/auth/logout
    API->>DB: refresh_token_hash = NULL
    API-->>B: Xoá cookie
```

**Các quyết định bảo mật:**

| Quyết định | Lý do |
|---|---|
| Mật khẩu băm **bcrypt** (cost 10) | Băm chậm có chủ đích, chống tấn công từ điển |
| Token lưu trong **httpOnly cookie** | JavaScript trên trang **không đọc được** token → giảm thiểu rủi ro XSS đánh cắp token |
| `secure: true` khi `NODE_ENV=production` | Chỉ gửi cookie qua HTTPS |
| `sameSite: 'lax'` | Chống CSRF cơ bản, vẫn cho phép điều hướng bình thường |
| Refresh token **băm** khi lưu DB | Nếu rò rỉ DB, kẻ tấn công không dùng được refresh token thô |
| Đổi mật khẩu → xoá `refreshTokenHash` | Buộc đăng nhập lại toàn bộ thiết bị |
| `jwt.strategy` đọc cả header **và** cookie | Hỗ trợ cả client SPA (Bearer) và ứng dụng multi-page (cookie) |
| Trả `toPublicUser` (loại bỏ `passwordHash`, `refreshTokenHash`) | Không bao giờ lộ thông tin nhạy cảm ra API |

### 2.6.11. Thiết kế giao diện phía client

Frontend là **Multi-Page Application thuần** (không React/Vue, không cần bước build), dùng **ES Module** gốc của trình duyệt với 4 thư viện dùng chung:

| File | Chức năng |
|---|---|
| `api.js` | Bọc `fetch`; tự động xử lý: gắn header, gặp `401` → gọi `/auth/refresh` → thử lại request, `403` → báo lỗi quyền, mạng lỗi → thông báo |
| `auth.js` | `requireAuth(roles)` kiểm tra phiên và vai trò trước khi render trang; `HOME_BY_ROLE` điều hướng về trang mặc định theo vai trò; các hàm `isAdmin`, `isStore`, `isStoreStaff`, `isStoreSide`, `canCreateSale`, `canCancelSale` |
| `ui.js` | `formatCurrency` (VND), `formatNumber`, `formatDate`, `formatDateTime`, `statusBadge`, `renderPagination`, `openModal`/`closeModal`, `confirmDialog`, `toast`, `emptyRow`, `escapeHtml` |
| `layout.js` | Dựng sidebar + topbar từ `NAV_SECTIONS`; **lọc menu theo vai trò**; ghi nhớ trạng thái thu gọn sidebar |

**Điều hướng theo vai trò sau khi đăng nhập:**

| Vai trò | Trang mặc định |
|---|---|
| ADMIN | `/dashboard` |
| WAREHOUSE_MANAGER | `/dashboard` |
| STORE_MANAGER | `/dashboard` |
| STORE_STAFF | `/sales` (vào thẳng quầy bán) |

**Nguyên tắc bảo mật phía client:** kiểm tra quyền trên frontend **chỉ để cải thiện trải nghiệm** (ẩn menu, chặn mở trang sai quyền). **Backend luôn là lớp chặn quyết định** — mọi API đều kiểm tra lại vai trò và phạm vi dữ liệu, nên người dùng sửa JS hoặc gọi thẳng API vẫn bị chặn.

### 2.6.12. Quy ước lập trình

| Quy ước | Nội dung |
|---|---|
| **Comment** | Mô tả *nghiệp vụ và lý do phòng lỗi*, không mô tả lại câu code |
| **JSDoc** | Dùng cho hàm public quan trọng; nêu điều kiện, phạm vi, tác dụng phụ |
| **Transaction** | Mọi thay đổi tồn kho phải nằm trong `dataSource.transaction` |
| **Tồn kho** | Luôn lưu theo **ĐVT cơ bản**, quy đổi qua `toBaseQuantity` |
| **Tiền** | Làm tròn qua `roundMoney`; doanh thu tính bằng `calculateRevenue` |
| **Phạm vi dữ liệu** | Không tin `storeId`/`locationId` từ client; lấy từ JWT payload |
| **Phân quyền** | Mọi endpoint phải khai báo `@Roles(...)` — không khai báo = bị chặn |
| **Frontend** | Mỗi trang 1 file JS trong `public/assets/js/pages/`, gọi API qua `api.js` |
| **DTO** | Mỗi body/query có lớp DTO riêng với đầy đủ decorator validation |
| **Đặt tên** | Entity `PascalCase`, cột DB `snake_case`, thuộc tính `camelCase` |

---

## 2.7. Thiết kế giao diện

### 2.7.1. Danh sách trang giao diện

| STT | Trang | File HTML | File JS | Vai trò truy cập | API sử dụng |
|---:|---|---|---|---|---|
| 1 | Đăng nhập | `login.html` | `pages/login.js` | Tất cả (công khai) | `POST /auth/login`, `GET /auth/profile` |
| 2 | Tổng quan | `dashboard.html` | `pages/dashboard.js` | `BACK_OFFICE` | 4 API `/dashboard/*` |
| 3 | Nhóm hàng & ĐVT & địa điểm | `catalogs.html` | `pages/catalogs.js` | `ALL_STAFF` | CRUD `/categories`, `/units`, `/locations` |
| 4 | Sản phẩm | `products.html` | `pages/products.js` | `ALL_STAFF` | `/products`, `/categories`, `/units` |
| 5 | Người dùng | `users.html` | `pages/users.js` | ADMIN | CRUD `/users`, `GET /locations` |
| 6 | Tồn kho | `inventories.html` | `pages/inventories.js` | `ALL_STAFF` | `/inventories`, `/inventories/history`, `/locations` |
| 7 | Nhập kho | `stock-imports.html` | `pages/stock-imports.js` | ADMIN, QUẢN LÝ KHO | `/stock-imports`, `/products`, `/locations` |
| 8 | Đề nghị cấp hàng | `requisitions.html` | `pages/requisitions.js` | `BACK_OFFICE` | `/requisitions`, `POST /deliveries`, `/products` |
| 9 | Phiếu xuất kho | `deliveries.html` | `pages/deliveries.js` | `BACK_OFFICE` | `/deliveries` + approve/confirm/supplement/cancel |
| 10 | Trả hàng | `returns.html` | `pages/returns.js` | `BACK_OFFICE` | `/returns` + approve/reject/confirm/cancel |
| 11 | Bán hàng / Phiếu bán hàng | `sales.html` | `pages/sales.js` | `STORE_SIDE` (bán) / ADMIN+KHO (tra cứu) | `/sales`, `/sales/sellable-products`, `/sales/sellers`, `/locations` |

### 2.7.2. Menu điều hướng theo vai trò

Menu được lọc tự động trong `layout.js` (`NAV_SECTIONS`), mỗi mục khai báo `roles` được phép thấy:

```text
ADMIN
 ├─ Tổng quan
 ├─ DANH MỤC: Nhóm hàng & ĐVT · Sản phẩm · Người dùng
 ├─ NGHIỆP VỤ: Tồn kho · Nhập kho · Đề nghị cấp hàng ·
 │             Phiếu xuất kho · Trả hàng
 └─ BÁO CÁO: Phiếu bán hàng          ← chế độ tra soát hoá đơn
```

```text
QUẢN LÝ KHO (WAREHOUSE_MANAGER)
 ├─ Tổng quan
 ├─ DANH MỤC: Nhóm hàng & ĐVT · Sản phẩm
 ├─ NGHIỆP VỤ: Tồn kho · Nhập kho · Đề nghị cấp hàng ·
 │             Phiếu xuất kho · Trả hàng
 └─ BÁO CÁO: Phiếu bán hàng
```

```text
QUẢN LÝ CỬA HÀNG (STORE_MANAGER)
 ├─ Tổng quan
 ├─ DANH MỤC: Nhóm hàng & ĐVT · Sản phẩm
 └─ NGHIỆP VỤ: Tồn kho · Đề nghị cấp hàng ·
               Phiếu xuất kho · Trả hàng · BÁN HÀNG
```

```text
NHÂN VIÊN BÁN HÀNG (STORE_STAFF)
 ├─ DANH MỤC: Nhóm hàng & ĐVT · Sản phẩm
 └─ NGHIỆP VỤ: Tồn kho · BÁN HÀNG
```

> **Quan sát thiết kế:** trang `sales.html` **đổi cả tiêu đề lẫn mô tả** theo vai trò. Với `STORE_SIDE` nó là "Bán hàng" (chế độ lập đơn tại quầy); với ADMIN/KHO nó là "Phiếu bán hàng" (chế độ tra soát hoá đơn). Cùng một trang, hai mục đích — tránh nhân đôi mã nguồn.

### 2.7.3. Cấu trúc bố cục chung

```text
┌──────────────────────────────────────────────────────────────────────┐
│ ┌────────────┐  ┌──────────────────────────────────────────────────┐ │
│ │            │  │ ☰  Báo cáo / Phiếu bán hàng          ● HĐ  [avatar]│ │  ← TOPBAR
│ │  ERP       │  │     Phiếu bán hàng                Nguyễn Văn A ↪ │ │
│ │  Tạp hoá   │  ├──────────────────────────────────────────────────┤ │
│ │            │  │                                                  │ │
│ │  ▦ Tổng quan│  │  ┌────────────────────────────────────────────┐ │ │
│ │            │  │  │ Tiêu đề trang + mô tả           [Nút hành động]│ │ │
│ │  DANH MỤC  │  │  └────────────────────────────────────────────┘ │ │
│ │  🗂 Nhóm...│  │                                                  │ │
│ │  📦 Sản phẩm│  │  ┌── Bộ lọc ──────────────────────────────────┐ │ │
│ │  👥 Người..│  │  │ [Cửa hàng ▾] [Người bán ▾] [Từ ngày] ...   │ │ │
│ │            │  │  └────────────────────────────────────────────┘ │ │
│ │  NGHIỆP VỤ │  │  ┌── Bảng dữ liệu ───────────────────────────┐ │ │
│ │  📊 Tồn kho│  │  │ Mã phiếu │ Ngày │ CH │ Người bán │ DT │ ...│ │ │
│ │  📥 Nhập   │  │  │ BH…001   │ ...  │ ...│ ...       │ ...│ [👁]│ │ │
│ │  📝 Đề nghị│  │  └────────────────────────────────────────────┘ │ │
│ │  🚚 Xuất   │  │  ┌── Phân trang ──────────────────────────────┐ │ │
│ │  ↩️ Trả    │  │  │  ‹ 1 2 3 ›              Hiển thị 1-20/42   │ │ │
│ │  🧾 Bán    │  │  └────────────────────────────────────────────┘ │ │
│ └────────────┘  └──────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
        ↑ SIDEBAR (thu gọn được, ghi nhớ trong localStorage)
```

**Đặc điểm giao diện:**

| Đặc điểm | Mô tả |
|---|---|
| Sidebar có thể thu gọn | Trạng thái lưu trong `localStorage` qua khóa `erp-sidebar-collapsed` |
| Responsive | Trên mobile, sidebar chuyển thành drawer + backdrop |
| Topbar hiển thị ngữ cảnh | Tên người dùng, vai trò, **tên địa điểm** (giúp người dùng biết mình đang thao tác cho cửa hàng nào) |
| Badge trạng thái có màu | `statusBadge()` ánh xạ mỗi trạng thái một màu riêng |
| Định dạng Việt Nam | `formatCurrency` → `216.000 ₫`; ngày → `dd/MM/yyyy` |
| Không dùng CDN | Bootstrap 5 đặt local trong `public/assets/vendor/` — chạy được offline |
| Escape HTML | `escapeHtml()` cho mọi dữ liệu người dùng nhập — chống XSS |

### 2.7.4. Thiết kế màn hình đăng nhập

| Thành phần | Mô tả |
|---|---|
| Logo + tên hệ thống | "ERP Tạp hoá — Kho & cửa hàng" |
| Ô **Tên đăng nhập** | Bắt buộc |
| Ô **Mật khẩu** | Bắt buộc, ẩn ký tự |
| Nút **Đăng nhập** | Gọi `POST /api/auth/login` |
| Xử lý lỗi | Sai thông tin → "Sai tên đăng nhập hoặc mật khẩu"; tài khoản bị khoá → "Tài khoản đã bị khoá" |
| Sau khi đăng nhập | Tự chuyển về trang mặc định theo vai trò (`HOME_BY_ROLE`) |

### 2.7.5. Thiết kế màn hình bán hàng (quan trọng nhất với cửa hàng)

```text
┌───────────────────────────────────────────────────────────────────────┐
│  Bán hàng                                              [+ Tạo đơn bán] │
│  Mỗi lần lưu là một đơn bán (hoá đơn) tại quầy...                     │
├───────────────────────────────────────────────────────────────────────┤
│  ┌── LẬP ĐƠN BÁN ─────────────────────────────────────────────────┐   │
│  │  Ngày bán: [24/11/2025]     Ghi chú: [___________________]     │   │
│  │  ┌─ Mặt hàng ───────┬─ ĐVT ──┬─ SL ─┬─ Đơn giá ─┬─ Thành tiền ┐ │   │
│  │  │ [Nước ngọt ▾]    │ Lốc ▾  │  2   │  57.000 ₫ │  114.000 ₫  │ │   │
│  │  │                  │ (còn 4)│      │           │             │ │   │
│  │  └──────────────────┴────────┴──────┴───────────┴─────────────┘ │   │
│  │                                          TỔNG:  114.000 ₫  [Lưu]│   │
│  └────────────────────────────────────────────────────────────────┘   │
│                                                                       │
│  Bộ lọc: [Trạng thái ▾] [Người bán ▾] [Từ ngày] [Đến ngày] [🔍]      │
│  ┌── DANH SÁCH PHIẾU BÁN ─────────────────────────────────────────┐   │
│  │ Mã phiếu │ Ngày bán   │ Người bán       │ Doanh thu │ Trạng thái│  │
│  │ BH…018   │ 24/11/2025 │ NV Bán hàng 1   │ 114.000 ₫ │ ● Ghi nhận│  │
│  │                                        [👁 Xem] [✕ Huỷ]       │  │
│  └────────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────────┘
```

**Chi tiết nghiệp vụ trên giao diện:**

| Yếu tố | Thiết kế |
|---|---|
| Ô chọn mặt hàng | Chỉ hiện mặt hàng **còn tồn > 0 tại cửa hàng của người dùng** (từ `/sales/sellable-products`) |
| Ô chọn ĐVT | Chỉ hiện ĐVT **còn bán được** (`availableInUnit > 0`), kèm ghi chú "còn N" |
| Đơn giá | **Chỉ đọc** — lấy từ cấu hình, không cho sửa để tránh sai lệch doanh thu |
| Nút "Tạo đơn bán" | Chỉ hiện với `STORE_SIDE` |
| Ô lọc "Người bán" | Chỉ hiện với vai trò ≥ QUẢN LÝ CH (nhân viên luôn bị giới hạn ở đơn của mình) |
| Nút "Huỷ" | Chỉ hiện với ADMIN / QUẢN LÝ CH; **bắt buộc nhập lý do** trong modal |
| Cột "Người bán" | Hiển thị tên + vai trò, vd "Quản lý cửa hàng 1 (Quản lý cửa hàng)" |

### 2.7.6. Thiết kế màn hình Dashboard

```text
┌────────────────────────────────────────────────────────────────────────┐
│  Tổng quan                          Bộ lọc: [Từ ngày][Đến ngày][Cửa hàng▾]│
├────────────────────────────────────────────────────────────────────────┤
│ ┌──────────────┬──────────────┬──────────────┬──────────────────────┐ │
│ │  DOANH THU   │  SỐ HOÁ ĐƠN  │ SẢN LƯỢNG BÁN│  TỒN THẤP (< 20)    │ │
│ │  12.500.000₫ │      48      │   1.240      │        6 mặt hàng    │ │
│ └──────────────┴──────────────┴──────────────┴──────────────────────┘ │
│ ┌───────────────────────────────┬────────────────────────────────────┐│
│ │ VIỆC CẦN XỬ LÝ                 │ DOANH THU THEO CỬA HÀNG             ││
│ │ • 3 đề nghị chờ duyệt         │ CH01  ████████████████  5.200.000₫ ││
│ │ • 2 phiếu xuất chờ duyệt      │ CH02  ██████████        3.800.000₫ ││
│ │ • 1 phiếu chờ CH xác nhận     │ CH03  ███████           3.500.000₫ ││
│ │ • 2 phiếu trả chờ duyệt       │                                     ││
│ └───────────────────────────────┴────────────────────────────────────┘│
│ ┌───────────────────────────────┬────────────────────────────────────┐│
│ │ TOP 5 SẢN PHẨM (DOANH THU)     │ CƠ CẤU NHÓM HÀNG XUẤT KHO          ││
│ │ 1. Nước ngọt lon    3.200.000₫│ Đồ uống         45%  ────────────  ││
│ │ 2. Mì gói           2.100.000₫│ Đồ ăn nhanh     30%  ───────       ││
│ │ 3. Gạo             1.800.000₫│ Bánh kẹo        15%  ───           ││
│ └───────────────────────────────┴────────────────────────────────────┘│
└────────────────────────────────────────────────────────────────────────┘
```

**Các chỉ số trên Dashboard (từ `dashboard/summary`):**

| Chỉ số | Nguồn dữ liệu | Điều kiện |
|---|---|---|
| `revenue` | `SUM(sales.total_revenue)` | Chỉ phiếu `RECORDED` |
| `salesCount` | `COUNT(sales.id)` | Chỉ phiếu `RECORDED` |
| `soldQuantity` | `SUM(sale_items.base_quantity)` | Chỉ phiếu `RECORDED` |
| `pendingRequisitions` | `COUNT` đề nghị | `status = PENDING` |
| `pendingDeliveries` | `COUNT` phiếu xuất | `status = PENDING` |
| `awaitingConfirmation` | `COUNT` phiếu xuất | `status = APPROVED` (chờ CH xác nhận) |
| `pendingReturns` | `COUNT` phiếu trả | `status = PENDING` |
| `lowStockCount` | `COUNT` dòng tồn | `quantity < 20` |
| `lowStockThreshold` | Hằng số `LOW_STOCK_THRESHOLD = 20` | — |

> **Lưu ý về phạm vi:** QUẢN LÝ CH chỉ thấy số liệu của cửa hàng mình; NHÂN VIÊN BÁN HÀNG bị chặn hoàn toàn (403) ở tầng service, kể cả khi gọi thẳng API.

---

## 2.8. Các quy tắc nghiệp vụ và xử lý lỗi

### 2.8.1. Bảng tổng hợp quy tắc nghiệp vụ

| Mã | Quy tắc | Hiện thực | Thông báo lỗi |
|---|---|---|---|
| BR01 | Tồn kho không bao giờ âm | `adjustStock` kiểm tra `nextQuantity < 0` | "Tồn kho không đủ cho sản phẩm #X tại địa điểm #Y" |
| BR02 | Nhập kho chỉ vào kho trung tâm | `location.type !== WAREHOUSE` → lỗi | "Chỉ được nhập kho vào kho trung tâm" |
| BR03 | Đơn vị phải thuộc đúng sản phẩm | Tra `product_units(productId, unitId)` | "Đơn vị #X không thuộc sản phẩm #Y" |
| BR04 | Sản phẩm phải đang kinh doanh | `product.isActive === true` | "Sản phẩm #X không tồn tại hoặc đã ngừng kinh doanh" |
| BR05 | Số lượng duyệt ≤ số lượng yêu cầu | `0 ≤ approved ≤ quantity` | "Số lượng duyệt của sản phẩm #X phải từ 0 đến N" |
| BR06 | Mỗi đề nghị chỉ 1 phiếu xuất chính | Đếm phiếu có `parentDeliveryId IS NULL` | "Đề nghị này đã có phiếu xuất kho" |
| BR07 | Chỉ tạo phiếu xuất từ đề nghị đã duyệt | `status === APPROVED` | "Chỉ tạo phiếu xuất từ đề nghị đã được duyệt" |
| BR08 | Đề nghị phải có ít nhất 1 dòng duyệt > 0 | Lọc `quantity > 0`, kiểm tra rỗng | "Đề nghị không có sản phẩm nào được duyệt với số lượng lớn hơn 0" |
| BR09 | Số thực nhận ≤ số xuất | `0 ≤ received ≤ quantity` | "Số lượng thực nhận của sản phẩm #X phải từ 0 đến N" |
| BR10 | Chỉ xác nhận nhận hàng khi phiếu đã duyệt | `status === APPROVED` | "Chỉ xác nhận nhận hàng cho phiếu đã được duyệt" |
| BR11 | Chỉ cửa hàng của phiếu mới xác nhận được | `delivery.storeId === user.locationId` | "Bạn chỉ được xác nhận hàng của cửa hàng mình" |
| BR12 | Phiếu bổ sung chỉ tạo từ phiếu đã nhận | `status === RECEIVED` | "Chỉ tạo phiếu bổ sung từ phiếu đã được cửa hàng xác nhận" |
| BR13 | Phải có hàng thiếu mới tạo được phiếu bổ sung | `shortage = shipped − received > 0` | "Phiếu này không có hàng thiếu để xuất bổ sung" |
| BR14 | Phiếu trả bắt buộc có lý do | `reason` NOT NULL, `@IsEnum` | Lỗi validation 400 |
| BR15 | Huỷ phiếu bán bắt buộc lý do 3–255 ký tự | `@Length(3, 255)` + kiểm tra `reason.trim()` | "Lý do huỷ phải có từ 3 đến 255 ký tự" |
| BR16 | Chỉ huỷ phiếu bán đã ghi nhận | `status === RECORDED` | "Chỉ huỷ được phiếu bán đã ghi nhận" |
| BR17 | Nhân viên bán hàng không được huỷ phiếu | `@Roles(ADMIN, STORE_MANAGER)` | "Bạn không có quyền thực hiện chức năng này" |
| BR18 | Nhân viên bán hàng không xem báo cáo | `resolveStoreId` chặn ở service | "Nhân viên cửa hàng không được xem số liệu tổng hợp" |
| BR19 | Tài khoản cửa hàng phải được gán cửa hàng | `!user.locationId` → lỗi | "Tài khoản chưa được gán cửa hàng" |
| BR20 | Không xoá được chính mình | `id === currentUserId` | "Không thể xoá tài khoản đang đăng nhập" |
| BR21 | Không xoá nhóm hàng còn sản phẩm | `productCount > 0` | "Không thể xoá: còn N sản phẩm thuộc nhóm này" |
| BR22 | Đơn vị cơ bản phải có `factor = 1` | `validateUnits` | "Đơn vị cơ bản phải có hệ số quy đổi bằng 1" |
| BR23 | Danh sách ĐVT phải chứa ĐVT cơ bản | `validateUnits` | "Danh sách đơn vị tính phải bao gồm đơn vị cơ bản" |
| BR24 | Đổi ĐVT cơ bản phải gửi kèm danh sách ĐVT | Kiểm tra `!dto.units` | "Khi đổi đơn vị cơ bản phải gửi kèm danh sách đơn vị tính" |
| BR25 | SKU / mã / tên không được trùng | Kiểm tra trước khi lưu | "Mã SKU đã tồn tại" / "Tên nhóm hàng đã tồn tại" / … |
| BR26 | Chuyển trạng thái phải đúng thứ tự | Kiểm tra `status` hiện tại trước mỗi thao tác | "Chỉ duyệt được phiếu đang chờ duyệt" / … |
| BR27 | Tài khoản bị khoá không đăng nhập được | `!user.isActive` → 403 | "Tài khoản đã bị khoá" |
| BR28 | Chỉ tồn kho dương mới bán được | Lọc `row.quantity > 0` và `availableInUnit > 0` | (Không hiện trong danh sách chọn) |

### 2.8.2. Bảng mã lỗi HTTP

| Mã | Ý nghĩa | Tình huống điển hình |
|---|---|---|
| **400** | Bad Request | Dữ liệu không qua validation; sai trạng thái phiếu; số lượng vượt ràng buộc; tồn kho không đủ |
| **401** | Unauthorized | Thiếu token / token hết hạn / refresh token không hợp lệ / sai mật khẩu |
| **403** | Forbidden | Không có quyền vai trò; endpoint chưa cấu hình `@Roles`; truy cập dữ liệu cửa hàng khác; tài khoản bị khoá |
| **404** | Not Found | Không tìm thấy phiếu / sản phẩm / người dùng / địa điểm theo `id` |
| **409** | Conflict | Trùng `username`, `sku`, tên nhóm hàng, mã địa điểm |
| **500** | Internal Server Error | Lỗi không lường trước — được Winston ghi log đầy đủ stack |

### 2.8.3. Ví dụ thông báo lỗi người dùng nhận được

| Tình huống | Thông báo |
|---|---|
| Bán 100 lon nhưng cửa hàng chỉ còn 40 | "Tồn kho không đủ cho sản phẩm #7 tại địa điểm #2" |
| Quản lý CH01 xem phiếu của CH02 | "Bạn chỉ được xem phiếu bán của cửa hàng mình" |
| Nhân viên bán hàng mở trang Dashboard | "Nhân viên cửa hàng không được xem số liệu tổng hợp" |
| Duyệt đề nghị đã duyệt rồi | "Chỉ duyệt được đề nghị đang chờ duyệt" |
| Duyệt 15 thùng khi cửa hàng xin 10 | "Số lượng duyệt của sản phẩm #3 phải từ 0 đến 10" |
| Huỷ phiếu bán không nhập lý do | "Lý do huỷ phải có từ 3 đến 255 ký tự" |
| Xoá nhóm "Đồ uống" khi còn 12 sản phẩm | "Không thể xoá: còn 12 sản phẩm thuộc nhóm này" |
| Tạo tài khoản nhân viên nhưng không chọn cửa hàng | "Nhân viên cửa hàng phải được gán vào một cửa hàng" |

### 2.8.4. Kiểm thử

| Loại | File | Nội dung kiểm thử |
|---|---|---|
| Unit test | `src/common/utils/revenue.spec.ts` | Tính doanh thu, làm tròn tiền, chặn giá trị âm/không hợp lệ |
| Unit test | `src/common/utils/unit-conversion.spec.ts` | Quy đổi ĐVT, làm tròn 3 chữ số, chặn factor ≤ 0 |
| E2E | `scripts/e2e-phase2.ps1` | Luồng kho: đề nghị → xuất → nhận → trả → bổ sung |
| E2E | `scripts/e2e-phase3.ps1` | Luồng bán hàng và dashboard |
| E2E | `scripts/test-role-matrix.ps1` | Ma trận phân quyền 4 vai trò × 18 nhóm API |
| E2E | `scripts/test-sellable.ps1` | Hàng còn tồn, người bán, phạm vi cửa hàng |
| E2E | `scripts/test-sales-audit.ps1` | Huỷ phiếu có lý do, kiểm toán, hoàn tồn |

```powershell
npm run build
npm test
npm run seed
powershell -ExecutionPolicy Bypass -File scripts\e2e-phase2.ps1
powershell -ExecutionPolicy Bypass -File scripts\e2e-phase3.ps1
powershell -ExecutionPolicy Bypass -File scripts\test-role-matrix.ps1
```

---

## 2.9. Tổng kết chương

### 2.9.1. Những kết quả đạt được

**Về phân tích đối tượng:** đã xác định và mô hình hoá **18 đối tượng** chia 4 nhóm (6 danh mục, 2 tồn kho, 10 chứng từ), mỗi đối tượng có mục đích nghiệp vụ rõ ràng, thuộc tính đầy đủ và quan hệ được biện luận.

**Về yêu cầu:** đã xác lập **14 yêu cầu chức năng** (F01–F14) và **12 yêu cầu phi chức năng** (N01–N12), gắn mỗi yêu cầu với cơ chế hiện thực cụ thể trong mã nguồn.

**Về chức năng:** đã đặc tả **31 use case** với 4 tác nhân, ma trận phân quyền chi tiết 25 chức năng × 4 vai trò, **65 endpoint REST**, 4 luồng nghiệp vụ chính và sơ đồ trạng thái cho từng loại chứng từ.

**Về cơ sở dữ liệu:** đã thiết kế **18 bảng** với từ điển dữ liệu đầy đủ (tên cột, kiểu, null, khóa, mặc định), **8 enum**, bảng khóa ngoại với hành vi xoá có biện luận, phân tích chuẩn hoá có kiểm soát và bộ seed dữ liệu mẫu.

**Về thiết kế chương trình:** đã trình bày kiến trúc 3 tầng, cấu trúc thư mục, chuỗi xử lý request, điểm ghi sổ tồn kho tập trung `adjustStock`, cơ chế transaction, quy đổi ĐVT, snapshot giá, xác thực JWT+cookie và 11 trang giao diện.

### 2.9.2. Các quyết định thiết kế then chốt

| # | Quyết định | Vấn đề giải quyết | Đánh đổi chấp nhận |
|---|---|---|---|
| 1 | **Lưu tồn kho theo ĐVT cơ bản** + lưu song song `quantity`/`baseQuantity` trên chứng từ | Một sản phẩm có nhiều ĐVT, không thể cộng trừ chính xác | Thêm một cột tính toán trên mọi bảng chi tiết |
| 2 | **Snapshot giá** vào `sale_items.unit_price` | Doanh thu lịch sử không bị sai khi đổi giá | Phi chuẩn hoá 3NF (có kiểm soát) |
| 3 | **Một điểm ghi sổ `adjustStock`** cho mọi biến động tồn | Không có đường tắt nào làm sai lệch tồn mà không có vết | Mọi nghiệp vụ phụ thuộc module `inventories` |
| 4 | **Phân quyền deny-by-default** | Vai trò mới không tự động có quyền khi quên khai báo | Phải khai báo `@Roles` ở mọi endpoint |
| 5 | **Phân quyền hai lớp** (route + tầng dữ liệu) | `@Roles` không phân biệt được CH01 với CH02 | Phải viết hàm kiểm tra phạm vi ở từng service |
| 6 | **Duyệt đề nghị không tự tạo phiếu xuất** | Kho cần kiểm soát số lượng thực xuất | Thêm một bước thao tác thủ công |
| 7 | **`parentDeliveryId` tự tham chiếu** | Giao thiếu cần giao bù mà vẫn truy vết được | Thêm một cột và kiểm tra "chỉ 1 phiếu chính" |
| 8 | **Transaction cho mọi nghiệp vụ nhiều bảng** | Không có phiếu "nửa vời" khi lỗi giữa chừng | Hiệu năng ghi giảm nhẹ (không đáng kể ở quy mô này) |
| 9 | **Xoá mềm (`isActive`)** cho người dùng, địa điểm, sản phẩm | Bảo toàn lịch sử chứng từ đã tham chiếu | Dữ liệu "vô hình" vẫn nằm trong DB |
| 10 | **Một bảng `locations` cho cả kho và cửa hàng** | Giảm số khóa ngoại, dùng chung bảng tồn kho & giao dịch | Cần kiểm tra `type` ở tầng nghiệp vụ |
| 11 | **Token trong httpOnly cookie** | Giảm rủi ro XSS đánh cắp token | Cần xử lý refresh ngầm phía client |
| 12 | **Frontend thuần HTML + ES Module** | Không cần build step, dễ triển khai, tải nhanh | Không có reactivity như framework; mỗi trang render lại toàn bộ |

### 2.9.3. Hướng phát triển tiếp theo

| Hạng mục | Mô tả |
|---|---|
| Quản lý lô & hạn sử dụng | Bổ sung bảng `product_batches` để quản lý hạn dùng theo lô và cảnh báo hàng cận hạn |
| Nhà cung cấp & công nợ | Thêm module `suppliers`, `purchase-orders` để quản lý nhập hàng từ bên ngoài |
| Cảnh báo tồn kho | Cho phép cấu hình ngưỡng tồn tối thiểu **theo từng sản phẩm** thay vì hằng số 20 chung |
| Báo cáo nâng cao | Thêm báo cáo lãi lỗ (cần thêm giá vốn), báo cáo đối soát ca làm việc theo nhân viên |
| In ấn | Xuất PDF/Excel cho phiếu xuất, phiếu nhập, hoá đơn bán |
| Sao lưu & khôi phục | Script sao lưu định kỳ dữ liệu MySQL |
| Kiểm thử tự động mở rộng | Bổ sung unit test cho các service (hiện chỉ có test cho hàm utils) |

---

> **Tài liệu tham chiếu liên quan trong dự án:**
> [`docs/architecture.md`](./architecture.md) — bản đồ mã nguồn, bảng endpoint, tra cứu nhanh
> [`docs/erd.md`](./erd.md) — sơ đồ ERD rút gọn và ghi chú thiết kế
> [`docs/use-case.md`](./use-case.md) — use case và luồng nghiệp vụ
> [`docs/demo.md`](./demo.md) — kịch bản trình diễn
