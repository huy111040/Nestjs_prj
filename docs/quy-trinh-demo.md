# Quy trình demo chức năng theo vai trò

> Tài liệu dùng để trình bày ERP quản lý kho và chuỗi cửa hàng theo một luồng nghiệp vụ liền mạch. Thứ tự demo lần lượt qua ADMIN, quản lý kho, quản lý cửa hàng và nhân viên cửa hàng.

## 1. Thời lượng và mục tiêu

Thời lượng gợi ý khoảng 15–20 phút. Giáo viên có thể theo dõi từ lúc kho nhập hàng, cửa hàng xin cấp hàng, kho xuất và cửa hàng nhận, đến bán hàng, trả hàng và xem báo cáo.

## 2. Tài khoản demo

| Vai trò | Tài khoản | Mật khẩu | Phạm vi chính |
|---|---|---|---|
| Quản trị viên | admin | Admin@123 | Quản lý tài khoản và danh mục, xem dữ liệu toàn hệ thống |
| Quản lý kho | khohang | Kho@123 | Nhập kho, duyệt cấp hàng, xuất hàng và nhận hàng trả tại **KHO_TT** |
| Quản lý kho (kho 2) | kho2 | Kho2@123 | nghiệp vụ kho tại **KHO_2** (cung cấp cho CH03) |
| Quản lý cửa hàng | ch01 | Ch@123 | Cửa hàng CH01 (thuộc KHO_TT), tạo đề nghị, nhận hàng, tạo phiếu trả và xem hoạt động cửa hàng |
| Nhân viên cửa hàng | nv01 | Nv@123 | Cửa hàng CH01, tra hàng và nhập đơn bán |

Tài khoản quản lý cửa hàng CH02 và CH03 là ch02 và ch03, cùng mật khẩu Ch@123. Nhân viên CH01 thứ hai là nv02 với mật khẩu Nv@123. Có thể dùng ch02 để so sánh việc một cửa hàng không xem được dữ liệu riêng của CH01. **CH03 được gắn với kho KHO_2** — mọi đề nghị và hàng trả của CH03 đi qua kho này thay vì KHO_TT.

## 3. Chuẩn bị trước khi trình bày

1. Kiểm tra MySQL đang chạy và thông tin kết nối trong .env trỏ tới cơ sở dữ liệu demo.
2. Tại PowerShell, tạo cơ sở dữ liệu nếu cần, nạp dữ liệu mẫu và khởi động server.

   ~~~powershell
   npm run db:create
   npm run seed
   npm run start:dev
   ~~~

3. Mở http://localhost:3000/login và đăng nhập thử bằng admin.
4. Kiểm tra menu hiển thị đúng vai trò. Đăng xuất trước khi chuyển sang tài khoản khác, hoặc mở một cửa sổ ẩn danh riêng cho từng role để tránh dùng nhầm phiên.

**Lưu ý về dữ liệu:** npm run seed xoá dữ liệu nghiệp vụ hiện tại của cơ sở dữ liệu đã cấu hình trước khi tạo dữ liệu mẫu. Chỉ chạy trên cơ sở dữ liệu dùng cho demo.

Seed có sẵn nhóm hàng, sản phẩm, người dùng, phiếu nhập, đề nghị, phiếu xuất, phiếu trả và phiếu bán ở nhiều trạng thái. Luồng bên dưới tạo thêm các chứng từ mang ghi chú DEMO để dễ phân biệt với dữ liệu mẫu.

## 4. Trình tự demo

### Bước 1 — Quản trị viên giới thiệu hệ thống

**Đăng nhập** admin / Admin@123.

1. Tại trang **Tổng quan**, chỉ nhanh các thẻ doanh thu, số phiếu bán, phiếu chờ xử lý, tồn thấp, doanh thu theo cửa hàng và top sản phẩm.
2. Mở **Nhóm hàng & ĐVT**, rồi **Sản phẩm**, cho thấy danh mục và đơn vị quy đổi.
3. Mở **Người dùng**, chỉ danh sách tài khoản và bốn vai trò. Đây là chức năng chỉ ADMIN được phép quản lý.
4. Mở **Tồn kho** để giới thiệu số lượng theo địa điểm. Lát nữa có thể quay lại đối chiếu sau các giao dịch.

**Điểm cần nói:** tài khoản cửa hàng được gắn với cửa hàng cụ thể. Menu, dữ liệu và thao tác sẽ thay đổi theo role đăng nhập.

### Bước 2 — Quản lý kho nhập hàng

**Đăng xuất, đăng nhập** khohang / Kho@123.

