# Design System · ERP kho & cửa hàng

## Phạm vi

Trang Tổng quan tại `/dashboard` là trang tham chiếu cho giai đoạn đầu. Khung đăng nhập, menu theo quyền, điều hướng kho–cửa hàng, bốn request tổng hợp, các biểu đồ và bảng vẫn dùng HTML, CSS và JavaScript đang có. Trang mẫu liên kết bộ CSS dùng chung mà không thay đổi endpoint hoặc bộ xử lý trang.

## Hướng thiết kế

- **Màu sắc:** Xanh Evergreen `#2B614D` và nền ngà sáng `#F1F3EE` tạo nhận diện kho–cửa hàng. Vàng kiện hàng `#C18A32` chỉ dẫn nhấn và chi tiết xuất kho. Trạng thái thành công, cảnh báo, lỗi và thông tin có màu ngữ nghĩa riêng.
- **Chữ:** Segoe UI Variable / Segoe UI cho giao diện và Aptos Display làm phông tiêu đề, đều dùng phông hệ thống hiện có. Cascadia Code dùng cho mã SKU và giá trị kỹ thuật. Không cần tải phông hay thư viện ngoài.
- **Bố cục:** Điều hướng Evergreen cố định bên trái; vùng làm việc rộng, căn trái, phía trên là cảnh quan tượng trưng cho kho và các cửa hàng. Thẻ chỉ số xếp hai cột trên điện thoại, bốn cột trên màn hình rộng. Doanh thu theo cửa hàng đứng cạnh cơ cấu danh mục ở desktop và xếp dọc trên màn hình nhỏ; bảng sản phẩm dẫn đầu nằm cuối trang.
- **Nguyên tắc:** Dữ liệu và trạng thái quyết định màu sắc. Nhãn giữ kiểu chữ câu, chỉ báo mang ý nghĩa thay vì trang trí, con số căn tabular. Giữ viền rõ, chuyển động tiết chế, tương phản và focus bàn phím hữu hình. Chuyển động tôn trọng `prefers-reduced-motion`.

Khung trang tham chiếu:

```text
┌─ Điều hướng ───┬─ Trang chủ / Tổng quan ───────────────────────────┐
│ Tổng quan      │ Hàng vào kho. Hàng ra cửa hàng.                   │
│ Danh mục       ├─ Doanh thu ─ Phiếu bán ─ Chờ xử lý ─ Tồn thấp ────┤
│ Kho & cửa hàng ├─ Doanh thu theo cửa hàng ── Cơ cấu nhóm hàng ─────┤
│ Báo cáo        ├─ Sản phẩm dẫn đầu theo doanh thu ────────────────┤
└────────────────┴──────────────────────────────────────────────────┘
```

## CSS dùng chung

- `public/assets/css/tokens.css` khai báo màu sắc nền, trung tính, trạng thái, chữ, nhịp cỡ chữ và khoảng cách, bo góc, bóng, lưới, focus và thời gian chuyển động. File giữ các biến `--erp-*` tương thích với giao diện hiện có.
- `public/assets/css/main.css` dựng khung nhiều trang và nạp `tokens.css`.
- `public/assets/css/components.css` chứa các thành phần có thể tái sử dụng, nối sau `main.css` trên trang muốn dùng toàn bộ lớp thành phần.

## Các lớp trong `components.css`

| Lớp | Dùng cho |
|---|---|
| `.erp-content`, `.erp-sidebar__brand`, `.erp-nav-link`, `.erp-topbar` | Khung nội dung, thương hiệu, điều hướng và tiêu đề trang |
| `.erp-dashboard-opening`, `.erp-dashboard-opening__copy`, `.erp-dashboard-opening__illustration` | Phần giới thiệu luồng hàng trên trang tham chiếu |
| `.erp-card`, `.card-header`, `.erp-card__body` | Thẻ chức năng, tiêu đề thẻ và vùng dữ liệu |
| `.erp-stat`, `.erp-stat__icon`, `.erp-stat__value`, `.erp-stat--blue`, `.erp-stat--green`, `.erp-stat--amber`, `.erp-stat--red` | Chỉ số và các biến thể trạng thái |
| `.erp-table-wrap`, `.erp-cell-strong`, `.erp-cell-sub`, `.erp-num`, `.erp-money` | Bảng co giãn, nội dung hàng và số liệu căn phải |
| `.erp-badge`, `.erp-badge--gray`, `.erp-badge--green`, `.erp-badge--teal`, `.erp-badge--amber`, `.erp-badge--red`, `.erp-badge--blue` | Trạng thái và nhãn ngữ nghĩa |
| `.erp-rank-row`, `.erp-progress` | Danh sách xếp hạng và chỉ báo tỷ lệ |
| `.erp-form-label`, `.erp-input`, `.erp-select`, `.erp-textarea`, `.erp-field-hint`, `.erp-field-error` | Nhãn, trường nhập, hướng dẫn và lỗi trong biểu mẫu |
| `.btn`, `.btn-primary`, `.btn-outline-primary`, `.btn-outline-danger`, `.btn-light` | Nút thao tác có focus và trạng thái disabled |
| `.dropdown-menu`, `.erp-dialog`, `.modal`, `.modal-content`, `.modal-footer` | Menu, hộp thoại và phần hành động của hộp thoại |
| `.erp-toast-container`, `.erp-toast`, `.alert` | Thông báo và cảnh báo |
| `.erp-muted`, `.erp-nowrap`, `.small` | Tiện ích văn bản cho nội dung hỗ trợ |

### Tích hợp

Nạp các stylesheet theo thứ tự `main.css`, sau đó `components.css`. Giữ tên và cấu trúc element mà bộ xử lý JavaScript đang truy vấn. Dùng token trong `tokens.css` cho màu mới. Chỉ thêm tên lớp `erp-*` cho giao diện, không ghi đè đặc tả ID hoặc trường biểu mẫu đang hoạt động.

Các lớp bố cục `.row`, `.g-3`, `.col-*`, `.d-flex`, `.gap-2` trong `components.css` giữ khả năng hiển thị HTML động của trang Dashboard sau khi bỏ liên kết stylesheet Bootstrap **riêng trên trang tham chiếu**. Bundle JavaScript hiện có tiếp tục cung cấp menu tài khoản và hộp thoại. Các trang khác giữ nguyên stylesheet và module hiện có.
