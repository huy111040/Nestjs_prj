# ERD — ERP quản lý vật tư kho & cửa hàng

## 1. Sơ đồ ERD

```mermaid
erDiagram
    LOCATIONS ||--o{ USERS : "gán tài khoản"
    LOCATIONS ||--o{ INVENTORIES : "có tồn"
    LOCATIONS ||--o{ REQUISITIONS : "CH tạo"
    LOCATIONS ||--o{ DELIVERIES : "kho xuất / CH nhận"
    LOCATIONS ||--o{ RETURNS : "CH trả"
    LOCATIONS ||--o{ SALES : "CH bán"

    CATEGORIES ||--o{ PRODUCTS : "phân loại"
    UNITS ||--o{ PRODUCTS : "ĐVT cơ bản"
    PRODUCTS ||--o{ PRODUCT_UNITS : "có quy đổi"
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
        string username UK
        string passwordHash
        string fullName
        string role
        int locationId FK
        boolean isActive
    }

    LOCATIONS {
        int id PK
        string code UK
        string name
        string type
        string address
        string phone
    }

    CATEGORIES {
        int id PK
        string name
        string description
    }

    UNITS {
        int id PK
        string name
    }

    PRODUCTS {
        int id PK
        string sku UK
        string name
        int categoryId FK
        int baseUnitId FK
        boolean isActive
    }

    PRODUCT_UNITS {
        int id PK
        int productId FK
        int unitId FK
        int factor
        decimal price
    }

    INVENTORIES {
        int id PK
        int locationId FK
        int productId FK
        decimal quantity
    }

    INVENTORY_TRANSACTIONS {
        int id PK
        int locationId FK
        int productId FK
        decimal quantityChange
        string type
        string refType
        int refId
        int createdBy FK
        datetime createdAt
    }

    STOCK_IMPORTS {
        int id PK
        string code UK
        int locationId FK
        string note
        int createdBy FK
        datetime createdAt
    }

    STOCK_IMPORT_ITEMS {
        int id PK
        int importId FK
        int productId FK
        int unitId FK
        decimal quantity
        decimal baseQuantity
    }

    REQUISITIONS {
        int id PK
        string code UK
        int storeId FK
        string status
        string note
        int createdBy FK
        int approvedBy FK
        datetime approvedAt
        string rejectReason
    }

    REQUISITION_ITEMS {
        int id PK
        int requisitionId FK
        int productId FK
        int unitId FK
        decimal quantity
        decimal baseQuantity
        decimal approvedQuantity
    }

    DELIVERIES {
        int id PK
        string code UK
        int requisitionId FK
        int warehouseId FK
        int storeId FK
        int parentDeliveryId FK
        string status
        string note
        int createdBy FK
        int approvedBy FK
        int receivedBy FK
        datetime receivedAt
    }

    DELIVERY_ITEMS {
        int id PK
        int deliveryId FK
        int productId FK
        int unitId FK
        decimal quantity
        decimal baseQuantity
        decimal receivedQuantity
        string note
    }

    RETURNS {
        int id PK
        string code UK
        int storeId FK
        int warehouseId FK
        string status
        string reason
        string note
        int createdBy FK
        int approvedBy FK
        int receivedBy FK
        datetime receivedAt
    }

    RETURN_ITEMS {
        int id PK
        int returnId FK
        int productId FK
        int unitId FK
        decimal quantity
        decimal baseQuantity
        decimal receivedQuantity
        string note
    }

    SALES {
        int id PK
        string code UK
        int storeId FK
        date saleDate
        string status
        decimal totalRevenue
        string note
        int createdBy FK
        datetime createdAt
    }

    SALE_ITEMS {
        int id PK
        int saleId FK
        int productId FK
        int unitId FK
        decimal quantity
        decimal baseQuantity
        decimal unitPrice
        decimal revenue
    }
```

## 2. Ghi chú thiết kế

- **Tồn kho** (`INVENTORIES.quantity`) luôn lưu theo **ĐVT cơ bản** (factor = 1).
- **Quy đổi nhiều cấp**: `PRODUCT_UNITS.factor` là số ĐVT cơ bản trong 1 ĐVT đó.
  - Ví dụ: `Lon = 1`, `Lốc = 6`, `Thùng = 24`.
- **Giá bán riêng từng ĐVT**: `PRODUCT_UNITS.price` (VND). ĐVT cơ bản cũng có dòng riêng với `factor = 1`.
- **Phiếu** lưu cả `quantity` (theo ĐVT nhập) và `baseQuantity` (đã quy đổi) để truy vết và tính tồn.
- **Phiếu xuất bổ sung**: `DELIVERIES.parentDeliveryId` trỏ về phiếu gốc.
- **Doanh thu**: `SALE_ITEMS.unitPrice` là giá snapshot tại thời điểm nhập, tránh lệch khi đổi giá sau này. `SALES.totalRevenue = Σ(quantity × unitPrice)`.
- **Lịch sử giao dịch**: mọi thay đổi tồn kho đều ghi vào `INVENTORY_TRANSACTIONS`.

## 3. Enum sử dụng

| Enum | Giá trị |
|---|---|
| `Role` | `ADMIN`, `WAREHOUSE_MANAGER`, `STORE_MANAGER`, `STORE_STAFF` |
| `LocationType` | `WAREHOUSE`, `STORE` |
| `RequisitionStatus` | `PENDING`, `APPROVED`, `DELIVERY_CREATED`, `REJECTED`, `FULFILLED`, `CANCELLED` |
| `DeliveryStatus` | `PENDING`, `APPROVED`, `RECEIVED`, `CANCELLED` |
| `ReturnStatus` | `PENDING`, `APPROVED`, `RECEIVED`, `REJECTED`, `CANCELLED` |
| `SaleStatus` | `RECORDED`, `CANCELLED` |
| `InventoryTransactionType` | `IMPORT`, `DELIVERY_OUT`, `DELIVERY_IN`, `RETURN_OUT`, `RETURN_IN`, `SALE` |
| `ReturnReason` | `DAMAGED`, `EXPIRED`, `WRONG_ITEM`, `EXCESS`, `OTHER` |

## 4. Danh mục hàng mẫu

| Nhóm hàng | Ví dụ SKU |
|---|---|
| Đồ uống | Nước ngọt lon, nước suối, trà xanh, cà phê lon |
| Bánh kẹo | Bánh quy, kẹo dẻo, snack, socola |
| Nhu yếu phẩm | Gạo, muối, đường, dầu ăn, nước mắm, bột giặt |
| **Văn phòng phẩm** | Bút bi, bút chì, vở 200 trang, kéo, băng keo, gôm tẩy |
| Đồ ăn nhanh | Mì gói, xúc xích, hộp sữa, bánh mì |

> Đã bỏ nhóm "Hoá mỹ phẩm", thay bằng "Văn phòng phẩm" với các mặt hàng phổ thông.
