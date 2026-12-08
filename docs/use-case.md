# Use Case — ERP quản lý vật tư kho & cửa hàng

## 1. Tác nhân

| Tác nhân | Mô tả |
|---|---|
| **Admin** | Quản trị hệ thống, quản lý tài khoản/danh mục, duyệt phiếu, xem toàn bộ dữ liệu |
| **Quản lý kho** | Quản lý tồn kho, nhập kho, duyệt đề nghị/phiếu xuất, xác nhận hàng trả về |
| **Quản lý cửa hàng** | Tạo đề nghị cấp hàng, xác nhận nhận hàng, tạo phiếu trả, nhập sản lượng bán ra; chỉ thấy dữ liệu cửa hàng mình |

## 2. Sơ đồ use case

```mermaid
flowchart LR
    Admin(["👤 Admin"])
    Kho(["👤 Quản lý kho"])
    CH(["👤 Quản lý cửa hàng"])

    subgraph S1["Xác thực & Tài khoản"]
        UC01(("Đăng nhập"))
        UC02(("Quản lý tài khoản"))
    end

    subgraph S2["Danh mục"]
        UC03(("Quản lý nhóm hàng"))
        UC04(("Quản lý đơn vị tính"))
        UC05(("Quản lý sản phẩm & giá theo ĐVT"))
        UC06(("Quản lý kho / cửa hàng"))
    end

    subgraph S3["Kho & Tồn kho"]
        UC07(("Nhập kho thủ công"))
        UC08(("Xem tồn kho"))
        UC09(("Xem lịch sử giao dịch"))
    end

    subgraph S4["Cấp hàng"]
        UC10(("Tạo đề nghị cấp hàng"))
        UC11(("Duyệt / từ chối đề nghị"))
        UC12(("Tạo phiếu xuất kho"))
        UC13(("Duyệt phiếu xuất"))
        UC14(("Xác nhận đã nhận hàng"))
        UC15(("Tạo phiếu xuất bổ sung"))
    end

    subgraph S5["Trả hàng"]
        UC16(("Tạo phiếu trả hàng"))
        UC17(("Duyệt phiếu trả"))
        UC18(("Kho xác nhận nhận hàng trả"))
    end

    subgraph S6["Bán hàng & Thống kê"]
        UC19(("Nhập sản lượng bán ra"))
        UC20(("Xem dashboard"))
    end

    Admin --> UC01
    Admin --> UC02
    Admin --> UC03
    Admin --> UC04
    Admin --> UC05
    Admin --> UC06
    Admin --> UC11
    Admin --> UC13
    Admin --> UC17
    Admin --> UC20

    Kho --> UC01
    Kho --> UC07
    Kho --> UC08
    Kho --> UC09
    Kho --> UC11
    Kho --> UC12
    Kho --> UC13
    Kho --> UC15
    Kho --> UC18
    Kho --> UC20

    CH --> UC01
    CH --> UC08
    CH --> UC10
    CH --> UC14
    CH --> UC16
    CH --> UC19
    CH --> UC20

    UC11 -.->|include| UC12
    UC14 -.->|extend| UC15
    UC19 -.->|include| UC08
```

## 3. Danh sách use case

| ID | Use case | Tác nhân chính | Mô tả ngắn |
|---|---|---|---|
| UC01 | Đăng nhập | Cả 3 | Xác thực username/password, trả access + refresh token |
| UC02 | Quản lý tài khoản | Admin | Tạo/sửa/khoá tài khoản, gán vai trò & cửa hàng |
| UC03 | Quản lý nhóm hàng | Admin | CRUD nhóm hàng |
| UC04 | Quản lý đơn vị tính | Admin | CRUD ĐVT (Lon, Lốc, Thùng, Kg…) |
| UC05 | Quản lý sản phẩm & giá theo ĐVT | Admin | CRUD SKU, cấu hình quy đổi + giá bán từng ĐVT |
| UC06 | Quản lý kho / cửa hàng | Admin | CRUD các kho và cửa hàng (multi-warehouse) |
| UC07 | Nhập kho thủ công | Admin, QL kho | Tạo phiếu nhập, cộng tồn kho ngay |
| UC08 | Xem tồn kho | Cả 3 | Xem tồn theo kho/cửa hàng (QLCH chỉ xem CH mình) |
| UC09 | Xem lịch sử giao dịch | Cả 3 (QLCH chỉ xem CH mình) | Thẻ kho: nhập/xuất/trả/bán của từng SKU |
| UC10 | Tạo đề nghị cấp hàng | QL cửa hàng | Chọn SKU, ĐVT, số lượng gửi về kho |
| UC11 | Duyệt / từ chối đề nghị | Admin, QL kho | Duyệt (có thể sửa số lượng duyệt) hoặc từ chối kèm lý do |
| UC12 | Tạo phiếu xuất kho | Admin, QL kho | Tạo phiếu xuất từ đề nghị đã duyệt |
| UC13 | Duyệt phiếu xuất | Admin, QL kho | Duyệt → trừ tồn kho theo số lượng xuất |
| UC14 | Xác nhận đã nhận hàng | QL cửa hàng | Nhập số thực nhận + ghi chú thiếu/hỏng → cộng tồn CH |
| UC15 | Tạo phiếu xuất bổ sung | Admin, QL kho | Phiếu mới liên kết phiếu gốc khi CH báo thiếu/hỏng |
| UC16 | Tạo phiếu trả hàng | QL cửa hàng | Chọn SKU, số lượng, bắt buộc lý do trả |
| UC17 | Duyệt phiếu trả | Admin, QL kho | Duyệt → trừ tồn cửa hàng |
| UC18 | Kho xác nhận nhận hàng trả | Admin, QL kho | Nhập số thực nhận → cộng tồn kho |
| UC19 | Nhập sản lượng bán ra | QL cửa hàng | Nhập SL bán theo ngày, snapshot giá, trừ tồn CH |
| UC20 | Xem dashboard | Cả 3 | Cơ cấu nhóm hàng theo CH/tháng, top SP, doanh thu, tồn kho, phiếu chờ duyệt |