1. Mở **Nhập kho** rồi chọn **Tạo phiếu nhập**.
2. Chọn kho nhập (KHO_TT — kho trung tâm), thêm sản phẩm SP010 — Kẹo dẻo Haribo 80g, đơn vị Thùng, số lượng 1. Ghi chú DEMO nhập kho.
3. Tiếp tục tới màn xem trước. Chỉ số quy đổi 1 Thùng = 24 Gói, sau đó xác nhận tạo phiếu.
4. Mở **Tồn kho** hoặc chi tiết phiếu nhập để chỉ mã phiếu, dòng hàng và biến động tồn kho.

**Điểm cần nói:** phiếu nhập làm tăng tồn kho trung tâm. Hệ thống lưu giao dịch kho để có thể tra cứu lịch sử.

### Bước 3 — Quản lý cửa hàng lập đề nghị cấp hàng

**Đăng xuất, đăng nhập** ch01 / Ch@123.

1. Xem trang **Tổng quan** và ghi nhận đây là số liệu của CH01.
2. Mở **Đề nghị cấp hàng**, chọn **Tạo đề nghị**.
3. Thêm SP010 — Kẹo dẻo Haribo 80g, đơn vị Thùng, số lượng 2. Ghi chú DEMO cấp hàng CH01 rồi tạo phiếu.
4. Mở chi tiết đề nghị mới. Ghi lại mã DN... để dùng tiếp ở bước kho.
5. Mở **Tồn kho** để xem phạm vi chỉ cửa hàng mình.

**Điểm cần nói:** cửa hàng gửi nhu cầu. Tạo đề nghị chưa làm thay đổi tồn kho.

### Bước 4 — Quản lý kho duyệt đề nghị và xuất hàng

**Đăng xuất, đăng nhập** khohang / Kho@123.

1. Mở **Đề nghị cấp hàng** và mở đề nghị CH01 vừa tạo, nhận biết bằng ghi chú DEMO cấp hàng CH01.
2. Chọn **Duyệt**. Duyệt số lượng 2 Thùng, rồi lưu.
3. Chỉ ra đề nghị đã duyệt nhưng chưa tự sinh phiếu xuất. Trong chi tiết đề nghị, bấm **Tạo phiếu xuất kho**.
4. Ghi lại mã phiếu xuất PX... vừa tạo. Mở phiếu xuất và chọn **Duyệt xuất kho**.
5. Mở **Tồn kho** hoặc lịch sử giao dịch để cho thấy tồn kho trung tâm giảm theo lượng xuất.

**Điểm cần nói:** bước tạo phiếu xuất tách biệt với bước duyệt đề nghị. Tồn kho trung tâm chỉ giảm khi phiếu xuất được duyệt.

### Bước 5 — Quản lý cửa hàng xác nhận số thực nhận

**Đăng xuất, đăng nhập** ch01 / Ch@123.

1. Mở **Phiếu xuất kho**, tìm phiếu PX... vừa ghi lại và mở chi tiết.
2. Chọn **Xác nhận nhận hàng**. Phiếu có 2 Thùng đã xuất, nhập số thực nhận 1 Thùng và ghi chú thiếu 1 Thùng.
3. Xác nhận. Mở lại chi tiết phiếu và xem số xuất, số thực nhận, ghi chú thiếu cùng trạng thái đề nghị.
4. Mở **Tồn kho** cửa hàng để cho thấy CH01 chỉ tăng theo lượng thực nhận.

**Điểm cần nói:** hệ thống không cộng toàn bộ số đã xuất vào cửa hàng khi nhận thiếu. Phần thiếu được xử lý bằng phiếu bổ sung.

### Bước 6 — Quản lý kho xuất bổ sung và cửa hàng nhận đủ

**Chuyển qua lại giữa hai tài khoản theo các thao tác dưới đây.**

1. Đăng nhập khohang, mở phiếu xuất chính PX... vừa nhận thiếu. Chọn **Tạo phiếu bổ sung**.
2. Mở phiếu bổ sung mới, chọn **Duyệt xuất kho**. Phiếu này liên kết với phiếu xuất chính.
3. Đăng nhập ch01, mở phiếu bổ sung và chọn **Xác nhận nhận hàng**. Xác nhận nhận 1 Thùng.
4. Mở lại **Đề nghị cấp hàng** hoặc **Tồn kho** để thấy yêu cầu đã được xử lý đủ sau khi nhận phần bổ sung.

**Điểm cần nói:** phiếu bổ sung giữ liên kết với phiếu xuất ban đầu, có thể xem riêng và vẫn theo dõi được tổng luồng cấp hàng.

### Bước 7 — Nhân viên bán hàng tạo hoá đơn tại quầy

**Đăng xuất, đăng nhập** nv01 / Nv@123.

