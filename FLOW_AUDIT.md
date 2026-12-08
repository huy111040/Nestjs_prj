# FLOW_AUDIT — Kiểm toán User Flow & State Transition

**Ngày kiểm tra:** 29/11/2026  
**Ứng dụng được kiểm tra:** NestJS + HTML/CSS/JS, chạy tại localhost  
**Kết luận:** Phân quyền chính khớp giữa giao diện và API trong các trường hợp đã kiểm tra. Rủi ro trọng yếu nằm ở trạng thái hoàn tất yêu cầu cấp hàng, tạo phiếu bổ sung lặp lại, xác nhận hàng trả và các thao tác ghi kho có thể lặp hoặc chạy đồng thời.

## 1. Phạm vi và phương pháp

- Đối chiếu 13 module nghiệp vụ, controller/service/DTO/entity, guards, enum trạng thái và các trang HTML/CSS/JS. Bản đồ endpoint trong docs/architecture.md ghi nhận 65 endpoint, 18 entity và 11 trang.
- Chạy giao diện qua Playwright MCP và kiểm tra network/console/DOM bằng Chrome DevTools MCP.
- Đăng nhập bằng tài khoản mẫu đại diện cho ADMIN, WAREHOUSE_MANAGER, STORE_MANAGER và STORE_STAFF.
- Tại localhost:3000 chỉ thực hiện đăng nhập/đăng xuất, GET và mở biểu mẫu. Các thao tác POST/PATCH được kiểm tra trên database tạm riêng đã seed từ dữ liệu mẫu.
- Không sửa mã dự án. Database tạm và dữ liệu kiểm thử được tạo chỉ để kiểm tra luồng, không dùng database đang phục vụ tại cổng 3000.
- Các kết luận ghi rõ là quan sát live hoặc suy luận từ code. Rủi ro concurrency chưa được tái hiện bằng tải song song.
- Ở lần kiểm tra git status cuối, workspace cũng có các thay đổi ở public/assets/css/main.css, các trang public/*.html, DESIGN_GUIDE.md và các stylesheet components.css/tokens.css. Audit không sửa những tệp đó và giữ nguyên trạng thái. Playwright MCP lưu snapshot/log dưới .playwright-mcp/.

## 2. Kiến trúc và bản đồ endpoint

| Module | Endpoint chính | Quyền backend | Trang hoặc script frontend |
|---|---|---|---|
| Auth | POST /api/auth/login, POST /api/auth/refresh, POST /api/auth/logout, GET /api/auth/profile | Login/refresh public; logout/profile yêu cầu đăng nhập | public/login.html, public/assets/js/pages/login.js, public/assets/js/api.js |
| Users | GET/POST /api/users, GET/PATCH/DELETE /api/users/:id | ADMIN | public/users.html, public/assets/js/pages/users.js |
| Locations, categories, units | CRUD /api/locations, /api/categories, /api/units | Tất cả vai trò đọc; ADMIN ghi | public/catalogs.html, public/assets/js/pages/catalogs.js |
| Products | GET /api/products, GET /api/products/:id, POST/PATCH/DELETE /api/products/:id | Tất cả vai trò đọc; ADMIN ghi | public/products.html, public/assets/js/pages/products.js |
| Inventories | GET /api/inventories, GET /api/inventories/history | Tất cả vai trò xem tồn có scope cửa hàng; lịch sử cho BACK_OFFICE | public/inventories.html, public/assets/js/pages/inventories.js |
| Stock imports | GET /api/stock-imports, GET /api/stock-imports/:id, POST /api/stock-imports | ADMIN, WAREHOUSE_MANAGER | public/stock-imports.html, public/assets/js/pages/stock-imports.js |
| Requisitions | GET/list/detail; POST /api/requisitions; PATCH approve/reject/cancel | Đọc BACK_OFFICE; tạo STORE_MANAGER; duyệt/từ chối ADMIN hoặc WAREHOUSE_MANAGER; huỷ ADMIN hoặc STORE_MANAGER | public/requisitions.html, public/assets/js/pages/requisitions.js |
| Deliveries | GET/list/detail; POST /api/deliveries; PATCH approve/confirm/cancel; POST /api/deliveries/:id/supplement | Đọc BACK_OFFICE; tạo/duyệt/huỷ/bổ sung ADMIN hoặc WAREHOUSE_MANAGER; xác nhận nhận ADMIN hoặc STORE_MANAGER | public/deliveries.html, public/assets/js/pages/deliveries.js |
| Returns | GET/list/detail; POST /api/returns; PATCH approve/reject/confirm/cancel | Đọc BACK_OFFICE; tạo STORE_MANAGER; duyệt/từ chối/nhận ADMIN hoặc WAREHOUSE_MANAGER; huỷ ADMIN hoặc STORE_MANAGER | public/returns.html, public/assets/js/pages/returns.js |
| Sales | GET /api/sales, GET /api/sales/:id, GET /api/sales/sellable-products, GET /api/sales/sellers, POST /api/sales, PATCH /api/sales/:id/cancel | Nhân viên chỉ xem đơn của mình; bán hàng cho STORE_SIDE; danh sách người bán cho BACK_OFFICE; huỷ ADMIN hoặc STORE_MANAGER | public/sales.html, public/assets/js/pages/sales.js |
| Dashboard | GET summary, revenue-by-store, revenue-trend, category-structure, top-products | BACK_OFFICE, dữ liệu STORE_MANAGER được giới hạn cửa hàng | public/dashboard.html, public/assets/js/pages/dashboard.js |

Các entity tồn kho và nghiệp vụ chính gồm User, Location, Product, ProductUnit, Inventory, InventoryTransaction, StockImport, Requisition, Delivery, StockReturn và Sale cùng các entity dòng hàng liên quan. Global ValidationPipe bật whitelist, transform và forbidNonWhitelisted. JwtAuthGuard và RolesGuard được đăng ký toàn cục, với cơ chế từ chối mặc định cho endpoint thiếu metadata quyền.

Không thấy module, endpoint hoặc trang cho kiểm kê điều chỉnh tồn, nhà cung cấp hay chuyển kho tổng quát. Đây là các hạng mục roadmap được ghi trong README.md. Luồng delivery hiện tại là cấp hàng từ kho trung tâm tới cửa hàng.

## 3. Kết quả kiểm thử trực tiếp

### 3.1 Đăng nhập, quyền và trang đích

| Vai trò | Kết quả Playwright | DOM và endpoint quan sát |
|---|---|---|
| ADMIN | Đăng nhập thành công, chuyển tới /dashboard | GET /api/auth/profile và bốn API dashboard trả 200. Menu có Người dùng, Nhập kho, Đề nghị, Phiếu xuất, Trả hàng và Phiếu bán hàng. |
| WAREHOUSE_MANAGER | Đăng nhập thành công, chuyển tới /dashboard | GET /api/stock-imports?page=1&limit=10 trả 200. Bảng hiển thị ba phiếu. Biểu mẫu nhập kho nạp kho KHO_TT và sản phẩm qua /api/locations và /api/products. |
| STORE_MANAGER | Đăng nhập thành công, chuyển tới /dashboard | GET /api/requisitions?page=1&limit=10 trả 200. Danh sách hiển thị ba đề nghị của CH01. Có thao tác tạo đề nghị/trả hàng. |
| STORE_STAFF | Đăng nhập thành công, chuyển thẳng tới /sales | GET /api/sales/sellable-products và /api/sales?page=1&limit=10 trả 200. Danh sách hiển thị hai đơn của nhân viên đang đăng nhập. Biểu mẫu bán hàng chỉ đưa ra năm mặt hàng còn tồn, kèm số lượng. |

STORE_STAFF mở trực tiếp /dashboard được chuyển về /sales?forbidden=1. Gọi trực tiếp GET /api/dashboard/summary và GET /api/stock-imports với session nhân viên trả JSON 403. Đây là đối chiếu live cho thấy backend guard vẫn chặn dù client bỏ qua menu.

Sau logout rồi mở /dashboard, trang chuyển tới /login?next=%2Fdashboard thay vì render trang trắng. Client có retry refresh khi nhận 401 trên request nghiệp vụ và đưa người dùng về login khi refresh thất bại, xem public/assets/js/api.js:49-114 và public/assets/js/auth.js:36-69. Thời hạn token thực tế không được chờ hết trong kiểm thử.

### 3.2 Network, payload và state transition

Các thao tác ghi dưới đây chạy trên database thử nghiệm riêng.

| Bước | Request và payload quan sát | Kết quả |
|---|---|---|
| Nhập kho | POST /api/stock-imports với locationId, note, items | 201. Tạo phiếu và cập nhật tồn qua luồng nghiệp vụ. |
| Tạo đề nghị | POST /api/requisitions với note và items | 201, PENDING. |
| Duyệt đề nghị | PATCH /api/requisitions/8/approve với itemId và approvedQuantity | 200, APPROVED. |
| Tạo phiếu xuất | POST /api/deliveries với requisitionId | 201, PENDING. |
| Duyệt xuất | PATCH /api/deliveries/8/approve | 200, APPROVED. |
| Cửa hàng nhận thiếu | PATCH /api/deliveries/8/confirm với receivedQuantity thấp hơn quantity đã xuất | 200, RECEIVED. Payload per-item được ghi nhận đúng. |
| Tạo bổ sung | POST /api/deliveries/8/supplement | Hai lần gọi từ cùng phiếu cha đều trả 201 và tạo hai phiếu bổ sung riêng. |
| Tạo phiếu trả | POST /api/returns | 201, PENDING. |
| Duyệt phiếu trả | PATCH /api/returns/5/approve khi cửa hàng chưa có đủ tồn | 400 với thông báo tồn kho không đủ. Sau khi cửa hàng được nhận hàng, duyệt trả thành công 200. |
| Kho nhận hàng trả | PATCH /api/returns/5/confirm với body rỗng {} | 200, RECEIVED. Backend ghi receivedQuantity bằng toàn bộ quantity yêu cầu. |
| Bán hàng | POST /api/sales với saleDate và items | 201, RECORDED. |
| Huỷ bán | PATCH /api/sales/7/cancel với reason | 200, CANCELLED. |
| Thêm sản phẩm | POST /api/products với SKU, nhóm, đơn vị cơ bản và units | 201. Sản phẩm xuất hiện ở danh sách sau tìm kiếm. |
| Sửa sản phẩm | PATCH /api/products/:id | 200. Tên sản phẩm cập nhật thành công. |

### 3.3 State hiển thị chưa khớp trạng thái nhận hàng

Trên database thử nghiệm, đề nghị DN20261129008 chuyển thành FULFILLED và giao diện hiển thị “Đã cấp đủ”. Phiếu xuất PX20261129008 cùng đề nghị có số lượng xuất 2, số thực nhận 1 và còn thiếu 1. Đây là luồng live cho thấy trạng thái yêu cầu được đánh dấu hoàn tất trước khi cửa hàng nhận đủ.

### 3.4 Console, DevTools và responsive

- Playwright quan sát POST login 200, profile/dashboard 200, danh sách và chi tiết nghiệp vụ 200. Các payload cho nhập kho, đề nghị, xuất, bán, huỷ bán khớp shape DTO trong các trường hợp đã chạy.
- Chrome DevTools MCP quan sát sau login các request dashboard đều 200 và không có console message. Khi mở login trước khi có session, GET /api/auth/profile trả 401 và trình duyệt ghi thành console error. Login page bắt lỗi này và ở lại form, nên đây là lỗi ồn console có kiểm soát.
- /favicon.ico trả 404 trên login. Không thấy lỗi CORS, 500 hay uncaught page error trong các luồng thành công.
- Với viewport 390×844, login không có horizontal overflow và tôn trọng prefers-reduced-motion. Trên trang nghiệp vụ, Tab có thể chuyển focus tới liên kết sidebar đang ở ngoài màn hình khi drawer đóng, gồm vị trí x = -252. Nút menu không công bố aria-expanded hoặc aria-controls.

## 4. Bảng mức độ nghiêm trọng

| Mức | Số phát hiện | Diễn giải |
|---|---:|---|
| P0 | 0 | Không phát hiện lỗi cho phép truy cập trái phép hoặc phá huỷ toàn bộ dữ liệu trong phạm vi kiểm tra. |
| P1 | 6 | Rủi ro sai lệch tồn kho/trạng thái, luồng không thể phục hồi, tạo phiếu lặp hoặc thao tác đồng thời. |
| P2 | 11 | Ma sát quy trình, mất ngữ cảnh, thiếu điều khiển tiếp cận, hạn chế cấu hình nhiều kho hoặc hạng mục chưa triển khai. |

## 5. Phát hiện chi tiết

### P1-01 — Đề nghị báo “Đã cấp đủ” trước khi cửa hàng xác nhận nhận hàng

**Bằng chứng:** src/modules/deliveries/deliveries.service.ts:238-260 đặt RequisitionStatus.FULFILLED ngay khi duyệt phiếu xuất và trừ tồn kho trung tâm. Delivery vẫn ở APPROVED cho tới khi cửa hàng gọi confirm. public/assets/js/ui.js:85 hiển thị FULFILLED là “Đã cấp đủ”. Kiểm thử live ghi nhận DN20261129008 ở FULFILLED trong khi PX20261129008 chỉ nhận 1/2.

**Ảnh hưởng:** danh sách đề nghị và báo cáo cho rằng yêu cầu hoàn tất dù hàng đang trên đường hoặc thiếu. Trạng thái yêu cầu không thể biểu diễn phần thiếu cần xuất bổ sung.

**To-Be:** giữ đề nghị ở trạng thái đang giao cho tới khi cửa hàng xác nhận. Chuyển sang hoàn tất khi tổng nhận thực tế và các phiếu bổ sung đáp ứng lượng đã duyệt. Dùng trạng thái riêng cho đang vận chuyển và nhận thiếu.

### P1-02 — Một phiếu nhận thiếu có thể tạo vô hạn phiếu bổ sung trùng

**Bằng chứng:** src/modules/deliveries/deliveries.service.ts:356-418 tính phần thiếu từ phiếu gốc và không kiểm tra phiếu con đã tồn tại. public/assets/js/pages/deliveries.js:63-68 tiếp tục hiện nút Tạo phiếu bổ sung khi phiếu gốc vẫn có receivedQuantity thấp hơn quantity. Live test tạo hai phiếu con liên tiếp từ PX20261129008. Cả hai POST /api/deliveries/8/supplement trả 201. Sau lần đầu, nút vẫn hiện.

**Ảnh hưởng:** xử lý yêu cầu lặp hoặc nhấn nhiều lần tạo nhiều phiếu xuất cho cùng một phần thiếu. Khi duyệt, mỗi phiếu con có thể trừ tồn kho trung tâm thêm lần nữa.

**To-Be:** backend kiểm tra phần thiếu luỹ kế và phiếu con đang mở/đã hoàn tất trong cùng transaction. Thêm idempotency key cho thao tác tạo. UI cập nhật trạng thái thiếu và ẩn/khóa CTA khi phần thiếu đã được giao bổ sung.

### P1-03 — Xác nhận phiếu trả luôn cộng tồn theo số lượng yêu cầu

**Bằng chứng:** public/assets/js/pages/returns.js:73 gọi PATCH /api/returns/:id/confirm với body {} và không có giao diện nhập số thực nhận từng dòng. src/modules/returns/returns.service.ts:251-289 mặc định receivedQuantity bằng item.quantity khi DTO thiếu dòng xác nhận. Live test gửi body {} và response lưu receivedQuantity bằng quantity đầy đủ.

**Ảnh hưởng:** kho không thể ghi nhận hàng trả thiếu, hỏng hoặc chỉ nhận một phần. Số tồn kho kho và sổ giao dịch có thể tăng nhiều hơn hàng thực tế.

**To-Be:** thêm trường thực nhận và ghi chú cho từng dòng như luồng confirm delivery. DTO yêu cầu chính xác một số lượng 0..quantity cho từng dòng. Chỉ cộng tồn theo số lượng thực nhận.

### P1-04 — Huỷ phiếu xuất chính làm đề nghị mắc ở DELIVERY_CREATED

**Bằng chứng:** tạo phiếu xuất yêu cầu đề nghị APPROVED tại src/modules/deliveries/deliveries.service.ts:145-155 và đổi đề nghị sang DELIVERY_CREATED sau khi tạo phiếu tại dòng 205-218. Huỷ phiếu tại dòng 421-434 chỉ đổi Delivery thành CANCELLED. Không có chuyển trạng thái Requisition trở lại APPROVED hoặc endpoint tạo lại từ delivery đã huỷ.

**Ảnh hưởng:** sau khi huỷ phiếu xuất chính còn chờ duyệt, đề nghị không thể tạo phiếu xuất mới. API sẽ từ chối vì đề nghị không còn APPROVED và giao diện không còn CTA tạo phiếu.

**To-Be:** trong transaction huỷ phiếu chính đang PENDING, đưa đề nghị về APPROVED nếu chưa có giao dịch tồn kho. Hiển thị CTA tạo phiếu mới trên chính chi tiết đề nghị. Giữ lịch sử phiếu đã huỷ.

### P1-05 — Nút ghi không khoá trong thời gian request đang chạy

**Bằng chứng:** các submit handler gọi POST/PATCH nhưng không disable nút hoặc thể hiện trạng thái đang lưu tại public/assets/js/pages/stock-imports.js:80-100, requisitions.js:130-136, returns.js:76-84, deliveries.js:95-103, sales.js:219-257 và products.js:154-205. Login có disabled/spinner tại login.js:34-50.

**Ảnh hưởng:** khi API chậm, nhấn lặp có thể tạo phiếu hoặc ghi sổ lặp. Nguy cơ cao hơn ở nhập kho, bán hàng và phiếu bổ sung do endpoint tạo chưa có idempotency.

**To-Be:** mỗi form có trạng thái idle/submitting/success/error. Khoá tất cả nút submit khi request bắt đầu, hiển thị “Đang lưu…”, chỉ mở lại sau khi response xong. Kết hợp idempotency phía server cho nghiệp vụ tồn kho.

### P1-06 — Cập nhật tồn kho và chuyển trạng thái có rủi ro race condition

**Bằng chứng:** delivery/return/sale kiểm tra status trước transaction rồi cập nhật status bằng manager.update không có điều kiện phiên bản, ví dụ deliveries.service.ts:226-263, returns.service.ts:181-211, sales.service.ts:287-335. inventories.service.ts:149-177 đọc tồn hiện tại, cộng/trừ trong JavaScript rồi save giá trị mới.

**Ảnh hưởng:** hai request đồng thời có thể cùng vượt qua điều kiện trạng thái và cùng ghi ledger. Cập nhật tồn có thể ghi đè hoặc trừ/cộng hai lần. Đây là rủi ro suy luận từ code, chưa được tái hiện bằng concurrency test.

**To-Be:** dùng row lock cho inventory và phiếu trước khi kiểm tra trạng thái; hoặc cập nhật có điều kiện theo status/version và kiểm tra affected rows. Đảm bảo một chuyển trạng thái chỉ áp dụng một lần.

### P2-01 — Giao diện không hỗ trợ duyệt giảm số lượng như DTO

**Bằng chứng:** backend DTO cho phép approvedQuantity theo từng dòng tại src/modules/requisitions/dto/approve-requisition.dto.ts:16-24. Frontend public/assets/js/pages/requisitions.js:103-107 luôn gửi quantity yêu cầu ban đầu và không có ô điều chỉnh trên modal duyệt.

**Ảnh hưởng:** khi kho chỉ có một phần hàng, người duyệt không thể duyệt số thực có thể cấp. Họ phải từ chối cả đề nghị hoặc xử lý ngoài hệ thống.

**To-Be:** cho phép điều chỉnh lượng duyệt từng dòng, hiển thị tổng theo ĐVT cơ bản và tồn kho khả dụng trước khi PATCH /api/requisitions/:id/approve.

### P2-02 — API cho phép duyệt tất cả các dòng bằng 0

**Bằng chứng:** DTO chỉ ràng buộc Min(0). requisitions.service.ts:184-205 vẫn chuyển phiếu sang APPROVED khi tất cả approvedQuantity bằng 0. deliveries.service.ts:181-195 loại dòng 0 và từ chối tạo phiếu nếu không còn dòng dương.

**Ảnh hưởng:** đề nghị mắc ở APPROVED, không thể tạo delivery và cũng không thể từ chối/huỷ vì các action này chỉ cho phép PENDING.

**To-Be:** yêu cầu tổng lượng được duyệt > 0 hoặc cung cấp một chuyển trạng thái rõ ràng sang REJECTED/CANCELLED khi không duyệt dòng nào.

### P2-03 — Bộ lọc, tìm kiếm và trang hiện tại không nằm trong URL

**Bằng chứng:** trang lưu state trong biến cục bộ như page=1 và đọc trực tiếp từ controls, ví dụ public/assets/js/pages/sales.js:334-348 và public/assets/js/pages/requisitions.js:155-156. Các HTML filters không gắn query string. Nhiều mutation reload danh sách nhưng giữ page/search hiện tại.

**Ảnh hưởng:** reload hoặc mở lại trang làm mất ngữ cảnh. Bản ghi mới có thể không xuất hiện nếu người dùng còn ở trang sau hoặc bộ lọc hiện tại loại bản ghi đó.

**To-Be:** đồng bộ search/status/store/seller/date/page vào query string. Sau tạo mới đưa về trang 1, giữ các bộ lọc hợp lệ và làm nổi bật dòng mới. Sau duyệt/hủy giữ bộ lọc nhưng thông báo rõ nếu bản ghi rời khỏi kết quả.

### P2-04 — Phản hồi lấy đơn vị tính có thể ghi đè lựa chọn sản phẩm mới

**Bằng chứng:** stock-imports.js:117-125, requisitions.js:148-152, returns.js:92 và sales.js gọi GET /products/:id rồi thay option đơn vị khi response hoàn tất. Không có request id hoặc kiểm tra productId hiện tại trước khi thay select.

**Ảnh hưởng:** đổi nhanh sản phẩm có thể để đơn vị của response cũ nằm dưới sản phẩm mới và gửi payload không khớp.

**To-Be:** huỷ request cũ hoặc chỉ cập nhật select nếu productId của response vẫn là lựa chọn hiện tại. Hiển thị loading/disabled cho select ĐVT.

### P2-05 — Nhập kho cộng tồn ngay khi submit, không có màn hình rà soát tác động

**Bằng chứng:** stock-imports.js:80-100 gọi POST trực tiếp từ submit. Khác với duyệt xuất, form không có confirmDialog xem trước lượng quy đổi và tồn mới.

**Ảnh hưởng:** nhập nhầm kho, SKU, ĐVT hoặc số lượng sẽ ghi phiếu và tăng tồn ngay. Không thấy endpoint huỷ/đảo phiếu nhập.

**To-Be:** hiển thị tổng lượng sau quy đổi, kho đích và ảnh hưởng tồn trước khi ghi. Yêu cầu xác nhận lần cuối. Chỉ khóa nút và gửi một request sau xác nhận.

### P2-06 — Trạng thái sidebar trên màn hình nhỏ không hỗ trợ bàn phím tốt

**Bằng chứng:** public/assets/css/main.css:2054-2065 đưa sidebar ra ngoài màn hình dưới breakpoint 1024px. public/assets/js/layout.js:224,280-321 không đặt aria-expanded/aria-controls cho nút mở menu và không có xử lý Escape/focus restoration. DevTools/Playwright tại viewport 390×844 cho thấy Tab đi từ nút menu tới liên kết sidebar tại x=-252 trong khi drawer đóng.

**Ảnh hưởng:** focus keyboard có thể nằm trên liên kết không nhìn thấy. Người dùng screen reader không biết menu đang mở hay đóng.

**To-Be:** đặt inert hoặc aria-hidden cho sidebar khi đóng, đồng bộ aria-expanded và aria-controls. Escape đóng drawer, focus trả về nút mở menu. Giữ focus bên trong drawer khi đang mở.

### P2-07 — Nhiều filter và dòng biểu mẫu chưa có label truy cập được

**Bằng chứng:** ô tìm kiếm/filter chủ yếu dựa vào placeholder hoặc text option, ví dụ public/stock-imports.html:37, requisitions.html:38-40 và sales.html:38-57. Các label của dòng động không gắn for/id, ví dụ stock-imports.js:108, requisitions.js:142, returns.js:89 và sales.js:274. Nút bỏ dòng dùng icon/title mà không có aria-label ổn định. Nhiều modal shell thiếu aria-labelledby; ví dụ deliveries.html:65-79 và ui.js:203-247.

**Ảnh hưởng:** tên trường hoặc dialog có thể không được đọc đúng bằng assistive technology. Không có skip link tới main trên các trang nghiệp vụ.

**To-Be:** gắn label và id cho mọi control, đặt aria-label cụ thể cho nút bỏ dòng, liên kết modal với title/description, thêm skip link. Giữ focus-visible, responsive table và prefers-reduced-motion hiện có.

### P2-08 — Từ chối phiếu dùng prompt hệ thống thay vì trường nhập có ngữ cảnh

**Bằng chứng:** requisitions.js:110-113 và returns.js:72 dùng window.prompt. Lý do được điền sẵn; kiểm tra hợp lệ chỉ xảy ra sau khi gửi.

**Ảnh hưởng:** prompt không giữ ngữ cảnh phiếu và không phù hợp với form lỗi inline/keyboard của hệ thống.

**To-Be:** dùng modal có mã phiếu, trạng thái hiện tại, textarea bắt buộc, giới hạn ký tự và lỗi inline. Giữ lại lý do khi API trả lỗi.

### P2-09 — Phân công nhiều kho chưa được áp dụng nhất quán — ĐÃ XỬ LÝ (multi-warehouse)

**Bằng chứng:** UsersService cho phép gán locationId cho WAREHOUSE_MANAGER, nhưng stock-imports.service.ts:94-105 chỉ kiểm tra location là warehouse; deliveries.service.ts:170-178 chọn kho active đầu tiên.

**Ảnh hưởng:** nếu hệ thống thêm hơn một kho, quản lý kho có thể ghi vào kho khác nơi được phân công. Với giả định hiện tại chỉ có một kho trung tâm, đây chưa phải lỗi live.

**To-Be:** hoặc giới hạn rõ hệ thống chỉ có một kho trung tâm, hoặc bắt buộc scope mọi thao tác theo user.locationId.

**Đã xử lý:** theo `docs/ke-hoach-trien-khai-da-kho.md` (phương án B). Hệ thống nay có 2 kho (`KHO_TT`, `KHO_2`); helper `buildWarehouseScope(user, requestedWarehouseId?)` scope mọi danh sách theo kho của người dùng; `warehouseId` chứng từ lấy từ đề nghị nguồn / phiếu xuất gốc, không còn mẫu "chọn kho active đầu tiên"; quản lý kho bắt buộc có `locationId`; cửa hàng không được tự ý chỉ định kho ngoài kho được gán. Chi tiết trong `docs/tong-hop-chuc-nang.md` §5 và migration `1796726700000-MultiWarehouse.ts`.

### P2-10 — Khởi động có thể tự thay đổi schema — ĐÃ XỬ LÝ

**Bằng chứng:** src/app.module.ts:59 và src/database/data-source.ts bật synchronize: true.

**Ảnh hưởng:** cấu hình này phù hợp môi trường phát triển nhưng có thể tự đổi schema khi chạy production.

**To-Be:** chuyển production sang migration có kiểm soát trước khi phát hành thật, như roadmap README.md đã ghi.

**Đã xử lý:** `synchronize: false` đã được bật trong cả `src/app.module.ts` và `src/database/data-source.ts`. Schema nay quản lý bằng migration TypeORM có kiểm soát (hiện có `1796651303038-Baseline.ts` và `1796726700000-MultiWarehouse.ts`), chạy qua `npm run migration:run`.

### P2-11 — Hoàn tất action đóng chi tiết và mất vị trí làm việc

**Bằng chứng:** sau mutation, các handler thành công thường toast, đóng modal chi tiết rồi tải lại danh sách, ví dụ public/assets/js/pages/deliveries.js:77, returns.js:71-74 và sales.js:211-215. Sau khi duyệt đề nghị, muốn tạo phiếu xuất người dùng cần tìm và mở lại phiếu.

**Ảnh hưởng:** người xử lý mất chi tiết vừa xem và phải tìm phiếu lại để đi tiếp. Nếu đang ở trang sau hoặc đang lọc, hành động kế tiếp còn khó tìm hơn.

**To-Be:** cập nhật badge/chi tiết ngay tại chỗ, hiển thị CTA bước kế tiếp theo role và lưu liên kết/mã phiếu vào URL.

### Ngoài phạm vi tính năng đang có

Nhà cung cấp, kiểm kê điều chỉnh tồn và chuyển kho tổng quát chưa có module/API/UI. Nếu đây là nghiệp vụ bắt buộc trong đợt triển khai, cần xác định actor, phê duyệt và ledger riêng trước khi coi audit luồng kho là hoàn tất.

## 6. Luồng To-Be đề xuất

### 6.1 Đề nghị cấp hàng, xuất kho và nhận thực tế

Giữ bước duyệt riêng của kho. Sau mỗi bước, cập nhật trạng thái trên cùng ngữ cảnh phiếu và dẫn thẳng tới bước kế tiếp.

~~~mermaid
flowchart TD
  A["STORE_MANAGER<br/>Tạo đề nghị<br/>POST /api/requisitions"] --> B["PENDING<br/>Hiện mã phiếu, dòng hàng, bộ lọc đang dùng"]
  B --> C{"ADMIN hoặc WAREHOUSE_MANAGER<br/>duyệt theo lượng khả dụng?"}
  C -->|"Có lượng duyệt > 0"| D["APPROVED<br/>PATCH /api/requisitions/:id/approve"]
  C -->|"Từ chối"| E["REJECTED<br/>PATCH /api/requisitions/:id/reject<br/>Nhập lý do trong modal"]
  B -->|"Huỷ khi còn PENDING"| F["CANCELLED<br/>PATCH /api/requisitions/:id/cancel"]
  D --> G["Tạo phiếu xuất chính<br/>POST /api/deliveries<br/>Hiện CTA trong chi tiết"]
  G --> H{"WAREHOUSE_MANAGER<br/>duyệt hoặc huỷ?"}
  H -->|"Duyệt, trừ tồn trung tâm"| I["IN_TRANSIT<br/>PATCH /api/deliveries/:id/approve<br/>Khoá submit và ghi ledger một lần"]
  H -->|"Huỷ khi chưa trừ tồn"| J["Delivery CANCELLED<br/>Đưa đề nghị về APPROVED<br/>Cho phép tạo phiếu chính mới"]
  I --> K["STORE_MANAGER nhập thực nhận từng dòng<br/>PATCH /api/deliveries/:id/confirm"]
  K --> L{"Đã nhận đủ lượng được duyệt?"}
  L -->|"Đủ"| M["FULFILLED<br/>Cập nhật cả delivery và requisition"]
  L -->|"Thiếu"| N["PARTIALLY_FULFILLED<br/>Ghi nhận thiếu/hỏng và tồn cửa hàng thực nhận"]
  N --> O{"Đã có phiếu bổ sung đang mở?"}
  O -->|"Chưa"| P["POST /api/deliveries/:id/supplement<br/>Idempotency và kiểm tra thiếu luỹ kế"]
  O -->|"Có"| Q["Hiện mã phiếu bổ sung đang xử lý"]
  P --> R["Duyệt và xác nhận phiếu bổ sung<br/>Cập nhật lượng nhận luỹ kế"]
  R --> L
~~~

### 6.2 Máy trạng thái đề nghị/giao hàng

DELIVERY_CREATED tiếp tục là trạng thái yêu cầu sau khi tạo phiếu chính. Trạng thái FULFILLED nên phản ánh đủ hàng đã được cửa hàng nhận, không chỉ việc kho đã xuất khỏi kho.

~~~mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> APPROVED: PATCH /api/requisitions/:id/approve, tổng lượng duyệt > 0
  PENDING --> REJECTED: PATCH /api/requisitions/:id/reject, có lý do
  PENDING --> CANCELLED: PATCH /api/requisitions/:id/cancel
  APPROVED --> DELIVERY_CREATED: POST /api/deliveries
  DELIVERY_CREATED --> APPROVED: PATCH /api/deliveries/:id/cancel, phiếu chính chưa xuất
  DELIVERY_CREATED --> IN_TRANSIT: PATCH /api/deliveries/:id/approve, trừ tồn kho trung tâm
  IN_TRANSIT --> FULFILLED: PATCH /api/deliveries/:id/confirm, nhận đủ
  IN_TRANSIT --> PARTIALLY_FULFILLED: PATCH /api/deliveries/:id/confirm, nhận thiếu
  PARTIALLY_FULFILLED --> SUPPLEMENT_PENDING: POST /api/deliveries/:id/supplement, chưa có phiếu con đang mở
  SUPPLEMENT_PENDING --> FULFILLED: nhận đủ phần bổ sung
~~~

### 6.3 Phiếu trả và bán hàng

~~~mermaid
flowchart LR
  A["STORE_MANAGER tạo phiếu trả<br/>POST /api/returns"] --> B["PENDING"]
  B -->|"Kho duyệt, trừ tồn cửa hàng"| C["APPROVED<br/>PATCH /api/returns/:id/approve"]
  C --> D["WAREHOUSE_MANAGER nhập số thực nhận từng dòng<br/>PATCH /api/returns/:id/confirm"]
  D --> E["RECEIVED<br/>Chỉ cộng tồn kho theo số thực nhận"]
  C -->|"Từ chối"| F["REJECTED<br/>PATCH /api/returns/:id/reject"]

  G["STORE_STAFF hoặc STORE_MANAGER<br/>GET /api/sales/sellable-products"] --> H["Chọn SKU, ĐVT, số lượng còn khả dụng"]
  H --> I["Lưu đơn<br/>POST /api/sales<br/>RECORDED, snapshot giá, trừ tồn"]
  I --> J["Danh sách cập nhật, mở chi tiết đơn mới"]
  J --> K["ADMIN hoặc STORE_MANAGER nhập lý do và xác nhận"]
  K --> L["PATCH /api/sales/:id/cancel<br/>CANCELLED, hoàn tồn, lưu audit"]
~~~

### 6.4 Cập nhật UI và API sau mỗi mutation

1. Tại submit chuyển form sang submitting, vô hiệu hoá nút và hiển thị trạng thái tiến trình.
2. Frontend kiểm tra inline, focus trường lỗi đầu tiên và giữ dữ liệu khi API trả 4xx.
3. API ghi state, tồn và InventoryTransaction trong cùng transaction. Dùng idempotency key và kiểm soát phiên bản cho thao tác có thể retry.
4. Thành công giữ người dùng ở nghiệp vụ hiện tại, cập nhật bản ghi và badge trạng thái, đưa mã phiếu vào URL hoặc liên kết chi tiết.
5. Tìm kiếm/bộ lọc/phân trang có thể chia sẻ và phục hồi qua query string.
6. Toast và trạng thái loading tiếp cận được bằng keyboard/screen reader. Modal có tiêu đề được liên kết, focus rõ và đóng bằng Escape.

## 7. Phương án UX

| Phương án | Mô tả | Đánh giá |
|---|---|---|
| A. Mở rộng luồng nhiều trang hiện tại | Giữ từng trang theo vai trò, thêm deep link bằng mã phiếu, CTA bước kế tiếp, URL state và cập nhật mutation tại chỗ. | Ít thay đổi kiến trúc, giữ quyền xử lý riêng của kho/cửa hàng. Đề xuất cho vòng khắc phục đầu tiên. |
| B. Màn hình điều phối liên tục | Một workspace gom yêu cầu, delivery, nhận hàng và thiếu hàng thành timeline có hàng đợi theo vai trò. | Context tốt hơn cho vận hành nhưng cần thay đổi lớn hơn ở điều hướng, truy vấn và phân quyền UI. |

Ưu tiên phương án A trước. Các vấn đề P1 về state machine, xác nhận số lượng, idempotency và khóa submit cần được xử lý trước khi dùng với tồn kho thực. Chưa có thay đổi sản phẩm nào được thực hiện trong audit này.