## 4. Ma trận phân quyền

| Chức năng | Admin | Quản lý kho | Quản lý cửa hàng |
|---|:---:|:---:|:---:|
| Quản lý tài khoản | ✅ | — | — |
| Danh mục (nhóm, ĐVT, SP, kho/CH) | ✅ | Xem | Xem |
| Nhập kho | ✅ | ✅ | — |
| Xem tồn kho | Tất cả | Tất cả | CH mình |
| Tạo đề nghị cấp hàng | — | — | ✅ |
| Duyệt đề nghị | ✅ | ✅ | — |
| Tạo / duyệt phiếu xuất | ✅ | ✅ | — |
| Xác nhận nhận hàng | — | — | ✅ |
| Tạo phiếu xuất bổ sung | ✅ | ✅ | — |
| Tạo phiếu trả hàng | — | — | ✅ |
| Duyệt phiếu trả | ✅ | ✅ | — |
| Xác nhận kho nhận hàng trả | ✅ | ✅ | — |
| Nhập sản lượng bán ra | — | — | ✅ |
| Dashboard | Tất cả | Tất cả | CH mình |

## 5. Luồng nghiệp vụ chính

### 5.1. Cấp hàng kho → cửa hàng

```mermaid
sequenceDiagram
    actor CH as QL cửa hàng
    actor K as Admin/QL kho
    participant HT as Hệ thống

    CH->>HT: Tạo đề nghị cấp hàng (PENDING)
    K->>HT: Duyệt đề nghị (APPROVED)
    K->>HT: Tạo phiếu xuất từ đề nghị (PENDING)
    K->>HT: Duyệt phiếu xuất (APPROVED)
    HT-->>HT: Trừ tồn kho theo SL xuất
    CH->>HT: Xác nhận đã nhận + SL thực nhận + ghi chú
    HT-->>HT: Cộng tồn CH theo SL thực nhận (RECEIVED)
    alt Thiếu / hỏng
        K->>HT: Tạo phiếu xuất bổ sung (parentDeliveryId)
    end
```

### 5.2. Trả hàng cửa hàng → kho

```mermaid
sequenceDiagram
    actor CH as QL cửa hàng
    actor K as Admin/QL kho
    participant HT as Hệ thống

    CH->>HT: Tạo phiếu trả (kèm lý do) — PENDING
    K->>HT: Duyệt phiếu trả — APPROVED
    HT-->>HT: Trừ tồn cửa hàng
    K->>HT: Xác nhận đã nhận hàng trả + SL thực nhận
    HT-->>HT: Cộng tồn kho (RECEIVED)
```

### 5.3. Bán hàng & doanh thu

```mermaid
sequenceDiagram
    actor CH as QL cửa hàng
    participant HT as Hệ thống

    CH->>HT: Nhập sản lượng bán ra (SKU, ĐVT, SL, ngày)
    HT-->>HT: Snapshot đơn giá theo ĐVT
    HT-->>HT: Tính doanh thu = SL × đơn giá
    HT-->>HT: Trừ tồn cửa hàng (SALE)
    HT-->>CH: Dashboard doanh thu theo CH/tháng
```

## 6. Trạng thái phiếu

| Phiếu | Trạng thái |
|---|---|
| Đề nghị cấp hàng | `PENDING → APPROVED → DELIVERY_CREATED → FULFILLED` (hoặc `REJECTED`, `CANCELLED`) |
| Phiếu xuất kho | `PENDING → APPROVED → RECEIVED` (hoặc `CANCELLED`) |
| Phiếu trả hàng | `PENDING → APPROVED → RECEIVED` (hoặc `REJECTED`, `CANCELLED`) |
| Phiếu bán hàng | `RECORDED` (hoặc `CANCELLED` — hoàn tồn) |