1. Sau đăng nhập, nhân viên được chuyển thẳng đến trang **Bán hàng**. Cho thấy menu gọn, không có **Tổng quan**, **Người dùng**, **Nhập kho**, **Đề nghị cấp hàng** hay **Trả hàng**.
2. Chọn **Tạo đơn bán**. Danh sách sản phẩm chỉ gồm mặt hàng đang còn tồn tại CH01.
3. Chọn SP010, đơn vị Gói, số lượng 2. Giá bán mẫu là 12.000đ/Gói, tổng dự kiến là 24.000đ.
4. Lưu đơn và mở chi tiết. Chỉ ra mã phiếu BH..., người bán, đơn giá được ghi nhận, doanh thu và trạng thái đã ghi nhận.
5. Mở lại **Tồn kho** để thấy tồn CH01 giảm 2 Gói.
6. Thử mở trực tiếp http://localhost:3000/dashboard. Hệ thống đưa nhân viên về trang bán hàng do role này không được xem báo cáo.

**Điểm cần nói:** mỗi lần lưu tạo một hoá đơn. Đơn giá được lưu theo thời điểm bán và tồn giảm ngay khi đơn được ghi nhận.

### Bước 8 — Quản lý cửa hàng đối soát và huỷ đơn có lý do

**Đăng xuất, đăng nhập** ch01 / Ch@123.

1. Mở **Bán hàng**. Quản lý cửa hàng xem được các đơn của CH01, gồm đơn do nhân viên tạo.
2. Mở chi tiết đơn BH... vừa tạo và chọn **Huỷ phiếu và hoàn tồn**.
3. Nhập lý do, ví dụ Khách đổi đơn hàng, rồi xác nhận.
4. Xem trạng thái huỷ và lý do trong chi tiết. Mở **Tồn kho** để đối chiếu hàng được hoàn lại.

**Điểm cần nói:** nhân viên có thể lập đơn nhưng không có nút huỷ. Quản lý cửa hàng được huỷ đơn trong cửa hàng mình và hệ thống lưu dấu vết lý do.

### Bước 9 — Nhân viên ghi nhận một đơn bán hợp lệ

**Đăng nhập lại** nv01 / Nv@123.

1. Tạo một đơn bán mới cho SP010, đơn vị Gói, số lượng 2, ghi chú DEMO bán tại quầy.
2. Lưu đơn. Lần này giữ phiếu ở trạng thái đã ghi nhận để dùng ở phần đối soát báo cáo.
3. Có thể mở danh sách phiếu bán dưới tài khoản nhân viên và chỉ ra phạm vi chỉ gồm đơn của chính nhân viên.

### Bước 10 — Quản lý cửa hàng tạo phiếu trả hàng

**Đăng xuất, đăng nhập** ch01 / Ch@123.

1. Mở **Trả hàng**, chọn **Tạo phiếu trả**.
2. Chọn lý do **Hư hỏng**, sản phẩm SP010, đơn vị Gói, số lượng 1, ghi chú DEMO hàng hỏng.
3. Tạo phiếu và ghi lại mã PT....
4. Mở **Tồn kho** để so sánh trước khi kho duyệt. Phiếu đang chờ chưa làm thay đổi tồn.

### Bước 11 — Quản lý kho duyệt và xác nhận hàng trả

**Đăng xuất, đăng nhập** khohang / Kho@123.

1. Mở **Trả hàng**, tìm phiếu PT... CH01 vừa tạo.
2. Mở chi tiết, chọn **Duyệt**. Cho thấy tồn cửa hàng giảm tại thời điểm duyệt.
3. Chọn **Kho xác nhận đã nhận**, nhập số thực nhận 1 Gói và xác nhận.
4. Mở tồn kho kho trung tâm hoặc lịch sử giao dịch để thấy số thực nhận được cộng về kho.

### Bước 12 — Demo đa kho: CH03 xin hàng từ KHO_2

**Mục tiêu:** chứng minh hệ thống vận hành với **2 kho** — chứng từ cấp hàng gắn với đúng kho của từng cửa hàng và quản lý kho chỉ xử lý được chứng từ của kho mình.

1. Đăng nhập **ch03 / Ch@123** (cửa hàng thuộc KHO_2). Mở **Đề nghị cấp hàng**, tạo đề nghị DEMO cho CH03 với một sản phẩm bất kỳ (ví dụ SP008, đơn vị Thùng, số lượng 1). Ghi lại mã DN....
2. Đăng nhập **kho2 / Kho2@123**. Mở **Đề nghị cấp hàng**: danh sách **chỉ hiện đề nghị của KHO_2** (đề nghị vừa tạo của CH03 nằm trong danh sách; đề nghị của CH01 bên KHO_TT không hiện). Duyệt đề nghị → **Tạo phiếu xuất kho** → **Duyệt xuất kho**. Tồn kho trừ bên KHO_2.
3. Đăng nhập lại **ch03**, mở phiếu xuất và **Xác nhận nhận hàng**. Tồn CH03 tăng theo số thực nhận.
4. Vẫn tại ch03, mở **Trả hàng**, tạo phiếu trả DEMO cho sản phẩm vừa nhận. Đăng nhập **kho2** để **Duyệt** → **Kho xác nhận đã nhận**: hàng trả được cộng **trở về đúng KHO_2**, không phải KHO_TT.
5. Đăng nhập **admin**, mở **Tổng quan**: dùng bộ lọc kho để chỉ xem số liệu của kho nào.
6. Đối chiếu chứng từ seed sẵn của chuỗi này: đề nghị `DN20261208007` → phiếu xuất `PX20261208006` → phiếu trả `PT20261208004`, tất cả đều gắn KHO_2.

**Điểm cần nói:** `warehouseId` của đề nghị lấy theo kho của cửa hàng; phiếu xuất kế thừa từ đề nghị; phiếu trả kế thừa từ phiếu xuất gốc. Quản lý kho không thể ghi chứng từ vào kho khác nơi mình được gán.

### Bước 13 — Quản trị viên xem kết quả và phân quyền

**Đăng xuất, đăng nhập** admin / Admin@123.

1. Mở **Tổng quan**. Chỉ ra dashboard tổng hợp sau các nghiệp vụ demo.
2. Mở **Báo cáo → Phiếu bán hàng**, tìm đơn DEMO bán tại quầy. Cho thấy đơn đã ghi nhận và đơn đã huỷ được phân biệt.
3. Mở chi tiết đơn bị huỷ để xem lý do và thông tin huỷ.
4. Lọc phiếu bán theo cửa hàng hoặc người bán, nếu cần chỉ cách tra soát.
5. Mở **Tồn kho** và lịch sử để liên hệ các biến động nhập, xuất, nhận, trả và bán với chứng từ vừa demo.

**Kết thúc:** tóm tắt quyền theo vai trò. ADMIN quản trị toàn hệ thống, quản lý kho xử lý nghiệp vụ kho, quản lý cửa hàng yêu cầu/nhận/trả hàng và đối soát cửa hàng, nhân viên tập trung bán hàng và chỉ xem các phiếu do mình tạo.

## 5. Luồng nghiệp vụ để giáo viên dễ theo dõi

~~~text
Quản lý kho nhập hàng
        ↓
Quản lý cửa hàng tạo đề nghị cấp hàng
        ↓
Quản lý kho duyệt → tạo phiếu xuất → duyệt xuất
        ↓
Quản lý cửa hàng xác nhận số thực nhận
        ↓
Quản lý kho xuất bổ sung nếu nhận thiếu
        ↓
Nhân viên lập hoá đơn tại quầy
        ↓
Quản lý cửa hàng đối soát hoặc huỷ đơn có lý do
        ↓
Quản lý cửa hàng tạo phiếu trả → quản lý kho duyệt và nhận hàng
        ↓
ADMIN xem báo cáo và lịch sử tồn kho
~~~

## 6. Tình huống phân quyền ngắn nếu còn thời gian

1. Đăng nhập nv01, thử mở **Tổng quan** hoặc **Nhập kho**. Giao diện chuyển về trang được phép, backend cũng không cấp quyền cho endpoint của các chức năng này.
2. Đăng nhập ch02, mở danh sách đề nghị hoặc tồn kho để so sánh phạm vi CH02 với CH01.
3. Đăng nhập ch01, mở **Bán hàng** để cho thấy quản lý xem các đơn trong cửa hàng. Nhân viên nv01 chỉ thấy đơn do chính mình tạo.
4. Đăng nhập khohang, mở **Tồn kho** và lịch sử giao dịch. Nhân viên cửa hàng chỉ tra số tồn phục vụ bán hàng, không xem lịch sử kho.

## 7. Ghi chú khi demo trực tiếp

- Dùng trình duyệt tại http://localhost:3000/login. Giao diện và API được phục vụ từ cùng server.
- Ghi lại mã DN..., PX..., PT... và BH... khi tạo chứng từ. Mã được sinh tự động nên không cần đoán số ID.
- Ở bước xác nhận thiếu hàng, nhập đúng 1 Thùng thực nhận trên phiếu xuất 2 Thùng. Sau đó phiếu bổ sung sẽ chứa lượng còn thiếu.
- Nếu bộ lọc đang mở khiến phiếu mới không xuất hiện, xoá bộ lọc trạng thái/tìm kiếm hoặc mở danh sách trang đầu.
- Không tạo các chứng từ thử lặp lại trên cùng phiếu nhận thiếu. Mỗi lần tạo phiếu bổ sung, hoàn tất duyệt và xác nhận trước khi thử lại.
- Luồng chính có thể rút gọn bằng cách bỏ bước nhập kho và dùng tồn kho đã có sau seed. Giữ nguyên các bước đề nghị, duyệt, xuất, nhận thiếu và bổ sung để trình bày luồng liên vai trò.

