# PHƯƠNG ÁN PHÁT TRIỂN TÍNH NĂNG

## MỤC LỤC

- [1. Mục đích, phạm vi và phương pháp nghiên cứu](#1-mục-đích-phạm-vi-và-phương-pháp-nghiên-cứu)
- [2. Hiện trạng hệ thống: cái gì đã có, cái gì còn thiếu](#2-hiện-trạng-hệ-thống-cái-gì-đã-có-cái-gì-còn-thiếu)
- [3. Nợ kỹ thuật phải trả trước khi thêm tính năng](#3-nợ-kỹ-thuật-phải-trả-trước-khi-thêm-tính-năng)
- [4. Nhóm A — Tính năng nghiệp vụ kho và tạp hoá](#4-nhóm-a--tính-năng-nghiệp-vụ-kho-và-tạp-hoá)
- [5. Nhóm B — Bán hàng và vận hành quầy](#5-nhóm-b--bán-hàng-và-vận-hành-quầy)
- [6. Nhóm C — Hạ tầng kỹ thuật và chất lượng](#6-nhóm-c--hạ-tầng-kỹ-thuật-và-chất-lượng)
- [7. Ma trận ưu tiên và lộ trình triển khai](#7-ma-trận-ưu-tiên-và-lộ-trình-triển-khai)
- [8. Khuyến nghị đưa nội dung vào báo cáo đồ án](#8-khuyến-nghị-đưa-nội-dung-vào-báo-cáo-đồ-án)
- [9. Kết luận](#9-kết-luận)
- [10. Phụ lục — Bảng đối chiếu căn cứ mã nguồn](#10-phụ-lục--bảng-đối-chiếu-căn-cứ-mã-nguồn)

---

## 1. Mục đích, phạm vi và phương pháp nghiên cứu

### 1.1. Câu hỏi nghiên cứu

Tài liệu này trả lời bốn câu hỏi:

1. Với hiện trạng mã nguồn hiện tại, **hệ thống còn có thể phát triển thêm những tính năng nào**?
2. Trong số đó, **tính năng nào thực sự phù hợp với nghiệp vụ kho và chuỗi cửa hàng tạp hoá** (không phải tính năng chung chung)?
3. **Thứ tự triển khai** nào là hợp lý, biết rằng một số tính năng chỉ có giá trị khi nền dữ liệu bên dưới đã đúng?
4. Với mỗi tính năng, **phương án kỹ thuật cụ thể** là gì: bảng dữ liệu nào thêm, endpoint nào thêm, luồng trạng thái ra sao, ảnh hưởng những file nào?

### 1.2. Phương pháp nghiên cứu

Nội dung tài liệu **không dựa trên giả định** mà dựa trên việc đọc trực tiếp mã nguồn đang chạy:

| Bước | Nội dung | Căn cứ |
|---|---|---|
| 1 | Khảo sát toàn bộ tầng backend: 143 file TypeScript, 13 module, 18 entity, 65 endpoint | `src/modules/*/`, `src/entities/*` |
| 2 | Khảo sát tầng giao diện: 11 trang HTML, 11 file JS trang, thư viện vendor | `public/` |
| 3 | Đối chiếu với 4 tài liệu hiện có của dự án | `docs/architecture.md`, `docs/erd.md`, `docs/use-case.md`, `docs/demo.md` |
| 4 | Đối chiếu với mục "Ngoài phạm vi" của Chương 2 và mục Roadmap của README | Chương 2 mục 2.1.3; `README.md` mục Roadmap |
| 5 | Truy vết từng khoảng trống về đúng dòng mã nguồn, ghi lại `file:dòng` | Xem Phụ lục mục 10 |
| 6 | Kiểm chứng chéo: mỗi phát hiện được đối chiếu độc lập hai lần trước khi đưa vào tài liệu | — |

Một nguyên tắc được áp dụng xuyên suốt: **chỉ nêu khoảng trống khi đã chỉ ra được dòng mã cụ thể đang gây ra nó**. Nhờ vậy, mọi đề xuất trong tài liệu đều có thể kiểm chứng lại bằng cách mở file tương ứng.

### 1.3. Số liệu nền của hệ thống hiện tại

| Hạng mục | Số lượng | Ghi chú |
|---|---|---|
| File backend TypeScript | 143 | trong `src/` |
| Module nghiệp vụ | 13 | auth, users, locations, categories, units, products, inventories, stock-imports, requisitions, deliveries, returns, sales, dashboard |
| Entity / bảng dữ liệu | 18 | 6 danh mục, 2 tồn kho, 10 chứng từ |
| Endpoint REST | 65 | tiền tố chung `/api` |
| Enum nghiệp vụ | 8 | Role, LocationType, 4 trạng thái chứng từ, ReturnReason, InventoryTransactionType |
| Trang giao diện | 11 | HTML + ES Module, không có bước build |
| Vai trò người dùng | 4 | ADMIN, WAREHOUSE_MANAGER, STORE_MANAGER, STORE_STAFF |
| Địa điểm | 2 kho + 3 cửa hàng | bảng `locations`, phân biệt bằng cột `type`; chi tiết xem `docs/tong-hop-chuc-nang.md` |
| File kiểm thử hiện có | **2** | chỉ cho hai hàm tiện ích, **0 test cho 13 service** |

### 1.4. Quy ước mã trong tài liệu

| Tiền tố | Ý nghĩa | Ví dụ |
|---|---|---|
| **T** | Nợ kỹ thuật — không phải tính năng mới, nhưng phải sửa trước | T1 = lỗi mất tồn kho ở luồng trả hàng |
| **A** | Tính năng nghiệp vụ **kho và tạp hoá** — trọng tâm của tài liệu | A1 = kiểm kê kho |
| **B** | Tính năng bán hàng và vận hành quầy | B1 = in hoá đơn |
| **C** | Tính năng hạ tầng kỹ thuật và chất lượng | C1 = chuyển sang migration |
| **F** | Tham chiếu yêu cầu chức năng đã có ở Chương 2 | F05 = nhập kho |

Công sức được tính bằng **người-ngày** cho một người đã quen codebase, **chỉ là ước lượng để xếp hạng ưu tiên**, không phải cam kết tiến độ.

Giá trị được chấm theo thang 1–5, trong đó 5 là "khách hàng/người dùng cuối nhìn thấy rõ và dùng hàng ngày", 1 là "chỉ có giá trị kỹ thuật nội bộ".

---

## 2. Hiện trạng hệ thống: cái gì đã có, cái gì còn thiếu

### 2.1. Năng lực đã có

Hệ thống hiện đã khép kín được **chuỗi nghiệp vụ cốt lõi** của một chuỗi tạp hoá: nhập hàng vào kho trung tâm, cửa hàng xin cấp hàng, kho xuất hàng, cửa hàng nhận hàng, cửa hàng trả hàng hỏng, cửa hàng bán hàng tại quầy.

| Mã | Năng lực | Trạng thái | Nơi hiện thực |
|---|---|---|---|
| F01 | Đăng nhập, refresh token, đăng xuất, hồ sơ | Hoàn chỉnh | `auth.service.ts`, `auth.controller.ts` |
| F02 | Quản lý tài khoản, gán vai trò và cửa hàng | Hoàn chỉnh | `users.service.ts` |
| F03 | Danh mục kho / cửa hàng | Hoàn chỉnh | `locations.service.ts` |
| F04 | Nhóm hàng, đơn vị tính, sản phẩm, quy đổi ĐVT, giá theo ĐVT | Hoàn chỉnh | `products.service.ts` |
| F05 | Nhập kho (cộng tồn ngay khi lập phiếu) | **Có, nhưng thiếu duyệt** | `stock-imports.service.ts` |
| F06 | Đề nghị cấp hàng, duyệt / từ chối / huỷ | Hoàn chỉnh | `requisitions.service.ts` |
| F07 | Phiếu xuất kho, duyệt, huỷ, xuất bổ sung | Hoàn chỉnh | `deliveries.service.ts` |
| F08 | Xác nhận số thực nhận, cộng tồn theo số thực nhận | Hoàn chỉnh | `deliveries.service.ts` |
| F09 | Trả hàng, duyệt, xác nhận kho nhận | **Có, nhưng sai lệch tồn** | `returns.service.ts` (xem T1) |
| F10 | Bán hàng tại quầy, snapshot giá, trừ tồn | Hoàn chỉnh | `sales.service.ts` |
| F11 | Huỷ phiếu bán có lý do, hoàn tồn, dấu vết kiểm toán | Hoàn chỉnh | `sales.service.ts` |
| F12 | Xem tồn kho và lịch sử giao dịch (thẻ kho) | Hoàn chỉnh | `inventories.service.ts` |
| F13 | Dashboard: doanh thu, xu hướng, cơ cấu nhóm hàng, top sản phẩm | Hoàn chỉnh | `dashboard.service.ts` |
| F14 | Giao diện theo vai trò, tìm kiếm, lọc, phân trang | Hoàn chỉnh | `public/assets/js/layout.js` |

### 2.2. Những gì dự án đã tuyên bố để ngoài phạm vi

Ở mục 2.1.3 của Chương 2 và mục Roadmap của README, dự án đã tự xác định rõ các mảng **chưa làm**. Đây chính là nguyên liệu của tài liệu này.

| Mảng để ngoài phạm vi | Được nêu ở đâu |
|---|---|
| Quản lý nhà cung cấp, công nợ, hoá đơn điện tử với cơ quan thuế | Chương 2, mục 2.1.3 |
| Kết nối máy in hoá đơn, máy quét mã vạch, thanh toán trực tuyến | Chương 2, mục 2.1.3 |
| Quản lý lô hàng và hạn sử dụng theo từng lô | Chương 2, mục 2.1.3 |
| Quản lý ca làm việc và chấm công nhân viên | Chương 2, mục 2.1.3 |
| Kiểm kê kho và điều chỉnh tồn kho có ghi lý do | `README.md` mục Roadmap |
| Báo cáo doanh thu chi tiết, xuất Excel/PDF, đối soát theo ca | `README.md` mục Roadmap |
| Chuyển từ `synchronize: true` sang migration | `README.md` mục Roadmap |

Như vậy danh sách mục tiêu đã có sẵn. Cái còn thiếu là: **thiết kế cụ thể, thứ tự hợp lý, và các lỗi nền phải sửa trước**.

### 2.3. Bốn khoảng trống lớn nhất

Khảo sát mã nguồn cho thấy ngoài các mảng cố ý bỏ ra, hệ thống còn bốn khoảng trống mà chính bộ tài liệu hiện tại chưa nhìn thấy:

**(1) Không có giá vốn ở bất kỳ đâu.** Bảng `stock_import_items` chỉ có `quantity`, `baseQuantity`, `unitId`, `productId` — **không có cột giá nhập**. Bảng `delivery_items` cũng không có giá. Bảng `sale_items` có `unitPrice` nhưng đó là giá **bán**, snapshot từ `product_units.price`. Hệ quả: hệ thống biết doanh thu nhưng **không thể biết lãi**, vì không có bất kỳ con số nào về giá nhập.

**(2) Không có bảng tồn kho theo lô.** Bảng `inventories` chỉ giữ `quantity` (số tồn tại một địa điểm cho một sản phẩm). Không có lô, không có hạn sử dụng, không biết hàng nào nhập trước, hàng nào nhập sau. Với tạp hoá — mặt hàng có hạn dùng rất nhiều — đây là giới hạn nghiêm trọng.

**(3) Không có phiếu kiểm kê.** Mọi thay đổi tồn kho đều bắt nguồn từ một chứng từ: nhập kho, xuất kho, trả hàng, bán hàng. Không có cách nào **điều chỉnh tồn** cho khớp thực tế (hàng mất, hàng hỏng không phát hiện, sai sót kiểm đếm). Lưu ý: enum `InventoryTransactionType` chỉ có 6 giá trị và **không có giá trị nào cho điều chỉnh**.

**(4) Không có báo cáo/biểu đồ thực sự.** Endpoint `GET /dashboard/revenue-trend` đã được viết đầy đủ ở backend nhưng **giao diện không hề gọi**. Thứ mà giao diện gọi "biểu đồ" thực chất chỉ là thanh tiến trình CSS (`<div class="erp-progress">`). Không có xuất file, không có in.

Bốn khoảng trống này định hình toàn bộ thứ tự ưu tiên ở các phần sau: **(1)** và **(2)** là điều kiện để nhóm A có nghĩa; **(3)** là tính năng giá trị cao nhất được xếp hạng; **(4)** rẻ nhất để làm.

---

## 3. Nợ kỹ thuật phải trả trước khi thêm tính năng

### 3.1. Vì sao phải sửa trước, không phải sau

Có một lập luận kỹ thuật đơn giản: **tính năng mới dựa trên dữ liệu tồn kho và doanh thu, mà hai nguồn dữ liệu đó hiện chưa đáng tin tuyệt đối.** Nếu đưa báo cáo lãi lỗ lên trên một sổ tồn kho có thể mất hàng, thì báo cáo đó chỉ có hình thức đẹp còn con số thì sai. Điều này còn tệ hơn là chưa có báo cáo, vì người dùng sẽ tin vào con số sai.

Vì vậy nhóm T được đặt **trước** nhóm A trong lộ trình. Dưới đây là 10 vấn đề đã xác định, tất cả đều có căn cứ dòng mã.

### 3.2. Bảng tổng hợp nợ kỹ thuật

| Mã | Vấn đề | Mức độ | Công sức |
|---|---|---|---|
| T1 | Luồng trả hàng làm **mất tồn kho** khi kho nhận thiếu | **Nghiêm trọng** | 2 ngày |
| T2 | `adjustStock` đọc–rồi–ghi, không khoá hàng → bán vượt tồn | **Nghiêm trọng** | 1,5 ngày |
| T3 | Kiểm tra trạng thái trước khi mở transaction → duyệt hai lần | **Nghiêm trọng** | 2 ngày |
| T4 | Sinh mã chứng từ `count+1` không có retry → trùng mã, mất phiếu | Cao | 2 ngày |
| T5 | Huỷ phiếu xuất làm **chết vĩnh viễn** đề nghị cấp hàng | Cao | 0,5 ngày |
| T6 | Xuất bổ sung không chống trùng → xuất bù hai lần | Cao | 0,5 ngày |
| T7 | Phiếu nhập kho **không có trạng thái, không duyệt, không đảo** | Cao | 2 ngày |
| T8 | Lỗi cơ sở dữ liệu trả nguyên văn câu SQL ra client | Trung bình | 0,5 ngày |
| T9 | `saleDate` do client tự đặt, không giới hạn | Trung bình | 0,5 ngày |
| T10 | Hệ thống chỉ đúng khi có **đúng một kho** (✅ đã xử lý — xem §3.12) | Trung bình | 2,5 ngày |
| | **Tổng** | | **14 ngày** |

### 3.3. T1 — Luồng trả hàng làm mất tồn kho

**Hiện trạng.** Hai bước của luồng trả hàng đang tính số lượng theo hai cách khác nhau:

Bước duyệt, trừ tồn **cửa hàng** theo số lượng ghi trên phiếu (`returns.service.ts:193-205`):

```ts
for (const item of stockReturn.items) {
  await this.inventoriesService.adjustStock(manager, {
    locationId: stockReturn.storeId,
    productId: item.productId,
    quantityChange: -item.baseQuantity,   // trừ ĐỦ số lượng trên phiếu
    type: InventoryTransactionType.RETURN_OUT,
```

Bước kho xác nhận, cộng tồn **kho** theo số thực nhận, và số thực nhận có thể nhỏ hơn (`returns.service.ts:258`, `:286-295`):

```ts
const received = confirmation?.receivedQuantity ?? item.quantity;
// ...
await this.inventoriesService.adjustStock(manager, {
  locationId: stockReturn.warehouseId,
  // ...
  quantityChange: receivedBaseQuantity,   // cộng phần kho THỰC NHẬN
  type: InventoryTransactionType.RETURN_IN,
```

**Kịch bản lỗi có số.** Cửa hàng có 100, kho có 500. Cửa hàng lập phiếu trả 10 đơn vị hàng hỏng.

1. Kho duyệt: cửa hàng `100 − 10 = 90`.
2. Hàng về kho, kho kiểm tra chỉ đạt 6, trả lại 4 cho cửa hàng. Kho xác nhận `receivedQuantity: 6`.
3. Kho `500 + 6 = 506`.

Sổ sách: `90 + 506 = 596`. Thực tế: `94 + 506 = 600`. **Bốn đơn vị biến mất khỏi hệ thống**, không có bút toán nào đại diện cho chúng, vì enum `InventoryTransactionType` (`common/enums/inventory-transaction-type.enum.ts:6-13`) chỉ có 6 giá trị và không có giá trị nào cho hàng hao hụt:

```ts
export enum InventoryTransactionType {
  IMPORT = 'IMPORT',
  DELIVERY_OUT = 'DELIVERY_OUT',
  DELIVERY_IN = 'DELIVERY_IN',
  RETURN_OUT = 'RETURN_OUT',
  RETURN_IN = 'RETURN_IN',
  SALE = 'SALE',
}
```

**Chiều sai thứ hai, nguy hiểm hơn.** DTO xác nhận cho phép **bỏ trống** danh sách dòng (`confirm-return.dto.ts:40-44`, `items?: ConfirmReturnItemDto[]`). Khi bỏ trống, `received` mặc định bằng `item.quantity` (`returns.service.ts:258`) — tức là hệ thống tự động cộng kho **đủ 10** dù thực tế chỉ nhận 6. Lúc này sổ sách ghi `90 + 510 = 600` nhưng kho thực tế chỉ có 506: **bốn đơn vị hàng ảo** được tạo ra, và chúng sẽ bị bán hoặc xuất đi như hàng thật.

Đối chiếu: luồng **xuất kho** có cơ chế xử lý thiếu hụt đúng — ghi nhận `receivedQuantity`, rồi cho phép tạo phiếu bổ sung (`deliveries.service.ts:355-418`). Luồng trả hàng **không có tương đương nào**.

**Phương án sửa.**

1. Thêm giá trị enum cho hao hụt: `RETURN_LOSS` (hoặc `ADJUSTMENT` dùng chung với A1).
2. Bắt buộc danh sách dòng xác nhận phải **đầy đủ** — bỏ `@IsOptional()` ở `items` trong `ConfirmReturnDto`, và kiểm tra mọi dòng đều có mặt.
3. Khi `received < item.baseQuantity`, chênh lệch phải được **giải quyết tường minh** bằng một trường `resolution` (`LOSS` = hao hụt ghi sổ, hoặc `CREDIT_BACK` = trả lại tồn cửa hàng). Không cho phép chênh lệch "treo".
4. Nếu chọn `CREDIT_BACK`: cộng lại phần thiếu vào tồn cửa hàng ngay trong cùng transaction, sinh bút toán `RETURN_OUT_REVERSAL`.

**Công sức:** 2 ngày (gồm sửa enum, sửa DTO, sửa service, thêm 1 script E2E kiểm đúng tổng tồn trước và sau).

**Tiêu chí nghiệm thu:** tổng `inventories.quantity` của (cửa hàng + kho) trước và sau khi hoàn tất một phiếu trả **có thiếu hụt** phải bằng nhau, hoặc chênh lệch phải có đúng một bút toán `RETURN_LOSS` tương ứng.

### 3.4. T2 — `adjustStock` đọc–rồi–ghi, không khoá hàng

**Hiện trạng.** Đây là hàm ghi sổ tồn kho duy nhất của toàn hệ thống, và nó đọc rồi ghi theo kiểu "đọc trị số, cộng trừ trong bộ nhớ, ghi đè" (`inventories.service.ts:146-189`):

```ts
let inventory = await manager.findOne(Inventory, {
  where: { locationId: params.locationId, productId: params.productId },
});

const currentQuantity = inventory ? Number(inventory.quantity) : 0;
const nextQuantity = currentQuantity + params.quantityChange;

// Không cho phép một nghiệp vụ làm tồn kho bị âm.
if (nextQuantity < 0) {
  throw new BadRequestException(...);
}
// ...
inventory.quantity = nextQuantity;
await manager.save(inventory);
```

`manager.save()` ghi **giá trị tuyệt đối**, không phải `quantity = quantity + delta`. Entity `Inventory` (`inventory.entity.ts:19-51`) **không có `@VersionColumn`**, câu lệnh `SELECT` ở trên **không có `FOR UPDATE`**, và mức cô lập mặc định của MySQL là `REPEATABLE READ` — nên hai transaction đọc đồng thời đều thấy cùng một trị số.

**Kịch bản lỗi có số.** Cửa hàng có tồn 10. Hai nhân viên bán hàng bấm lưu hai đơn, mỗi đơn 10 đơn vị, gần như đồng thời:

| Thời điểm | Transaction A | Transaction B | Tồn trong DB |
|---|---|---|---|
| t1 | đọc được 10 | | 10 |
| t2 | | đọc được 10 | 10 |
| t3 | `next = 10 − 10 = 0`, qua được cổng chặn âm | | 10 |
| t4 | | `next = 10 − 10 = 0`, qua được cổng chặn âm | 10 |
| t5 | ghi 0 | | 0 |
| t6 | | ghi 0 | 0 |

Kết quả: **bán 20 đơn vị từ 10 đơn vị hàng thực tế**. Bảng `inventory_transactions` có hai dòng `SALE −10` (dashboard cộng dồn `soldQuantity = 20`), còn `inventories.quantity = 0`. **Sổ cái và số dư lệch nhau vĩnh viễn**, và cổng chặn tồn âm — thứ được quảng bá là bất biến toàn vẹn số một của dự án (N01 ở Chương 2) — **bị vượt qua hoàn toàn**.

Lỗi này ảnh hưởng mọi nghiệp vụ ghi tồn: nhập kho, duyệt xuất kho, nhận hàng, duyệt trả hàng, bán hàng, huỷ phiếu bán.

**Phương án sửa.** Ưu tiên cách nguyên tử ở tầng SQL, vì nó đúng ngay cả khi nhiều tiến trình:

```sql
UPDATE inventories
   SET quantity = quantity + :delta
 WHERE location_id = :locationId
   AND product_id  = :productId
   AND quantity + :delta >= 0;
```

Nếu số dòng bị ảnh hưởng bằng 0 thì phân biệt hai trường hợp: dòng chưa tồn tại (thì `INSERT`, và phải bắt `ER_DUP_ENTRY` do ràng buộc `@Unique(['locationId','productId'])` rồi thử lại) hay dòng tồn tại nhưng không đủ hàng (ném lỗi nghiệp vụ). Cách thay thế tương đương: `manager.findOne(..., { lock: { mode: 'pessimistic_write' } })` rồi mới tính và ghi.

**Công sức:** 1,5 ngày.

**Tiêu chí nghiệm thu:** một script tạo 20 request ghi tồn đồng thời vào cùng một cặp (địa điểm, sản phẩm) với tổng thay đổi vượt tồn ban đầu; kết quả phải là **một phần thành công, phần còn lại nhận lỗi 400**, và `inventories.quantity` không bao giờ âm. Đây là bài kiểm thử mà dự án hiện **chưa có**.

### 3.5. T3 — Kiểm tra trạng thái trước khi mở transaction

**Hiện trạng.** Ở mọi nghiệp vụ chuyển trạng thái, mã đọc chứng từ và kiểm tra trạng thái **bên ngoài** transaction, rồi mới mở transaction để trừ tồn. Ví dụ duyệt phiếu xuất (`deliveries.service.ts:226-242`):

```ts
const delivery = await this.deliveryRepository.findOne({
  where: { id }, relations: { items: true },
});
// ...
if (delivery.status !== DeliveryStatus.PENDING) {
  throw new BadRequestException('Chỉ duyệt được phiếu đang chờ duyệt');
}

await this.dataSource.transaction(async (manager) => {
  for (const item of delivery.items) {
    await this.inventoriesService.adjustStock(manager, {
      // ... quantityChange: -item.baseQuantity
```

Bên trong transaction, dòng chứng từ **không được đọc lại và không bị khoá**. Cùng mẫu này lặp lại ở: duyệt trả hàng (`returns.service.ts:182-193`), xác nhận nhận hàng (`deliveries.service.ts:271-282`), kho xác nhận trả hàng (`returns.service.ts:238-255`), huỷ phiếu bán (`sales.service.ts:287-312`).

**Kịch bản lỗi có số.** Phiếu xuất `PX...001` giao 100 đơn vị, kho có 500. Người dùng bấm "Duyệt" hai lần (hoặc hai người duyệt cùng lúc):

- Cả hai request đều đọc `PENDING`, cả hai đều qua cổng kiểm tra.
- Cả hai vào transaction, mỗi bên trừ 100 → sổ cái `−200`.
- Cả hai ghi `APPROVED`.
- Cửa hàng sau đó xác nhận nhận hàng → cộng 200 vào tồn cửa hàng cho **một lô hàng 100 đơn vị**.

Hàng ảo sinh ra ở phía cửa hàng, và kho mất 100 đơn vị không có chứng từ.

**Phương án sửa.** Mở transaction trước, khoá dòng chứng từ ngay trong transaction, **kiểm tra lại trạng thái sau khi khoá**, rồi mới ghi tồn:

```ts
await this.dataSource.transaction(async (manager) => {
  const locked = await manager.findOne(Delivery, {
    where: { id },
    relations: { items: true },
    lock: { mode: 'pessimistic_write' },
  });
  if (!locked || locked.status !== DeliveryStatus.PENDING) {
    throw new BadRequestException('Chỉ duyệt được phiếu đang chờ duyệt');
  }
  // ... mới trừ tồn
});
```

Cách khác gọn hơn: dùng câu `UPDATE ... WHERE status = 'PENDING'` và kiểm tra số dòng ảnh hưởng — nếu bằng 0 thì chứng từ đã bị người khác chuyển trạng thái.

**Công sức:** 2 ngày (6 điểm chuyển trạng thái + viết test đồng thời).

**Tiêu chí nghiệm thu:** gọi hai lần liên tiếp cùng một endpoint chuyển trạng thái; lần thứ hai phải nhận lỗi 400, và tổng tồn kho chỉ thay đổi **đúng một lần**.

### 3.6. T4 — Sinh mã chứng từ không an toàn

**Hiện trạng.** Cả 5 loại chứng từ đều sinh mã theo cùng một công thức: đếm số chứng từ đã có trong ngày rồi cộng một. Ví dụ phiếu bán (`sales.service.ts:504-522`):

```ts
/**
 * Sinh mã phiếu bán theo ngày.
 * Đếm số phiếu đã có trong ngày rồi cộng một; nếu hai quầy lưu cùng lúc và
 * mã bị trùng, hàm sẽ thử lại với số thứ tự lớn hơn thay vì làm hỏng giao dịch.
 */
private async generateCode(manager: EntityManager) {
  // ...
  const count = await manager.count(Sale, {
    where: { code: Like(`${prefix}%`) },
  });

  return `${prefix}${String(count + 1).padStart(3, '0')}`;
}
```

Điểm đáng chú ý: **comment khẳng định sẽ thử lại, nhưng mã nguồn không hề có đoạn thử lại nào.** Không có `try/catch`, không có vòng lặp. Đây là comment sai sự thật, nguy hiểm hơn là không có comment, vì người đọc tin rằng lỗi đã được xử lý.

Cùng công thức này lặp ở `deliveries.service.ts:446-459`, `returns.service.ts:383-396`, `requisitions.service.ts:305-318`, `stock-imports.service.ts:186-199`.

**Kịch bản lỗi có số.** Đã có 41 phiếu bán trong ngày. Hai quầy lưu cùng lúc:

- Cả hai đều đếm được 41 → cả hai sinh mã `BH20261125042`.
- Cột `code` của bảng `sales` là `unique` (`sale.entity.ts:27`).
- Câu `INSERT` thứ hai vi phạm ràng buộc duy nhất → `ER_DUP_ENTRY`.
- Không có xử lý → lỗi 500, transaction rollback → **phiếu bán bị mất, nhân viên phải nhập lại từ đầu**.

Đúng vào thời điểm đông khách nhất (đổi ca, giờ cao điểm) là lúc xác suất trùng cao nhất — tức là lỗi xuất hiện đúng lúc thiệt hại lớn nhất.

**Phương án sửa.** Thay `count+1` bằng một **bảng cấp số nguyên tử**:

```sql
-- document_sequences(prefix varchar(20) PK, seq int NOT NULL)
INSERT INTO document_sequences (prefix, seq) VALUES (:prefix, 1)
ON DUPLICATE KEY UPDATE seq = LAST_INSERT_ID(seq + 1);
```

`LAST_INSERT_ID()` trả về số vừa tăng, nguyên tử ở tầng MySQL. Vẫn giữ thêm một vòng thử lại có giới hạn (3 lần) quanh câu `INSERT` chứng từ để phòng các trường hợp biên.

**Công sức:** 2 ngày (gồm bảng mới, sửa 5 service, test đồng thời).

**Tiêu chí nghiệm thu:** chạy 50 request tạo chứng từ đồng thời cùng loại, cùng ngày; **không request nào lỗi**, mã sinh ra liên tục và không trùng.

### 3.7. T5 — Huỷ phiếu xuất làm chết vĩnh viễn đề nghị cấp hàng

**Hiện trạng.** Khi tạo phiếu xuất, mã kiểm tra "đề nghị này đã có phiếu xuất chưa" **không lọc theo trạng thái** (`deliveries.service.ts:160-168`):

```ts
const existingDelivery = await this.deliveryRepository.findOne({
  where: {
    requisitionId: requisition.id,
    parentDeliveryId: IsNull(),
  },
});
if (existingDelivery) {
  throw new BadRequestException('Đề nghị này đã có phiếu xuất kho');
}
```

Trong khi đó, huỷ phiếu xuất chỉ đổi trạng thái phiếu, **không trả đề nghị về trạng thái trước** (`deliveries.service.ts:420-433`):

```ts
delivery.status = DeliveryStatus.CANCELLED;
await this.deliveryRepository.save(delivery);
```

Và đề nghị chỉ được huỷ khi còn `PENDING` (`requisitions.service.ts:246-248`).

**Kịch bản lỗi có số.**

1. Cửa hàng tạo đề nghị `DN...001` → `PENDING`.
2. Kho duyệt → `APPROVED`.
3. Kho tạo phiếu xuất `PX...001` → đề nghị chuyển `DELIVERY_CREATED`.
4. Kho phát hiện sai, huỷ `PX...001` → phiếu `CANCELLED`, nhưng đề nghị **vẫn `DELIVERY_CREATED`**.
5. Kho tạo lại phiếu xuất → mã kiểm tra ở bước trên tìm thấy `PX...001` (đã huỷ nhưng vẫn tồn tại) → **400 "Đề nghị này đã có phiếu xuất kho"**.
6. Cửa hàng muốn huỷ đề nghị → chỉ huỷ được khi `PENDING` → **400**.

Kết quả: đề nghị **kẹt vĩnh viễn**, không duyệt lại được, không tạo phiếu được, không huỷ được. Cửa hàng phải lập đề nghị mới, còn đề nghị cũ nằm lại trong danh sách mãi mãi.

Một biến thể cùng gốc: duyệt đề nghị mà mọi dòng có `approvedQuantity = 0` vẫn đặt trạng thái `APPROVED` (`requisitions.service.ts:201`), sau đó tạo phiếu xuất sẽ ném "Đề nghị không có sản phẩm nào được duyệt với số lượng lớn hơn 0" (`deliveries.service.ts:191-195`) — cũng kẹt y hệt.

**Phương án sửa.**

1. Thêm `DeliveryStatus.CANCELLED` vào điều kiện loại trừ: `status: Not(DeliveryStatus.CANCELLED)`.
2. Khi huỷ phiếu xuất, đưa đề nghị trở lại `APPROVED` trong cùng transaction.
3. Từ chối duyệt đề nghị nếu **tất cả** dòng đều có số duyệt bằng 0.

**Công sức:** 0,5 ngày.

**Tiêu chí nghiệm thu:** kịch bản 6 bước ở trên phải chạy được đến cuối — tạo lại được phiếu xuất mới, và đề nghị kết thúc ở `FULFILLED`.

### 3.8. T6 — Xuất bổ sung không chống trùng

**Hiện trạng.** Phương thức tạo phiếu bổ sung chỉ kiểm tra phiếu gốc đã `RECEIVED` hay chưa, **không kiểm tra đã có phiếu bổ sung cho phiếu đó chưa** (`deliveries.service.ts:355-418`):

```ts
if (delivery.status !== DeliveryStatus.RECEIVED) {
  throw new BadRequestException(
    'Chỉ tạo phiếu bổ sung từ phiếu đã được cửa hàng xác nhận',
  );
}
```

**Kịch bản lỗi có số.** Phiếu `PX...001` xuất 100, cửa hàng xác nhận nhận 90 → thiếu 10. Kho bấm tạo bổ sung hai lần (double-click hoặc do mạng chậm phải bấm lại):

- Hai phiếu `PENDING` cùng 10 đơn vị được tạo, cùng `parentDeliveryId = 1`.
- Duyệt cả hai → kho `−20` cho một thiếu hụt 10.
- Cửa hàng nhận cả hai → `+20`, tức là **10 đơn vị hàng ảo**.

**Phương án sửa.** Từ chối nếu đã tồn tại phiếu bổ sung **chưa bị huỷ** cho cùng `parentDeliveryId`; lý tưởng là thêm ràng buộc duy nhất có điều kiện ở tầng cơ sở dữ liệu. Đồng thời tính lại thiếu hụt dựa trên **toàn bộ chuỗi** phiếu bổ sung, không chỉ phiếu gốc.

**Công sức:** 0,5 ngày.

### 3.9. T7 — Phiếu nhập kho không có trạng thái, không duyệt, không đảo

**Hiện trạng.** Đây là chứng từ duy nhất trong hệ thống **không có vòng đời**. Entity `StockImport` (`stock-import.entity.ts:18-46`) chỉ có `code`, `locationId`, `note`, `createdBy`, `createdAt` — **không có `status`, `approvedBy`, `approvedAt`**. Controller chỉ mở 3 endpoint: `GET`, `GET /:id`, `POST` (`stock-imports.controller.ts:27-43`) — không có huỷ, không có từ chối, không có sửa.

Và tồn kho được cộng **ngay trong request tạo phiếu** (`stock-imports.service.ts:107-145`):

```ts
const stockImport = await this.dataSource.transaction(async (manager) => {
  const code = await this.generateCode(manager);
  const importEntity = manager.create(StockImport, { ... });
  // ...
  for (const item of preparedItems) {
    await this.inventoriesService.adjustStock(manager, {
      // ... type: InventoryTransactionType.IMPORT
```

**Kịch bản lỗi có số.** Quản lý kho nhập lô hàng, gõ `1000` thay vì `100`, hoặc chọn nhầm sản phẩm:

- Tồn kho tăng ngay 900 đơn vị thừa.
- Không có người duyệt nào ghi nhận.
- Không có endpoint huỷ hay đảo.
- Cách duy nhất để sửa là **lập một phiếu nhập khác có số lượng âm** — nhưng DTO chặn điều đó: `@Min(0.001)` (`create-stock-import.dto.ts:29-31`).

Vậy là **không có đường sửa nào cả**. Sai sót trở thành vĩnh viễn, và mọi báo cáo về sau đều dựa trên con số sai.

Đối chiếu: mọi chứng từ khác đều có ít nhất một trạng thái và một trường kiểm toán. Riêng nhập kho thì không — trong khi đây lại là chứng từ **làm tăng tài sản**, tức là chứng từ nhạy cảm nhất về mặt kiểm soát nội bộ. Việc người lập phiếu tự làm tăng tồn mà không cần ai duyệt là một lỗ hổng về **phân tách nhiệm vụ**.

**Phương án sửa.** Đưa nhập kho về cùng khuôn với các chứng từ khác:

- Thêm `status` (`DRAFT → PENDING → APPROVED / REJECTED / CANCELLED`).
- Thêm `approvedBy`, `approvedAt`.
- **Chỉ cộng tồn khi `APPROVED`**, không cộng lúc tạo.
- Thêm endpoint huỷ/đảo phiếu đã duyệt, sinh bút toán đảo chiều.

**Công sức:** 2 ngày.

**Lưu ý phụ thuộc:** T7 là **điều kiện tiên quyết của A3** (nhà cung cấp và công nợ), vì công nợ phải trả chỉ có nghĩa khi phiếu nhập là một cam kết đã được duyệt chứ không phải một thao tác gõ nhầm là xong.

### 3.10. T8 — Lỗi cơ sở dữ liệu trả nguyên văn câu SQL ra client

**Hiện trạng.** Bộ lọc lỗi toàn cục trả thẳng `exception.message` cho mọi lỗi không phải `HttpException` (`http-exception.filter.ts:42-44`):

```ts
} else if (exception instanceof Error) {
  message = exception.message;
}
```

`QueryFailedError` của TypeORM có `message` **chứa câu SQL đang chạy và các giá trị tham số**.

**Kịch bản.** Lỗi trùng mã ở T4 trả về client:

```json
{ "success": false, "statusCode": 500,
  "message": "Duplicate entry 'BH20261125042' for key 'sales.IDX_...'" }
```

Người dùng thấy lỗi 500 không hiểu gì, còn kẻ tấn công thấy tên bảng, tên cột, tên chỉ mục và giá trị dữ liệu. Một lỗi ràng buộc khoá ngoại có thể lộ cả câu `INSERT` kèm tham số.

**Phương án sửa.** Với `status >= 500`, trả một thông báo cố định; chi tiết chỉ ghi vào log phía server. Ánh xạ các mã lỗi driver đã biết sang HTTP phù hợp (`ER_DUP_ENTRY` → 409 hoặc tự thử lại).

**Công sức:** 0,5 ngày.

### 3.11. T9 — `saleDate` do client tự đặt, không giới hạn

**Hiện trạng.** DTO chỉ kiểm tra "là chuỗi ngày hợp lệ", không có biên (`create-sale.dto.ts:19-21`):

```ts
@IsOptional()
@IsDateString()
saleDate?: string;
```

**Kịch bản lỗi có số.** Nhân viên gửi `saleDate: "2020-01-01"`:

- Tồn kho bị trừ **hôm nay**.
- Doanh thu được ghi vào **năm 2020**, và mọi báo cáo lọc theo `saleDate` (`dashboard.service.ts:290-294`) sẽ không thấy phiếu này.
- Đối soát cuối ngày thiếu đúng số tiền đó, không rõ nguyên nhân.
- Mã phiếu vẫn mang ngày hôm nay (`BH20261125...`) trong khi `sale_date` là 2020 — hai cột mâu thuẫn nhau.

Chiều ngược lại cũng rủi ro: `saleDate: "2999-12-31"` làm phiếu biến mất khỏi mọi báo cáo của kỳ hiện tại.

Một điểm liên quan: `todayString()` dùng `new Date().toLocaleDateString('en-CA')` (`sales.service.ts:500-502`), tức là theo múi giờ của **tiến trình Node**, trong khi kết nối cơ sở dữ liệu được ghim `timezone: '+07:00'` (`app.module.ts:59`). Nếu chạy trên server đặt UTC, một phiếu bán lúc 01:00 giờ Việt Nam sẽ bị ghi sang ngày hôm trước.

**Phương án sửa.** Giới hạn `saleDate` trong một cửa sổ hẹp (ví dụ hôm nay ± 1 ngày với quản lý, chỉ hôm nay với nhân viên); tính "hôm nay" theo `Asia/Ho_Chi_Minh` thay vì múi giờ tiến trình.

**Công sức:** 0,5 ngày.

### 3.12. T10 — Hệ thống chỉ đúng khi có đúng một kho

> **✅ ĐÃ TRIỂN KHAI (theo `docs/ke-hoach-trien-khai-da-kho.md`, phương án B).** Hệ thống nay hỗ trợ 2 kho (`KHO_TT`, `KHO_2`): helper `buildWarehouseScope` scope mọi danh sách/thao tác theo kho của người dùng; `warehouseId` phiếu xuất lấy từ đề nghị nguồn, phiếu trả lấy từ phiếu xuất gốc; quản lý kho bắt buộc có `locationId`; không còn mẫu "chọn kho active đầu tiên". Xem migration `1796726700000-MultiWarehouse.ts`. Nội dung dưới đây giữ nguyên làm ghi nhận hiện trạng TRƯỚC khi sửa.

**Hiện trạng.** Cả luồng xuất kho và trả hàng đều chọn kho bằng cách **lấy kho đầu tiên đang hoạt động** (`deliveries.service.ts:170-176`, `returns.service.ts:150-156`):

```ts
const warehouse = await this.locationRepository.findOne({
  where: { type: LocationType.WAREHOUSE, isActive: true },
  order: { id: 'ASC' },
});
```

Và các bước duyệt / xác nhận **không hề so `warehouseId` với kho mà người duyệt được gán** (`deliveries.service.ts:225-263`, `returns.service.ts:181-215`). Trong khi đó `users.service.ts:196-204` lại cho phép gán một quản lý kho vào một kho cụ thể.

**Kịch bản lỗi có số.** Kho W1 (id = 1) có tồn 0, kho W2 (id = 2) có tồn 1000. Quản lý kho được gán **W2** tạo phiếu xuất cho một cửa hàng:

- Hệ thống tự gán `warehouseId = 1` (kho id nhỏ nhất).
- Duyệt phiếu → báo lỗi `Tồn kho không đủ cho sản phẩm #... tại địa điểm #1`, **dù hàng thực tế đang nằm đầy ở W2**.
- Toàn bộ phiếu trả hàng của cả 3 cửa hàng đều cộng về W1; tồn W2 **không bao giờ tăng** dù có hàng về.
- Bất kỳ quản lý kho nào cũng xem và duyệt được chứng từ của kho kia.

Hiện tại dự án chỉ có một kho nên lỗi chưa lộ. Nhưng đây là **giới hạn ẩn**: hệ thống trông như hỗ trợ nhiều kho (bảng `locations` có `type = WAREHOUSE` cho phép tạo nhiều dòng) nhưng thực chất chỉ đúng với một.

**Phương án sửa.** Bắt buộc `warehouseId` phải đến từ nguồn có thẩm quyền: với quản lý kho thì lấy từ `user.locationId`; với phiếu xuất thì lấy từ đề nghị nguồn; với phiếu trả thì lấy từ phiếu xuất gốc nếu có. Kiểm tra kho phải đang hoạt động và đúng loại. Lọc mọi danh sách và mọi thao tác duyệt theo kho của người dùng.

**Công sức:** 2,5 ngày.

**Lưu ý:** T10 nên làm **cùng đợt với A6** (chuyển kho nội bộ), vì A6 chỉ có nghĩa khi hệ thống hiểu đúng "kho nguồn" và "kho đích".

---

## 4. Nhóm A — Tính năng nghiệp vụ kho và tạp hoá

Đây là trọng tâm của tài liệu. Bảy tính năng dưới đây được chọn vì chúng **thuộc đặc thù nghiệp vụ chuỗi tạp hoá**, không phải tính năng chung mà phần mềm nào cũng có.

### 4.1. Bảng tổng hợp nhóm A

| Mã | Tính năng | Vì sao phù hợp với tạp hoá | Công sức | Giá trị |
|---|---|---|---|---|
| **A1** | Kiểm kê kho và điều chỉnh tồn | Hàng tạp hoá hao hụt liên tục, kiểm kê định kỳ là nghiệp vụ bắt buộc | 3 ngày | 5 |
| **A2** | Quản lý lô và hạn sử dụng, xuất theo FEFO | Tạp hoá có rất nhiều mặt hàng có hạn dùng ngắn | 8 ngày | 5 |
| **A3** | Nhà cung cấp và công nợ phải trả | Mọi tạp hoá đều nhập từ nhà cung cấp, trả chậm theo kỳ | 3 ngày | 4 |
| **A4** | Giá vốn và báo cáo lãi lỗ | Không biết lãi thì không điều hành được giá bán | 4 ngày | 5 |
| **A5** | Ngưỡng tồn tối thiểu theo từng sản phẩm | Mỗi mặt tạp hoá có nhịp bán khác nhau, một ngưỡng chung là vô nghĩa | 2 ngày | 4 |
| **A6** | Chuyển kho nội bộ | Hàng luân chuyển giữa cửa hàng, đặc biệt khi cửa hàng này hết mà cửa hàng kia còn | 3 ngày | 3 |
| **A7** | Truy vết lô và thu hồi hàng | Tạp hoá có thực phẩm: cần truy ngược khi có cảnh báo an toàn thực phẩm | 2 ngày | 3 |
| | **Tổng** | | **25 ngày** | |

> **Ghi chú về cách tính công sức:** A3 chỉ tính **3 ngày cho phần nhà cung cấp và công nợ**. Phần **T7 (duyệt phiếu nhập, 2 ngày)** là điều kiện tiên quyết của A3 nhưng đã được tính riêng trong nhóm T. Nhờ vậy tổng công sức toàn tài liệu **không bị đếm trùng**. Lý do trình bày T7 ở nhóm T thay vì nhóm A: nó là **sửa lỗi thiết kế** của chứng từ nhập kho (thiếu trạng thái, thiếu người duyệt), chứ không phải tính năng mới.

### 4.2. A1 — Kiểm kê kho và điều chỉnh tồn

#### Mục tiêu

Cho phép nhân viên kiểm đếm hàng thực tế tại kho hoặc cửa hàng, ghi nhận chênh lệch so với sổ sách, và **điều chỉnh tồn kho có ghi lý do và có người duyệt**.

#### Vì sao cần

Đây là tính năng **giá trị cao nhất trong nhóm A**, vì ba lý do:

1. **Hiện không có cách nào sửa tồn kho.** Mọi thay đổi tồn đều phải bắt nguồn từ một chứng từ nghiệp vụ. Hàng bị mất, hàng hỏng không phát hiện kịp, hay kiểm đếm ban đầu sai — không có công cụ nào để sửa. Sai sót trở thành vĩnh viễn.
2. **Enum giao dịch không có giá trị cho điều chỉnh.** `InventoryTransactionType` chỉ có 6 giá trị (`inventory-transaction-type.enum.ts:6-13`), không có `ADJUSTMENT`. Vì vậy nếu hôm nay có ai đó ghi đè `inventories.quantity` trực tiếp, sẽ **không có bút toán nào** giải thích sự thay đổi — phá vỡ nguyên tắc "mọi thay đổi tồn đều có vết", tức là nguyên tắc N01/N06 của Chương 2.
3. **Chuỗi tạp hoá kiểm kê định kỳ.** Đây là nghiệp vụ hàng tháng, không phải ngoại lệ.

#### Thiết kế đề xuất

**Bảng mới: `stock_counts` — phiếu kiểm kê**

| Cột | Kiểu | Null | Khóa | Mô tả |
|---|---|---|---|---|
| `id` | int PK | không | PK | Định danh |
| `code` | varchar(30) | không | unique | Mã phiếu, tiền tố `KK`, dạng `KK<YYYYMMDD><NNN>` |
| `location_id` | int | không | FK → locations | Kho hoặc cửa hàng được kiểm kê |
| `status` | enum | không | | `DRAFT`, `COUNTING`, `SUBMITTED`, `APPROVED`, `CANCELLED` |
| `count_type` | enum | không | | `FULL` (toàn bộ) hoặc `PARTIAL` (một số mặt hàng) |
| `note` | varchar(255) | có | | Ghi chú chung |
| `created_by` | int | không | | Người lập |
| `submitted_by` | int | có | | Người gửi duyệt |
| `approved_by` | int | có | | Người duyệt |
| `approved_at` | datetime | có | | Thời điểm duyệt |
| `cancel_reason` | varchar(255) | có | | Lý do huỷ |
| `created_at`, `updated_at` | datetime | không | | Thời gian hệ thống |

**Bảng mới: `stock_count_items` — chi tiết kiểm kê**

| Cột | Kiểu | Null | Khóa | Mô tả |
|---|---|---|---|---|
| `id` | int PK | không | PK | Định danh |
| `stock_count_id` | int | không | FK → stock_counts (CASCADE) | Phiếu cha |
| `product_id` | int | không | FK → products (RESTRICT) | Sản phẩm |
| `unit_id` | int | không | FK → units (RESTRICT) | ĐVT kiểm đếm |
| `system_quantity` | decimal(15,3) | không | | Số sổ sách **tại thời điểm lập phiếu** — chỉ để đối chiếu, không dùng để tính điều chỉnh |
| `counted_quantity` | decimal(15,3) | có | | Số đếm thực tế |
| `counted_base_quantity` | decimal(15,3) | có | | Số đếm quy về ĐVT cơ bản |
| `applied_base_quantity` | decimal(15,3) | có | | Số điều chỉnh thực sự được áp khi duyệt |
| `note` | varchar(255) | có | | Lý do lệch của riêng dòng này |

**Một quyết định thiết kế quan trọng — cần nêu rõ trong báo cáo.**

Có hai cách tính số điều chỉnh, và chọn sai sẽ tạo sai số:

- **Cách 1 (không khuyến nghị):** điều chỉnh bằng `counted − system_quantity` (số sổ sách chụp lúc lập phiếu). Sai khi giữa lúc lập phiếu và lúc duyệt có phát sinh bán hàng: chênh lệch bị tính hai lần.
- **Cách 2 (khuyến nghị):** điều chỉnh bằng `counted − tồn hiện tại tại thời điểm duyệt`. Cột `system_quantity` giữ lại **chỉ để báo cáo** (phân tích hao hụt phát hiện được so với hao hụt phát sinh trong lúc kiểm kê).

Khuyến nghị chọn **cách 2**, và ghi rõ trong tài liệu thiết kế rằng `system_quantity` là số chụp để đối chiếu chứ không phải cơ sở tính. Đây chính là kiểu quyết định mà một hội đồng sẽ hỏi, nên chuẩn bị sẵn lập luận là có lợi.

**Biện pháp bổ trợ (nên có, không bắt buộc ở giai đoạn đầu):** tạm khoá giao dịch tại địa điểm đang kiểm kê. Có thể thực hiện bằng một cột `is_locked_for_counting` trên `locations`, kiểm tra trong `adjustStock`. Cách này đơn giản và đúng hơn nhiều so với việc cố gắng đối chiếu chênh lệch sau.

**Luồng trạng thái**

```text
[QL kho | QL cửa hàng]  POST /stock-counts            → DRAFT
[người kiểm kê]         PATCH /stock-counts/:id/count  → COUNTING (ghi số đếm từng dòng)
[người kiểm kê]         PATCH /stock-counts/:id/submit → SUBMITTED
[ADMIN | QL kho]        PATCH /stock-counts/:id/approve→ APPROVED (sinh bút toán ADJUSTMENT)
[ADMIN | QL cửa hàng]   PATCH /stock-counts/:id/cancel → CANCELLED (kèm lý do)
```

**Bút toán sinh ra khi duyệt.** Với mỗi dòng có chênh lệch, gọi `adjustStock` với:

- `type = InventoryTransactionType.ADJUSTMENT` (giá trị enum mới)
- `quantityChange = counted_base_quantity − tồn_hiện_tại`
- `refType = 'STOCK_COUNT'`, `refId = phiếu kiểm kê`
- `note = "Điều chỉnh theo phiếu kiểm kê KK..., lý do: ..."`

Nhờ vậy mọi thay đổi vẫn đi qua **đúng một điểm ghi sổ** `adjustStock` — giữ nguyên kiến trúc hiện tại, không tạo đường tắt thứ hai.

**Endpoint mới (5)**

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| POST | `/stock-counts` | ADMIN, WAREHOUSE_MANAGER, STORE_MANAGER | Lập phiếu kiểm kê (chụp số sổ sách) |
| GET | `/stock-counts` | BACK_OFFICE | Danh sách, lọc theo địa điểm/trạng thái/kỳ |
| GET | `/stock-counts/:id` | BACK_OFFICE | Chi tiết phiếu kèm chênh lệch từng dòng |
| PATCH | `/stock-counts/:id/count` | ADMIN, WAREHOUSE_MANAGER, STORE_MANAGER | Ghi số đếm thực tế |
| PATCH | `/stock-counts/:id/approve` | ADMIN, WAREHOUSE_MANAGER | Duyệt, sinh điều chỉnh tồn |

**Ảnh hưởng mã nguồn**

| File | Thay đổi |
|---|---|
| `src/common/enums/inventory-transaction-type.enum.ts` | thêm `ADJUSTMENT` |
| `src/common/enums/stock-count-status.enum.ts` | **file mới** |
| `src/entities/stock-count.entity.ts`, `stock-count-item.entity.ts` | **file mới** |
| `src/entities/index.ts` | đăng ký 2 entity mới vào mảng `entities` |
| `src/modules/stock-counts/` | **module mới**: module, controller, service, 4–5 DTO |
| `src/app.module.ts` | import `StockCountsModule` |
| `public/stock-counts.html`, `public/assets/js/pages/stock-counts.js` | **trang mới** |
| `public/assets/js/layout.js` | thêm mục menu, kèm nhóm vai trò được thấy |
| `src/modules/inventories/inventories.service.ts` | thêm kiểm tra khoá kiểm kê (nếu chọn biện pháp bổ trợ) |

**Công sức:** 3 ngày — 1 ngày entity + module + service, 0,5 ngày DTO/validation, 1 ngày giao diện, 0,5 ngày script E2E.

**Rủi ro**

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| Chênh lệch tính sai do phát sinh giao dịch trong lúc kiểm kê | Trung bình | Dùng cách 2 + khoá địa điểm khi kiểm kê |
| Duyệt hai lần sinh điều chỉnh gấp đôi | **Cao** | Bắt buộc áp dụng cách sửa T3 (khoá dòng khi duyệt) |
| Người dùng hiểu nhầm "kiểm kê" là "sửa số cho đẹp" | Trung bình | Bắt buộc nhập lý do ở mọi dòng lệch; giữ `approved_by` |

**Tiêu chí nghiệm thu**

1. Duyệt một phiếu kiểm kê có 3 dòng lệch → tồn kho đúng bằng số đếm thực tế **ngay sau khi duyệt**.
2. Số bút toán `ADJUSTMENT` sinh ra **bằng số dòng có chênh lệch**, không thừa không thiếu.
3. Tổng `quantity_change` của các bút toán đó **bằng** hiệu giữa tồn sau và tồn trước khi duyệt.
4. Duyệt lần hai trên cùng phiếu → nhận lỗi 400, tồn kho không đổi.

### 4.3. A2 — Quản lý lô, hạn sử dụng và xuất theo FEFO

#### Mục tiêu

Ghi nhận hàng theo **từng lô nhập** kèm ngày sản xuất và hạn sử dụng; cảnh báo hàng sắp hết hạn; và khi xuất bán hoặc xuất kho thì ưu tiên lô **hết hạn sớm nhất** (FEFO — *First Expired, First Out*).

#### Vì sao cần với tạp hoá

Đây là tính năng **đặc thù nhất của ngành hàng này**. Một cửa hàng tạp hoá bán nhiều mặt hàng thực phẩm, đồ uống, bánh kẹo, sữa — tất cả đều có hạn dùng. Hai vấn đề nghiệp vụ xuất hiện ngay:

1. **Bán hàng hết hạn** gây rủi ro sức khoẻ và uy tín. Không có trường hạn dùng thì hệ thống không thể cảnh báo.
2. **Tồn theo lô khác tồn theo tổng.** Một mặt hàng có 50 lon trong hệ thống có thể là 20 lon lô cận hạn và 30 lon lô mới — về mặt quyết định kinh doanh, hai con số này rất khác nhau.

Hiện tại Chương 2 mục 2.1.3 đã ghi rõ mảng này "ngoài phạm vi", và chỉ ghi nhận lý do trả `EXPIRED` ở mức một giá trị enum (`return-reason.enum.ts`). Tức là hệ thống biết hàng có thể hết hạn, nhưng không biết lô nào hết hạn khi nào.

#### Thiết kế đề xuất

**Bảng mới: `product_batches` — lô hàng của sản phẩm**

| Cột | Kiểu | Null | Khóa | Mô tả |
|---|---|---|---|---|
| `id` | int PK | không | PK | Định danh |
| `product_id` | int | không | FK → products (RESTRICT) | Sản phẩm |
| `batch_code` | varchar(50) | không | unique theo (product_id, batch_code) | Mã lô, thường in trên bao bì |
| `manufacture_date` | date | có | | Ngày sản xuất |
| `expiry_date` | date | có | | Hạn sử dụng — **trường quyết định của FEFO** |
| `supplier_id` | int | có | FK → suppliers (SET NULL) | Nhà cung cấp (phụ thuộc A3) |
| `stock_import_id` | int | có | FK → stock_imports (SET NULL) | Phiếu nhập đầu tiên của lô |
| `note` | varchar(255) | có | | |
| `created_at` | datetime | không | | |

**Bảng mới: `inventory_lots` — số tồn theo lô tại từng địa điểm**

| Cột | Kiểu | Null | Khóa | Mô tả |
|---|---|---|---|---|
| `id` | int PK | không | PK | Định danh |
| `location_id` | int | không | FK → locations (CASCADE) | Kho hoặc cửa hàng |
| `product_id` | int | không | FK → products (CASCADE) | Sản phẩm |
| `batch_id` | int | không | FK → product_batches (RESTRICT) | Lô |
| `quantity` | decimal(15,3) | không | | Số tồn của lô tại địa điểm, theo ĐVT cơ bản |
| `updated_at` | datetime | không | | |

Ràng buộc: `unique (location_id, batch_id)`.

**Bảng mới: `inventory_lot_movements` — bút toán theo lô (tuỳ chọn nhưng khuyến nghị)**

| Cột | Kiểu | Null | Khóa | Mô tả |
|---|---|---|---|---|
| `id` | int PK | không | PK | |
| `transaction_id` | int | không | FK → inventory_transactions (CASCADE) | Trỏ về bút toán tổng |
| `batch_id` | int | không | FK → product_batches (RESTRICT) | Lô bị ảnh hưởng |
| `quantity` | decimal(15,3) | không | | Số thay đổi của lô này (cùng dấu với bút toán cha) |

Bảng này là cơ sở của **A7 (truy vết)**.

**Quyết định thiết kế then chốt — phải nêu rõ để bảo vệ.**

Có một cám dỗ là bỏ hẳn `inventories.quantity` và chỉ giữ `inventory_lots`, coi tồn kho là tổng của các lô. **Không nên làm vậy** trong dự án này, vì:

- Toàn bộ kiến trúc hiện tại xoay quanh một điểm ghi sổ duy nhất `adjustStock` cập nhật `inventories.quantity`. Bỏ cột này sẽ phải viết lại mọi module.
- Mọi endpoint đọc tồn (`findAll`, `findSellableProducts`, dashboard) đang đọc `inventories.quantity`. Đổi sang `SUM(inventory_lots.quantity)` sẽ biến mọi truy vấn đơn giản thành truy vấn tổng hợp.

**Khuyến nghị: giữ `inventories.quantity` là tổng có thẩm quyền duy nhất, và `inventory_lots` là bảng phân rã.** `adjustStock` nhận thêm tham số tuỳ chọn `batchId`; khi có `batchId` thì cập nhật **cả hai** trong cùng transaction. Khi không có (ví dụ điều chỉnh kiểm kê), chỉ cập nhật tổng và ghi vào một lô đặc biệt `batch_id = NULL` đại diện cho "hàng chưa phân lô".

Đổi lại, phải có một **báo cáo đối chiếu** so `SUM(inventory_lots.quantity)` với `inventories.quantity` theo từng cặp (địa điểm, sản phẩm) và cảnh báo khi lệch. Đây là cách trung thực để chấp nhận sự trùng lặp dữ liệu có kiểm soát — cùng triết lý với việc snapshot giá ở Chương 2 mục 2.9.2.

**Luồng nhập lô**

```text
POST /stock-imports  (đã sửa theo T7)
  → mỗi dòng: productId, unitId, quantity, unitCost, batchCode, expiryDate
  → tạo product_batches (nếu chưa có)
  → khi duyệt: adjustStock(batchId) cộng cả inventories và inventory_lots
```

**Luồng xuất FEFO (dùng cho bán hàng và xuất kho)**

```text
1. Lấy các lô của (địa điểm, sản phẩm) có quantity > 0
2. Sắp xếp: expiry_date ASC (NULL coi là xa nhất)
3. Trừ dần cho đến khi đủ số lượng cần
4. Mỗi lô bị trừ sinh một dòng inventory_lot_movements
```

Nếu tổng các lô không đủ số lượng cần nhưng `inventories.quantity` lại đủ (trường hợp hàng chưa phân lô), xử lý bằng phần "chưa phân lô" — và ghi cảnh báo vào log.

**Endpoint mới (6)**

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/batches` | BACK_OFFICE | Danh sách lô, lọc theo sản phẩm / hạn dùng / nhà cung cấp |
| GET | `/batches/:id` | BACK_OFFICE | Chi tiết lô và tồn theo từng địa điểm |
| POST | `/batches` | ADMIN, WAREHOUSE_MANAGER | Tạo lô thủ công (khi nhập hàng không có phiếu) |
| GET | `/inventories/by-batch` | BACK_OFFICE | Tồn kho phân rã theo lô, có hạn dùng |
| GET | `/reports/expiring` | BACK_OFFICE | Hàng sắp hết hạn trong N ngày (`?days=30`) |
| GET | `/reports/expired` | BACK_OFFICE | Hàng đã hết hạn còn tồn |

**Ảnh hưởng mã nguồn**

| File | Thay đổi |
|---|---|
| `src/entities/product-batch.entity.ts`, `inventory-lot.entity.ts`, `inventory-lot-movement.entity.ts` | **3 file mới** |
| `src/entities/index.ts` | đăng ký 3 entity |
| `src/modules/inventories/inventories.service.ts` | `adjustStock` nhận thêm `batchId`; đọc/ghi `inventory_lots` trong cùng transaction; thêm hàm cấp phát FEFO |
| `src/modules/stock-imports/` | DTO và service nhận `batchCode`, `expiryDate` |
| `src/modules/sales/sales.service.ts` | `create` gọi cấp phát FEFO thay vì trừ thẳng |
| `src/modules/deliveries/deliveries.service.ts` | duyệt phiếu xuất cấp phát FEFO từ kho |
| `src/modules/batches/` | **module mới** |
| `src/modules/reports/` | **module mới** (hoặc gộp vào dashboard) |
| `public/` | trang `batches.html`, `expiry-report.html` + JS tương ứng |
| `docs/erd.md`, `docs/architecture.md`, `docs/chuong-2-phan-tich-thiet-ke.md` | cập nhật ERD và bảng dữ liệu |

**Công sức:** 8 ngày — 1,5 ngày entity + ràng buộc, 2 ngày sửa `adjustStock` và cấp phát FEFO, 1 ngày sửa 3 module nghiệp vụ, 1,5 ngày API + giao diện, 1 ngày báo cáo hạn dùng, 1 ngày test + tài liệu.

**Rủi ro**

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| Hai nguồn sự thật (`inventories` và `inventory_lots`) lệch nhau | **Cao** | Báo cáo đối chiếu + cảnh báo; mọi ghi đi qua `adjustStock` |
| FEFO sai khi lô thiếu `expiry_date` | Trung bình | Coi `NULL` là xa nhất; bắt buộc nhập hạn khi mặt hàng có cờ `is_perishable` |
| Dữ liệu cũ chưa có lô | **Cao** | Script migrate: tạo một lô "khởi tạo" cho mỗi cặp tồn hiện có, `expiry_date = NULL` |
| Cấp phát FEFO làm chậm luồng bán hàng | Thấp | Một truy vấn cho tất cả dòng của đơn, không N+1 |

**Tiêu chí nghiệm thu**

1. Nhập 2 lô cùng sản phẩm với hạn dùng khác nhau; bán 1 đơn → **lô cận hạn bị trừ trước**.
2. Luôn đúng: `SUM(inventory_lots.quantity)` theo (địa điểm, sản phẩm) **bằng** `inventories.quantity`.
3. Báo cáo `/reports/expiring?days=30` trả đúng số lô sắp hết hạn.
4. Dữ liệu seed chạy lại từ đầu không lỗi.

### 4.4. A3 — Nhà cung cấp và công nợ phải trả

#### Mục tiêu

Quản lý danh sách nhà cung cấp, gắn nhà cung cấp vào phiếu nhập, ghi **giá nhập** trên từng dòng, và theo dõi **công nợ phải trả** theo nhà cung cấp.

#### Vì sao cần

Mọi cửa hàng tạp hoá đều nhập hàng từ nhà cung cấp và trả chậm theo kỳ (7 ngày, 15 ngày, 30 ngày). Hiện hệ thống **không có khái niệm nhà cung cấp nào cả** — phiếu nhập chỉ ghi "nhập từ kho trung tâm", không biết hàng đến từ ai, giá bao nhiêu, còn nợ bao nhiêu.

Điểm cốt lõi cần nhấn mạnh: **bảng `stock_import_items` không có cột giá.** Đây không chỉ là thiếu một tính năng, mà là thiếu **dữ liệu nền** khiến A4 (lãi lỗ) không thể làm được. Vì vậy A3 và A4 phải đi cùng nhau, và A3 đi trước.

#### Thiết kế đề xuất

**Bảng mới: `suppliers` — nhà cung cấp**

| Cột | Kiểu | Null | Khóa | Mô tả |
|---|---|---|---|---|
| `id` | int PK | không | PK | |
| `code` | varchar(20) | không | unique | Mã nhà cung cấp |
| `name` | varchar(150) | không | | Tên |
| `tax_code` | varchar(20) | có | | Mã số thuế |
| `address` | varchar(255) | có | | Địa chỉ |
| `phone` | varchar(20) | có | | Điện thoại |
| `contact_name` | varchar(100) | có | | Người liên hệ |
| `payment_term_days` | int | có | | Số ngày được trả chậm (mặc định 0) |
| `is_active` | boolean | không | | Ngừng giao dịch thì đặt `false`, không xoá |
| `note` | varchar(255) | có | | |
| `created_at`, `updated_at` | datetime | không | | |

**Sửa bảng `stock_imports`**

| Cột thêm | Kiểu | Null | Mô tả |
|---|---|---|---|
| `supplier_id` | int | có | FK → suppliers (SET NULL) |
| `invoice_number` | varchar(50) | có | Số hoá đơn giấy của nhà cung cấp |
| `total_cost` | decimal(15,2) | không | Tổng tiền nhập, mặc định 0 |
| `due_date` | date | có | Hạn thanh toán |
| `paid_amount` | decimal(15,2) | không | Đã trả, mặc định 0 |
| `status` | enum | không | Từ T7: `DRAFT`, `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED` |

**Sửa bảng `stock_import_items`**

| Cột thêm | Kiểu | Null | Mô tả |
|---|---|---|---|
| `unit_cost` | decimal(15,2) | không | **Giá nhập theo ĐVT đã chọn** — cột còn thiếu nghiêm trọng nhất |
| `cost_amount` | decimal(15,2) | không | `quantity × unit_cost` |
| `cost_per_base_unit` | decimal(15,4) | có | Giá nhập quy về ĐVT cơ bản, dùng cho A4 |

Việc thêm `cost_per_base_unit` là để tránh phải chia lại ở mọi báo cáo, và để phép tính bình quân gia quyền ở A4 dùng đúng một nguồn.

**Bảng mới: `supplier_payments` — thanh toán cho nhà cung cấp**

| Cột | Kiểu | Null | Khóa | Mô tả |
|---|---|---|---|---|
| `id` | int PK | không | PK | |
| `supplier_id` | int | không | FK → suppliers (RESTRICT) | |
| `amount` | decimal(15,2) | không | | Số tiền trả |
| `paid_at` | date | không | | Ngày trả |
| `method` | enum | không | | `CASH`, `BANK_TRANSFER` |
| `reference` | varchar(50) | có | | Số chứng từ / mã giao dịch |
| `note` | varchar(255) | có | | |
| `created_by` | int | không | | |
| `created_at` | datetime | không | | |

**Công thức công nợ phải trả**

```text
Công nợ của NCC X
  = SUM(stock_imports.total_cost WHERE supplier_id = X AND status = 'APPROVED')
  + SUM(supplier_payments.amount WHERE supplier_id = X)   ← dấu trừ
```

Chỉ tính trên phiếu **đã duyệt** — đây là lý do T7 phải làm trước.

**Endpoint mới (7)**

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| POST | `/suppliers` | ADMIN | Tạo nhà cung cấp |
| GET | `/suppliers` | BACK_OFFICE | Danh sách, tìm kiếm |
| GET | `/suppliers/:id` | BACK_OFFICE | Chi tiết + công nợ hiện tại |
| PATCH | `/suppliers/:id` | ADMIN | Sửa |
| DELETE | `/suppliers/:id` | ADMIN | Ngừng giao dịch (xoá mềm) |
| POST | `/suppliers/:id/payments` | ADMIN, WAREHOUSE_MANAGER | Ghi nhận thanh toán |
| GET | `/reports/payables` | ADMIN, WAREHOUSE_MANAGER | Báo cáo công nợ theo nhà cung cấp |

**Ảnh hưởng mã nguồn:** module `suppliers` mới; sửa `stock-imports` (DTO, service, entity); 2 bảng mới; trang `suppliers.html`; cập nhật ERD.

**Công sức:** 3 ngày (chưa tính T7 — 2 ngày, đã tính riêng ở nhóm T và là điều kiện tiên quyết).

**Rủi ro**

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| Công nợ sai do phiếu nhập không có trạng thái | **Cao** | T7 là điều kiện tiên quyết bắt buộc |
| Giá nhập bị sửa sau khi đã duyệt làm sai công nợ lịch sử | Trung bình | Khoá sửa giá sau khi duyệt; nếu sửa phải ghi nhận điều chỉnh |
| Nhiều ĐVT gây nhầm giá | Trung bình | Lưu cả `unit_cost` và `cost_per_base_unit` |

### 4.5. A4 — Giá vốn và báo cáo lãi lỗ

#### Mục tiêu

Biết **giá vốn** của hàng đã bán, từ đó tính **lãi gộp** theo cửa hàng, theo nhóm hàng và theo kỳ. Trả lời câu hỏi mà hiện nay hệ thống không thể trả lời: *"tháng này cửa hàng này lãi bao nhiêu?"*

#### Vì sao cần

Đây là câu hỏi mà mọi chủ cửa hàng tạp hoá đều hỏi. Hệ thống hiện trả lời được **doanh thu** (bảng `sales.total_revenue`, đã snapshot đúng) nhưng hoàn toàn không có giá vốn, nên **không thể tính lãi**.

#### Quyết định thiết kế: chọn bình quân gia quyền

Có ba phương pháp phổ biến: **FIFO**, **bình quân gia quyền**, và **đích danh**. Phân tích cho bối cảnh này:

| Phương pháp | Ưu điểm | Nhược điểm | Phù hợp dự án này? |
|---|---|---|---|
| **FIFO** | Sát thực tế vật lý | Cần dữ liệu lô; mọi lần xuất phải phân bổ theo lớp giá | Chỉ tốt nếu **A2 đã làm xong** |
| **Bình quân gia quyền** | Chỉ cần một cột `avg_cost` trên tồn kho; đơn giản, ổn định | Không phản ánh đúng biến động giá mạnh | **Phù hợp nhất** |
| **Đích danh** | Chính xác tuyệt đối | Phải theo dõi từng đơn vị hàng | Quá mức với tạp hoá |

**Khuyến nghị: bình quân gia quyền di động (moving weighted average).** Lý do:

1. Với tạp hoá, mặt hàng có nhiều ĐVT và giá nhập biến động theo lô nhưng không quá lớn; bình quân cho con số đủ đúng.
2. Không phụ thuộc A2 — có thể làm **trước** A2, mang lại giá trị sớm.
3. Chỉ cần thêm **một cột** trên `inventories` và **một cột** snapshot trên `sale_items`; rất ít thay đổi so với FIFO.
4. Nếu sau này làm A2, có thể nâng lên FIFO mà không phải đổi mô hình dữ liệu của báo cáo — chỉ đổi cách tính giá vốn.

Cần ghi rõ đánh đổi trong báo cáo: bình quân gia quyền **san phẳng** biến động giá, nên khi giá nhập tăng mạnh thì lãi hiển thị sẽ "mượt" hơn thực tế. Đây là đánh đổi có ý thức, không phải sai sót.

#### Công thức

Khi nhập hàng (trong `adjustStock`, cùng transaction):

```text
avg_cost_mới = (tồn_cũ × avg_cost_cũ + nhập_ĐVT_cơ_bản × giá_nhập_ĐVT_cơ_bản)
               ÷ (tồn_cũ + nhập_ĐVT_cơ_bản)
```

Khi bán (snapshot vào `sale_items.cost_amount`):

```text
cost_amount = base_quantity × avg_cost_tại_thời_điểm_bán
lãi_gộp     = revenue − cost_amount
```

#### Thiết kế dữ liệu

| Bảng | Cột thêm | Kiểu | Mô tả |
|---|---|---|---|
| `inventories` | `avg_cost` | decimal(15,4) | Giá vốn bình quân theo ĐVT cơ bản |
| `sale_items` | `unit_cost` | decimal(15,4) | Giá vốn tại thời điểm bán (snapshot) |
| `sale_items` | `cost_amount` | decimal(15,2) | Tổng giá vốn của dòng |
| `sales` | `total_cost` | decimal(15,2) | Tổng giá vốn của phiếu |
| `sales` | `gross_profit` | decimal(15,2) | `total_revenue − total_cost` |

Nguyên tắc: **giá vốn cũng phải snapshot**, đúng như cách dự án đã làm với giá bán. Nếu không snapshot, sửa giá nhập hôm nay sẽ làm thay đổi lãi của tháng trước — chính là lỗi mà Chương 2 mục 2.9.2 đã nhận diện và tránh cho doanh thu.

#### Endpoint mới (3)

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/dashboard/profit` | BACK_OFFICE | Lãi gộp theo kỳ và cửa hàng |
| GET | `/dashboard/profit-by-category` | BACK_OFFICE | Lãi gộp theo nhóm hàng |
| GET | `/dashboard/profit-by-product` | BACK_OFFICE | Lãi gộp theo sản phẩm, top lãi / top lỗ |

**Ảnh hưởng mã nguồn:** sửa entity `Inventory`, `SaleItem`, `Sale`; sửa `adjustStock` để cập nhật `avg_cost`; sửa `sales.service.ts` để snapshot giá vốn; thêm 3 endpoint vào `dashboard`; sửa `dashboard.service.ts`; thêm phần lãi lỗ vào trang dashboard.

**Công sức:** 4 ngày — phụ thuộc A3 (phải có giá nhập trước).

**Rủi ro**

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| `avg_cost` cập nhật sai khi có điều chỉnh kiểm kê | Trung bình | Kiểm kê **không** đổi `avg_cost`; chỉ đổi số lượng |
| Cộng dồn sai số do làm tròn 4 chữ số | Trung bình | Tính bằng số thực, làm tròn chỉ khi ghi; có test |
| Báo cáo lãi đúng nhưng tồn kho sai (do T1/T2) | **Cao** | T1 và T2 phải sửa **trước** |
| Hiển thị lãi gây hiểu nhầm là "lợi nhuận" | Trung bình | Đặt tên đúng: "**lãi gộp**", kèm ghi chú chưa trừ chi phí vận hành |

### 4.6. A5 — Ngưỡng tồn tối thiểu theo từng sản phẩm

#### Mục tiêu

Thay ngưỡng tồn thấp **dùng chung một hằng số** bằng ngưỡng **cấu hình riêng cho từng sản phẩm**.

#### Vì sao cần

Hiện ngưỡng là một hằng số cứng trong mã (`dashboard.service.ts:27`):

```ts
const LOW_STOCK_THRESHOLD = 20;
```

Với tạp hoá, điều này **vô nghĩa về nghiệp vụ**: mặt hàng bán 200 lon/ngày thì tồn 20 là cạn hàng nguy hiểm, còn mặt hàng bán 2 hộp/tháng thì tồn 20 là quá nhiều. Một ngưỡng chung khiến cảnh báo hoặc kêu liên tục (gây nhiễu, người dùng bỏ qua) hoặc bỏ sót mặt hàng quan trọng.

#### Thiết kế đề xuất

**Sửa bảng `products`**

| Cột thêm | Kiểu | Null | Mô tả |
|---|---|---|---|
| `min_stock` | decimal(15,3) | có | Ngưỡng tồn tối thiểu theo ĐVT cơ bản. `NULL` = dùng ngưỡng mặc định |
| `reorder_quantity` | decimal(15,3) | có | Gợi ý số lượng cần đặt lại khi chạm ngưỡng (dùng cho đề nghị cấp hàng) |

Giữ một ngưỡng mặc định ở cấu hình (không hard-code): thêm `INVENTORY_LOW_STOCK_DEFAULT` vào `env.validation.ts` và `configuration.ts`, đúng khuôn mẫu cấu hình đã có.

**Đồng thời sửa luôn ba lỗi hiện có ở giao diện tồn kho**

Ba chỗ đang hard-code số `20` và **lệch nhau**:

| Vị trí | Mã hiện tại | Vấn đề |
|---|---|---|
| `public/assets/js/pages/inventories.js:69` | `items.filter((item) => Number(item.quantity) < 20)` | Lọc **sau** khi đã phân trang |
| `public/assets/js/pages/inventories.js:80` | `Number(item.quantity) < 20 ? ... : activeBadge(true)` | Dùng badge "Hoạt động" để hiển thị trạng thái tồn |
| `public/inventories.html:23` | `<option value="low">Tồn thấp (&lt;20)</option>` | Nhãn cứng, không khớp ngưỡng cấu hình |

Lỗi nặng nhất là **lọc sau phân trang**: backend trả về 20 dòng của trang hiện tại, giao diện mới lọc trong 20 dòng đó. Nếu một mặt hàng tồn thấp nằm ở trang 3, người dùng **không bao giờ thấy nó** — đúng vào lúc cần thấy nhất. Tệ hơn, số "Tổng bản ghi" vẫn hiện theo `meta.total` chưa lọc, nên giao diện tự mâu thuẫn.

**Phương án sửa:** đẩy điều kiện xuống backend.

- Thêm `low?: boolean` (hoặc `belowThreshold?: boolean`) vào `QueryInventoriesDto`.
- Trong `inventories.service.ts`, thêm điều kiện `inventory.quantity < COALESCE(product.min_stock, :default)`.
- Giao diện bỏ hoàn toàn việc lọc ở client, chỉ truyền tham số.
- Trả `lowStockThreshold` trong response để nhãn giao diện khớp cấu hình.

**Endpoint mới (1)** — hoặc sửa endpoint cũ:

| Method | Path | Thay đổi |
|---|---|---|
| GET | `/inventories` | thêm tham số `low`; thêm trường `minStock`, `isLowStock` trong từng dòng |
| GET | `/reports/reorder-suggestions` | **mới** — danh sách mặt hàng cần đặt lại, kèm `reorder_quantity` |

Endpoint gợi ý đặt hàng là điểm cộng lớn: nó biến cảnh báo tồn thấp thành **hành động** — đúng nghiệp vụ tạp hoá (sáng ra xem danh sách cần nhập, tạo đề nghị cấp hàng luôn).

**Công sức:** 2 ngày.

**Rủi ro:** thấp. Đây là tính năng **rẻ nhất trong nhóm A và có tỉ lệ giá trị/công sức cao nhất** — nên làm sớm.

**Tiêu chí nghiệm thu**

1. Hai sản phẩm có `min_stock` khác nhau: 20 và 100. Sản phẩm A tồn 30 **không** cảnh báo; sản phẩm B tồn 30 **có** cảnh báo.
2. Bộ lọc "tồn thấp" trả về đúng mặt hàng ở **mọi trang**, số lượng khớp `meta.total`.
3. Đổi giá trị `INVENTORY_LOW_STOCK_DEFAULT` trong `.env` → nhãn và ngưỡng đổi theo, không cần sửa mã.

### 4.7. A6 — Chuyển kho nội bộ

#### Mục tiêu

Cho phép chuyển hàng **giữa hai địa điểm nội bộ** (kho → cửa hàng, hoặc cửa hàng → cửa hàng) bằng một chứng từ có duyệt, có theo dõi xuất – nhận, thay vì phải "trả hàng về kho rồi cấp lại".

#### Vì sao cần

Trong chuỗi tạp hoá, tình huống rất thường gặp: **cửa hàng A hết một mặt hàng, cửa hàng B còn nhiều**. Cách làm hiện tại buộc phải: B trả hàng về kho → kho duyệt → kho nhận → A làm đề nghị → kho duyệt → kho xuất → A nhận. Sáu bước cho một việc lẽ ra là một bước, và mỗi bước đều sinh bút toán trung gian làm nhiễu thẻ kho.

Ngoài ra A6 là **cách đúng để xử lý T10**: khi hệ thống hiểu rõ "kho nguồn" và "kho đích", việc nhiều kho mới thực sự hoạt động.

#### Thiết kế đề xuất

**Bảng mới: `stock_transfers`**

| Cột | Kiểu | Null | Khóa | Mô tả |
|---|---|---|---|---|
| `id` | int PK | không | PK | |
| `code` | varchar(30) | không | unique | Tiền tố `CK` |
| `from_location_id` | int | không | FK → locations (RESTRICT) | Nơi xuất |
| `to_location_id` | int | không | FK → locations (RESTRICT) | Nơi nhận |
| `status` | enum | không | | `PENDING`, `APPROVED`, `IN_TRANSIT`, `RECEIVED`, `REJECTED`, `CANCELLED` |
| `note` | varchar(255) | có | | |
| `created_by`, `approved_by`, `received_by` | int | có/không | | Vết kiểm toán — điều mà các chứng từ hiện tại đang thiếu (xem T-note dưới) |
| `approved_at`, `received_at` | datetime | có | | |
| `cancel_reason` | varchar(255) | có | | |

**Bảng mới: `stock_transfer_items`** — cùng khuôn với các bảng chi tiết đã có: `product_id`, `unit_id`, `quantity`, `base_quantity`, `received_quantity`, `received_base_quantity`, `note`.

**Luồng trạng thái và bút toán**

```text
[người lập]        POST /stock-transfers              → PENDING   (chưa đổi tồn)
[ADMIN | QL kho]   PATCH /stock-transfers/:id/approve  → APPROVED  (TRANSFER_OUT ở nơi xuất)
[ADMIN | QL kho]   PATCH /stock-transfers/:id/ship     → IN_TRANSIT (hàng đang đi)
[QL nơi nhận]      PATCH /stock-transfers/:id/receive  → RECEIVED  (TRANSFER_IN ở nơi nhận, theo số thực nhận)
[nơi nhận]         PATCH /stock-transfers/:id/reject   → REJECTED  (hoàn hàng về nơi xuất)
```

Hai giá trị enum mới: `TRANSFER_OUT`, `TRANSFER_IN`.

**Điểm đáng chú ý về kiểm soát nội bộ.** Trạng thái `IN_TRANSIT` là thứ mà các luồng hiện tại **không có**: hàng đã rời kho nhưng chưa vào cửa hàng, tức là đang "treo" ở đâu đó. Nếu không có trạng thái này, tổng tồn toàn hệ thống bị hụt trong khoảng thời gian vận chuyển và không ai biết hàng đang ở đâu. Đây là lập luận mạnh để bảo vệ tính năng này trước hội đồng.

Bổ sung một báo cáo **"hàng đang trên đường"** = tổng các phiếu `IN_TRANSIT`, để tổng tồn toàn hệ thống luôn khớp: `tồn các địa điểm + hàng đang đi = hằng số`.

**Endpoint mới (5):** POST `/stock-transfers`, GET danh sách, GET chi tiết, PATCH approve/ship, PATCH receive/reject.

**Ảnh hưởng mã nguồn:** 2 entity + 1 enum mới; module `stock-transfers`; sửa `inventory-transaction-type.enum.ts`; thêm trang giao diện; sửa `layout.js`.

**Công sức:** 3 ngày (chưa tính T10).

**Rủi ro:** trung bình — chủ yếu là rủi ro về mô hình trạng thái; nên làm **sau** khi T3 đã sửa để các chuyển trạng thái an toàn.

### 4.8. A7 — Truy vết lô và thu hồi hàng

#### Mục tiêu

Từ một mã lô, truy ngược được: nhập từ phiếu nào, nhà cung cấp nào, ngày nào, giá bao nhiêu, và **đã đi đến những cửa hàng nào, bán cho ai, khi nào**. Ngược lại, từ một sản phẩm đang bán, biết nó thuộc lô nào.

#### Vì sao cần

Đây là yêu cầu **bắt buộc về pháp lý** với thực phẩm: khi nhà sản xuất công bố thu hồi một lô, cửa hàng phải biết trong vài giờ mình còn bao nhiêu, đang ở đâu, đã bán bao nhiêu. Hiện hệ thống không thể trả lời bất kỳ câu nào trong số đó.

A7 **không tạo dữ liệu mới** — nó chỉ đọc dữ liệu mà A2 đã ghi (`inventory_lot_movements`). Vì vậy công sức thấp nhưng giá trị cao, và nó là **lý do mạnh nhất** để làm A2 đầy đủ thay vì làm nửa vời.

#### Thiết kế đề xuất

**Endpoint mới (3)**

| Method | Path | Quyền | Chức năng |
|---|---|---|---|
| GET | `/batches/:id/trace` | BACK_OFFICE | Toàn bộ hành trình của lô: nhập → xuất → nhận → bán |
| GET | `/products/:id/trace` | BACK_OFFICE | Các lô của sản phẩm đang còn tồn, kèm hạn dùng |
| GET | `/reports/recall/:batchCode` | ADMIN, WAREHOUSE_MANAGER | Báo cáo thu hồi: tồn theo địa điểm + đã bán + doanh thu ảnh hưởng |

**Nội dung báo cáo thu hồi** — một bảng duy nhất trả lời đủ câu hỏi:

| Chỉ tiêu | Nguồn dữ liệu |
|---|---|
| Tổng đã nhập | `stock_import_items` theo lô |
| Còn tồn tại kho trung tâm | `inventory_lots` tại kho |
| Còn tồn tại từng cửa hàng | `inventory_lots` theo địa điểm |
| Đã bán (số lượng) | `sale_items` nối `inventory_lot_movements` |
| Doanh thu liên quan | `sale_items.revenue` |
| Danh sách phiếu bán liên quan | mã phiếu bán + ngày + cửa hàng |

**Công sức:** 2 ngày (1 ngày truy vấn + 1 ngày giao diện/báo cáo). **Phụ thuộc bắt buộc: A2.**

---

## 5. Nhóm B — Bán hàng và vận hành quầy

Nhóm này **không phải trọng tâm** theo yêu cầu, nhưng được liệt kê đầy đủ vì bỏ sót sẽ khiến tài liệu thiếu tính hệ thống. Mỗi tính năng chỉ nêu ngắn: vấn đề, hướng làm, công sức.

### 5.1. Bảng tổng hợp nhóm B

| Mã | Tính năng | Hiện trạng | Công sức | Giá trị |
|---|---|---|---|---|
| **B1** | In hoá đơn bán hàng | Có `@media print` nhưng **không có lệnh gọi** `window.print()` | 1 ngày | 5 |
| **B2** | Quét mã vạch tại quầy | Không có trường mã vạch; chọn hàng bằng danh sách thả xuống | 2 ngày | 4 |
| **B3** | Phương thức thanh toán, ca làm việc, đối soát tiền mặt | `Sale` **không có cột thanh toán**; không có ca | 4 ngày | 4 |
| **B4** | Xuất CSV/Excel | Không có bất kỳ `Blob`/tải xuống nào | 1,5 ngày | 4 |
| **B5** | Biểu đồ doanh thu theo thời gian | Endpoint `revenue-trend` **đã có nhưng giao diện không gọi** | 1 ngày | 3 |
| **B6** | Tìm kiếm toàn cục, thông báo, thao tác hàng loạt, nhập CSV sản phẩm | Chưa có gì | 4 ngày | 3 |
| | **Tổng** | | **13,5 ngày** | |

### 5.2. B1 — In hoá đơn bán hàng

**Hiện trạng.** CSS đã có sẵn khối in — `public/assets/css/main.css` có `@media print` ẩn sidebar và topbar. Nhưng **không có một lệnh `window.print()` nào** trong toàn bộ `public/`, nên khối CSS đó chưa bao giờ được dùng. Hoá đơn chỉ tồn tại trong một modal Bootstrap.

**Hướng làm.** Viết `printInvoice(saleId)` nhân bản nội dung chi tiết hoá đơn sang một vùng chỉ-hiện-khi-in, thêm `@page` khổ 80mm (khổ máy in hoá đơn nhiệt — chuẩn của cửa hàng tạp hoá), rồi gọi `window.print()`. Không cần sửa backend.

**Công sức:** 1 ngày. **Giá trị cao nhất trong nhóm B** vì đây là thứ khách hàng nhìn thấy trực tiếp hằng ngày, và chi phí gần như bằng không.

### 5.3. B2 — Quét mã vạch tại quầy

**Hiện trạng.** Mỗi dòng hàng trong đơn bán được chọn qua `<select>` liệt kê toàn bộ sản phẩm. Không có trường mã vạch ở bất kỳ đâu.

**Hướng làm.** Thêm `products.barcode` (varchar(64), unique, nullable); ô nhập "quét mã" đặt focus sẵn ở đầu trang bán hàng — máy quét mã vạch hoạt động như bàn phím nên chỉ cần bắt sự kiện `Enter`, tra sản phẩm theo mã vạch và tự thêm dòng. Thêm endpoint `GET /products/by-barcode/:code`.

**Lưu ý thực tế:** máy quét mã vạch không cần driver, chỉ cần ô nhập được focus đúng. Đây là lý do tính năng này rẻ hơn vẻ ngoài của nó.

**Công sức:** 2 ngày (1 ngày backend + migration dữ liệu, 1 ngày giao diện).

### 5.4. B3 — Phương thức thanh toán, ca làm việc, đối soát tiền mặt

**Hiện trạng.** Bảng `sales` có `total_revenue` nhưng **không có** `payment_method`, `paid_amount`, `change_amount`, hay `shift_id`. Không có bảng ca làm việc.

Điểm cần nói rõ: **ca làm việc không phải là tính năng giao diện mà là thay đổi mô hình dữ liệu.** Không thể làm "trang đối soát ca" khi bảng bán hàng không biết phiếu nào thu tiền mặt, thu bao nhiêu. Vì vậy B3 phải chia hai bước.

**Bước 1 — thêm dữ liệu thanh toán** (2 ngày)

| Bảng | Cột thêm | Kiểu |
|---|---|---|
| `sales` | `payment_method` | enum `CASH`, `BANK_TRANSFER`, `CARD`, `MIXED` |
| `sales` | `paid_amount` | decimal(15,2) |
| `sales` | `change_amount` | decimal(15,2) |

**Bước 2 — ca làm việc và đối soát** (2 ngày)

Bảng `shifts`: `store_id`, `opened_by`, `opened_at`, `opening_cash`, `closed_by`, `closed_at`, `closing_cash`, `expected_cash`, `cash_difference`, `status`. Thêm `sales.shift_id`.

Công thức đối soát:

```text
expected_cash = opening_cash
              + SUM(paid_amount của phiếu CASH trong ca)
              − SUM(paid_amount của phiếu CASH đã huỷ trong ca)
cash_difference = closing_cash − expected_cash
```

**Công sức:** 4 ngày tổng, nhưng **có thể dừng ở bước 1** và vẫn có giá trị (biết bao nhiêu tiền mặt, bao nhiêu chuyển khoản).

### 5.5. B4 — Xuất CSV/Excel

**Hiện trạng.** Không có bất kỳ cơ chế tải file nào. Kế toán muốn lấy dữ liệu bán hàng phải copy từ màn hình.

**Hướng làm.** Thêm endpoint trả `text/csv` với **BOM UTF-8** — chi tiết quan trọng: thiếu BOM thì Excel mở file và hiển thị sai toàn bộ tiếng Việt. Đây là lỗi kinh điển mà nhiều dự án Việt Nam mắc phải; nêu được chi tiết này trong báo cáo là một điểm cộng.

Áp dụng cho: danh sách phiếu bán, tồn kho, thẻ kho, công nợ, lãi lỗ.

**Công sức:** 1,5 ngày (0,5 ngày hàm tiện ích dùng chung + 1 ngày gắn vào 5 màn hình).

### 5.6. B5 — Biểu đồ doanh thu theo thời gian

**Hiện trạng.** `GET /dashboard/revenue-trend?groupBy=month` đã được viết đầy đủ ở `dashboard.service.ts:156-179` và đã khai báo ở controller, nhưng **không có một dòng nào trong giao diện gọi nó**. Thứ đang được coi là "biểu đồ" chỉ là thanh tiến trình CSS tính theo phần trăm.

Đây là **dead code ở phía giao diện** — một phát hiện đáng nêu: backend đã làm xong, chỉ cần nối dây.

**Hướng làm.** Vẽ biểu đồ bằng **SVG nội tuyến** tự sinh trong JS, không cần thư viện và không cần bước build — phù hợp với ràng buộc công nghệ của dự án (Bootstrap local, không CDN, không bundler). Dữ liệu lấy từ endpoint đã có.

**Công sức:** 1 ngày. **Tỉ lệ giá trị/công sức tốt nhất toàn tài liệu** — backend đã sẵn, chỉ thiếu phần hiển thị.

### 5.7. B6 — Bốn tiện ích vận hành còn thiếu

| Tiện ích | Hiện trạng | Hướng làm | Công sức |
|---|---|---|---|
| Tìm kiếm toàn cục | Mỗi trang có ô lọc riêng; thanh trên cùng không có ô tìm kiếm | Ô tìm kiếm ở topbar, gợi ý theo sản phẩm / phiếu / cửa hàng | 1,5 ngày |
| Thông báo | Chỉ có `toast()` tạm thời; số phiếu chờ duyệt đã có trong summary nhưng không hiển thị ngoài dashboard | Chuông thông báo đọc từ `/dashboard/summary`, tự làm mới định kỳ | 1 ngày |
| Thao tác hàng loạt | Không có checkbox chọn dòng; mọi thao tác một-bản-ghi-một-lần | Checkbox + chọn tất cả + duyệt/từ chối nhiều phiếu | 1 ngày |
| Nhập CSV sản phẩm | Không có `type="file"` nào trong dự án | Endpoint nhận CSV, kiểm tra từng dòng, báo lỗi theo dòng | 0,5 ngày |

**Công sức nhóm B6:** 4 ngày.

---

## 6. Nhóm C — Hạ tầng kỹ thuật và chất lượng

### 6.1. Bảng tổng hợp nhóm C

| Mã | Việc cần làm | Vấn đề hiện tại | Công sức |
|---|---|---|---|
| **C1** | Chuyển sang migration | `synchronize: true` ở **hai nơi**; không có thư mục migration | 2 ngày |
| **C2** | Swagger / OpenAPI | Không có; 65 endpoint chỉ mô tả trong tài liệu Markdown | 1 ngày |
| **C3** | Rate limit, CSRF, CORS allowlist | CORS đang `origin: true` (chấp nhận mọi origin kèm credentials); không có CSRF, không có rate limit | 2 ngày |
| **C4** | Unit test cho service | **0 test** cho 13 service; chỉ 2 file cho hàm tiện ích | 5 ngày |
| **C5** | Audit log | Chỉ có `createdBy` rải rác; huỷ phiếu xuất/trả/đề nghị **không lưu lý do** | 3 ngày |
| **C6** | Sửa `npm run test:e2e` | Trỏ tới `./test/jest-e2e.json` **không tồn tại** | 1 ngày |
| **C7** | Escape HTML ở dashboard | Tên sản phẩm/cửa hàng chèn thẳng vào `innerHTML` | 0,5 ngày |
| | **Tổng** | | **14,5 ngày** |

### 6.2. C1 — Chuyển sang migration

**Hiện trạng.** `synchronize: true` xuất hiện ở **hai chỗ**: `src/app.module.ts:56` và `src/database/data-source.ts:21`. Không có thư mục migration.

**Vì sao quan trọng.** `synchronize: true` tự động sửa cấu trúc bảng theo entity. Tiện khi phát triển, nhưng **nguy hiểm khi có dữ liệu thật**: đổi kiểu cột hoặc xoá cột có thể làm mất dữ liệu mà không hỏi. Với dự án đồ án thì chấp nhận được; với triển khai thật thì không.

**Đáng chú ý:** đây không chỉ là vấn đề của riêng nhóm C. Mọi tính năng A1, A2, A3, A6 đều **thêm bảng và thêm cột** — nếu không có migration thì mỗi lần thêm phải chạy lại từ đầu hoặc để `synchronize` tự đoán. Vì vậy C1 nên làm **ngay trước khi bắt đầu chuỗi tính năng A**, không phải sau.

**Công sức:** 2 ngày (sinh baseline migration từ schema hiện tại, rồi migration riêng cho từng bảng mới).

### 6.3. C4 — Unit test cho tầng nghiệp vụ

**Hiện trạng.** Chỉ có `revenue.spec.ts` và `unit-conversion.spec.ts` — cả hai đều test **hàm thuần**, không test service nào. **Cả 13 service và 13 controller không có một dòng test.**

Hệ quả trực tiếp: các lỗi T2, T3, T4 đều **có thể phát hiện bằng test** nếu có test. Ví dụ T4 (sinh mã trùng) chỉ cần một test gọi song song; T2 (ghi đè tồn) chỉ cần một test hai transaction.

**Thứ tự ưu tiên viết test** — theo mức thiệt hại khi sai:

| Ưu tiên | Service | Lý do |
|---|---|---|
| 1 | `inventories.service.ts` (`adjustStock`) | Nơi mọi tồn kho đi qua; đang có lỗi T2 |
| 2 | `sales.service.ts` | Tiền và tồn kho thật, có huỷ phiếu hoàn tồn |
| 3 | `returns.service.ts` | Luồng đang mất tồn kho (T1) |
| 4 | `deliveries.service.ts` | Nhiều trạng thái, có lỗi T3/T5/T6 |
| 5 | `requisitions.service.ts` | Luồng duyệt |

**Công sức:** 5 ngày cho 5 service trên, mức bao phủ có ý nghĩa (không đặt mục tiêu 100%).

### 6.4. C5 — Audit log và dấu vết huỷ

**Hiện trạng.** Phát hiện đáng chú ý: **luồng huỷ phiếu bán là luồng duy nhất có dấu vết đầy đủ.** Bảng `sales` có `cancel_reason`, `cancelled_by`, `cancelled_at` (`sale.entity.ts:65-73`), và DTO bắt buộc lý do dài tối thiểu 3 ký tự.

Nhưng ba chứng từ còn lại **không có gì**:

```ts
// deliveries.service.ts:429-430
delivery.status = DeliveryStatus.CANCELLED;
await this.deliveryRepository.save(delivery);
```

Không lưu ai huỷ, khi nào, vì sao. Điều này **mâu thuẫn với chính nguyên tắc N06 của Chương 2** ("biết ai làm gì, lúc nào, vì sao"). Đây là điểm bất nhất nội tại của dự án, đáng nêu ra vì nó cho thấy sự hiểu biết chứ không phải che giấu.

**Hướng làm.** Hai mức:

- **Mức tối thiểu (0,5 ngày):** thêm `cancelled_by`, `cancelled_at`, `cancel_reason` cho `deliveries`, `returns`, `requisitions`; bắt buộc lý do khi huỷ — đúng khuôn mẫu đã có ở `sales`.
- **Mức đầy đủ (2,5 ngày thêm):** bảng `audit_logs` ghi mọi thao tác ghi (`entity`, `entity_id`, `action`, `actor_id`, `before`, `after`, `at`), ghi tự động bằng interceptor.

### 6.5. C6 — Sửa script kiểm thử E2E bị hỏng

**Hiện trạng.** `package.json:17` khai báo:

```json
"test:e2e": "jest --config ./test/jest-e2e.json"
```

Nhưng **thư mục `test/` không tồn tại và file `jest-e2e.json` cũng không tồn tại**. Chạy `npm run test:e2e` sẽ lỗi ngay lập tức. Trong khi đó cấu hình `jest` trong `package.json` đặt `rootDir: "src"` và `testRegex: ".*\\.spec\\.ts$"`, nên cũng không thể thu thập được test E2E.

Nghĩa là **lệnh kiểm thử E2E trong tài liệu là một lệnh chết**. Kiểm thử E2E thực tế hiện dựa vào các script PowerShell trong `scripts/`, cần server đang chạy và cơ sở dữ liệu đã seed — hoàn toàn thủ công, không gắn với npm hay CI.

**Hướng làm.** Hoặc tạo `test/jest-e2e.json` đúng chuẩn, hoặc **xoá script khỏi `package.json` và ghi rõ trong README** rằng E2E chạy bằng PowerShell. Cách thứ hai trung thực hơn nếu không có thời gian.

**Công sức:** 1 ngày.

### 6.6. C7 — Escape HTML ở dashboard

**Hiện trạng.** Hầu hết các trang đều dùng `escapeHtml()` khi chèn dữ liệu vào `innerHTML` — một thói quen tốt. Nhưng **trang dashboard thì không**, ở bốn chỗ:

```js
// public/assets/js/pages/dashboard.js:140
<strong>${row.storeName || row.storeCode}</strong>
// :163-166
<td><code>${row.sku}</code></td> ... <strong>${row.name}</strong> ... ${row.baseUnit}
// :188
<span>${row.categoryName}</span>
```

Đây là **lỗ hổng XSS lưu trữ**: tên sản phẩm và tên cửa hàng là dữ liệu người dùng nhập được qua màn hình sản phẩm/danh mục. Một sản phẩm đặt tên chứa thẻ script sẽ thực thi trong phiên của mọi người xem dashboard — gồm ADMIN và quản lý kho.

Rủi ro thấp trong đồ án (không ai cố tình tấn công), nhưng **rất đáng nêu** trong báo cáo vì nó thể hiện hiểu biết về bảo mật, và cách sửa **rẻ bất thường**.

**Công sức:** 0,5 ngày (bọc 4 chỗ bằng `escapeHtml`).

---

## 7. Ma trận ưu tiên và lộ trình triển khai

### 7.1. Ma trận giá trị / công sức

| Ô | Tính năng | Nhận xét |
|---|---|---|
| **Giá trị cao, công sức thấp** (làm ngay) | **B1** in hoá đơn (1 ngày), **B5** biểu đồ xu hướng (1 ngày), **C7** escape XSS (0,5 ngày), **A5** ngưỡng tồn (2 ngày), **T5** (0,5), **T6** (0,5), **T8** (0,5), **T9** (0,5) | Tổng ≈ 6,5 ngày, giải quyết 4 lỗi và 3 tính năng nhìn thấy được |
| **Giá trị cao, công sức trung bình** (làm sớm) | **T1** (2), **T2** (1,5), **T3** (2), **T4** (2), **A1** (3), **A4** (4), **B4** (1,5) | Tổng ≈ 16 ngày |
| **Giá trị cao, công sức cao** (làm có kế hoạch) | **A2** (8), **A3** (3), **B3** (4) | Tổng ≈ 15 ngày |
| **Giá trị trung bình** (làm sau) | **A6** (3), **A7** (2), **T7** (2), **T10** (2,5), **B2** (2), **B6** (4) | Tổng ≈ 15,5 ngày |
| **Chỉ có giá trị kỹ thuật** (làm nền) | **C1** (2), **C2** (1), **C3** (2), **C4** (5), **C5** (3), **C6** (1) | Tổng ≈ 14 ngày |
| | | **Cộng: 6,5 + 16 + 15 + 15,5 + 14 = 67 ngày** |

### 7.2. Lộ trình 6 đợt

Nguyên tắc xếp đợt: **sửa nền trước, tính năng rẻ trước, tính năng phụ thuộc sau.** Mũi tên `→` nghĩa là "phải xong trước".

> **Ghi chú về sơ đồ:** sơ đồ dưới đây viết bằng Mermaid. Bản `.md` render được ở VS Code, GitHub, Obsidian hoặc dán vào [mermaid.live](https://mermaid.live). Trong bản `.docx`, sơ đồ hiện dưới dạng **khối nguồn** (máy soạn tài liệu không có mạng để cài bộ render Mermaid) — bảng ngay sau sơ đồ chứa đầy đủ thông tin của sơ đồ nên không mất nội dung.

```mermaid
flowchart LR
  subgraph D0["Đợt 0 — Nền (9,5 ngày)"]
    T1[T1 trả hàng mất tồn]
    T2[T2 khoá tồn kho]
    T3[T3 khoá chứng từ]
    T4[T4 sinh mã an toàn]
    T5b[T5 huỷ phiếu xuất]
  end
  subgraph D1["Đợt 1 — Giá trị nhanh (4,5 ngày)"]
    A5[A5 ngưỡng tồn riêng]
    B1[B1 in hoá đơn]
    B5[B5 biểu đồ xu hướng]
    C7[C7 escape XSS]
  end
  subgraph D2["Đợt 2 — Kho chuyên sâu (7 ngày)"]
    C1[C1 migration]
    A1[A1 kiểm kê kho]
    T7[T7 duyệt phiếu nhập]
  end
  subgraph D3["Đợt 3 — Tiền và lãi (7 ngày)"]
    A3[A3 nhà cung cấp công nợ]
    A4[A4 giá vốn lãi lỗ]
  end
  subgraph D4["Đợt 4 — Chuyên sâu (15,5 ngày)"]
    A2[A2 lô và hạn dùng]
    A7[A7 truy vết thu hồi]
    A6[A6 chuyển kho]
  end
  subgraph D5["Đợt 5 — Hoàn thiện (23,5 ngày)"]
    CB[B2 B3 B4 B6]
    CC[C2 C3 C4 C5 C6]
  end
  T1 --> A1
  T2 --> A1
  T3 --> A1
  T2 --> A4
  T4 --> A3
  T7 --> A3
  A3 --> A4
  C1 --> A1
  A2 --> A7
```

| Đợt | Nội dung | Công sức | Kết quả nhìn thấy được sau đợt |
|---|---|---|---|
| **0. Nền tảng** | T1, T2, T3, T4, T5, T6, T8, T9 | **9,5 ngày** | Sổ kho và doanh thu **đáng tin**; không còn mất tồn kho, không còn bán vượt, không còn mất phiếu |
| **1. Giá trị nhanh** | A5, B1, B5, C7 | **4,5 ngày** | Cảnh báo tồn đúng từng mặt hàng; in được hoá đơn; có biểu đồ xu hướng |
| **2. Kho chuyên sâu** | C1, A1, T7 | **7 ngày** | Kiểm kê và điều chỉnh được tồn kho; phiếu nhập có duyệt |
| **3. Tiền và lãi** | A3, A4 | **7 ngày** | Biết nhập từ ai, nợ bao nhiêu, **lãi bao nhiêu** |
| **4. Chuyên sâu** | T10, A2, A7, A6 | **15,5 ngày** | Quản lý lô, hạn dùng, FEFO, truy vết thu hồi, chuyển kho, nhiều kho |
| **5. Hoàn thiện** | C2, C3, C4, C5, C6, B2, B3, B4, B6 | **23,5 ngày** | Swagger, bảo mật, test, audit log, mã vạch, ca làm việc, xuất CSV |
| | **Tổng** | **67 ngày** | |

### 7.3. Nếu thời gian có hạn thì chọn gì

Bảng dưới trả lời câu hỏi thực tế nhất: *"tôi có bao nhiêu thời gian thì làm được gì, và làm gì để bảo vệ đồ án tốt nhất?"*

| Thời gian có | Nên làm | Kết quả bảo vệ |
|---|---|---|
| **1 tuần** | T1, T2, T3, T4 (7,5 ngày) | Kể được câu chuyện: *"em tìm ra 4 lỗi toàn vẹn dữ liệu và sửa"* — ấn tượng hơn thêm tính năng mới |
| **2 tuần** | Đợt 0 + A5 + C7 (12 ngày) | Cộng thêm: ngưỡng tồn riêng và sửa XSS — đủ cho một chương "kiểm thử và sửa lỗi" |
| **4 tuần** | Đợt 0 + Đợt 1 + Đợt 2 (21 ngày) | Demo được **kiểm kê kho** — tính năng nghiệp vụ ấn tượng nhất, rất dễ trình diễn |
| **6 tuần** | Thêm Đợt 3 (28 ngày) | Demo được **báo cáo lãi lỗ** — con số mà mọi chủ cửa hàng quan tâm |
| **10 tuần** | Thêm Đợt 4 (43,5 ngày) | **Quản lý lô, hạn dùng, FEFO** — đặc thù tạp hoá rõ nhất, dễ kể chuyện nhất |

### 7.4. Ba tính năng nên chọn để bảo vệ đồ án

Nếu chỉ được chọn ba, chọn ba tính năng mà **demo trong 5 phút** và **thể hiện hiểu nghiệp vụ tạp hoá**:

**1. A5 — Ngưỡng tồn tối thiểu theo sản phẩm (2 ngày).**
Demo: mở hai sản phẩm, đặt ngưỡng 20 và 100, cho tồn cùng bằng 30 → một cái cảnh báo, một cái không. Thông điệp: *"một ngưỡng chung cho mọi mặt hàng là vô nghĩa trong tạp hoá"*. Rất thuyết phục vì phản biện trực tiếp vào thiết kế cũ, mà chi phí chỉ 2 ngày.

**2. A1 — Kiểm kê kho (3 ngày).**
Demo: lập phiếu kiểm kê, sửa số đếm, duyệt → tồn kho đổi, thẻ kho có bút toán `ADJUSTMENT` kèm lý do. Thông điệp: *"hệ thống cũ không có đường sửa tồn; cái này có, và có kiểm soát"*. Đây là nghiệp vụ mà người chấm hiểu ngay vì ai cũng biết kiểm kê là gì.

**3. A4 — Giá vốn và lãi lỗ (4 ngày, cần A3 trước).**
Demo: dashboard có thêm cột "lãi gộp"; giải thích ngắn gọn phương pháp bình quân gia quyền và vì sao chọn nó. Thông điệp: *"hệ thống cũ chỉ biết doanh thu, không biết lãi"*. Đây là câu hỏi mà hội đồng **hay hỏi nhất**, nên chuẩn bị trước là rất có lợi.

### 7.5. Rủi ro của lộ trình và cách giảm

| Rủi ro | Mức | Cách giảm |
|---|---|---|
| Đợt 0 tiêu hết thời gian mà không thêm được tính năng nào để demo | **Cao** | Báo cáo T1–T4 như "kiểm thử và sửa lỗi toàn vẹn dữ liệu" — đó vẫn là nội dung tốt, và nếu đã có tiến triển thì có thể cắt bớt sang Đợt 1 (A5 rất rẻ, demo được ngay) |
| A2 (lô/hạn dùng) đội chi phí vượt 8 ngày | **Cao** | Chia đôi: làm **chỉ bảng `product_batches` + cảnh báo hạn dùng**, chưa làm FEFO — được 60% giá trị với 40% công sức |
| A2 làm hai nguồn sự thật lệch nhau | **Cao** | Báo cáo đối chiếu bắt buộc; hoặc chỉ làm cảnh báo hạn dùng mà không phân rã tồn theo lô |
| A3/A4 làm trên nền tồn kho còn lỗi (T1/T2 chưa sửa) | **Cao** | **Không bắt đầu A4 trước khi T1 và T2 xong** — đây là ràng buộc cứng |
| Thêm bảng mới khi còn `synchronize: true` làm mất dữ liệu | **Cao** | **C1 làm ngay đầu Đợt 2**, trước bảng mới đầu tiên |
| Thời gian còn ít mà dự án đang chạy nhiều thay đổi | Trung bình | Mỗi đợt kết thúc ở trạng thái **chạy được và có tài liệu**, không để dở dang |

---

## 8. Khuyến nghị đưa nội dung vào báo cáo đồ án

### 8.1. Nên đặt ở đâu

| Vị trí trong báo cáo | Nội dung nên đưa | Lý do |
|---|---|---|
| **Chương 2, mục 2.9.3** (đã có) | **Thay thế** bảng 7 dòng hiện tại bằng bảng tổng hợp ngắn của tài liệu này (nhóm A, mã, công sức) | Tránh trùng lặp; mục 2.9.3 hiện chỉ là danh sách, chưa có phân tích |
| **Chương 3 — Kết luận và hướng phát triển** | Toàn bộ tài liệu này, hoặc các mục 3, 4, 7 | Đây là chỗ tự nhiên nhất cho "hướng phát triển" |
| **Phụ lục** | Mục 3 (nợ kỹ thuật) và mục 10 (bảng đối chiếu mã nguồn) | Chi tiết kỹ thuật, phù hợp phụ lục hơn là thân bài |
| **Chương 2, mục 2.8.4 (kiểm thử)** | Các lỗi T1–T10 như **kết quả kiểm thử phát hiện lỗi** | Rất có lợi: biến "hạn chế" thành "đã kiểm thử và phát hiện" |

**Khuyến nghị quan trọng:** **không** dán nguyên xi cả tài liệu vào một chỗ. Cách hiệu quả nhất là **chia ba**: phần nợ kỹ thuật đưa vào mục kiểm thử (vì đó là kết quả kiểm thử), phần tính năng nghiệp vụ đưa vào chương kết luận, phần chi tiết kỹ thuật đưa vào phụ lục.

### 8.2. Cách viết mục "Hướng phát triển" cho gọn và có sức nặng

Ba nguyên tắc:

1. **Không liệt kê dài.** Một bảng 7–10 dòng có cột "công sức" và "vì sao phù hợp với tạp hoá" mạnh hơn ba trang liệt kê.
2. **Mỗi tính năng nêu một câu lợi ích nghiệp vụ, không nêu tên công nghệ.** Viết "cảnh báo hàng sắp hết hạn để không bán hàng quá date", không viết "thêm bảng `product_batches` với FEFO".
3. **Nêu rõ cái gì phải làm trước.** Câu "trước khi thêm tính năng, cần sửa ba lỗi toàn vẹn dữ liệu" thể hiện tư duy kỹ sư trưởng thành, và đó thường là điểm cộng lớn hơn việc có thêm tính năng.

### 8.3. Cách dùng phần nợ kỹ thuật để ghi điểm

Phần T1–T10 là **tài sản lớn nhất** của tài liệu này, vì nó chứng minh ba điều mà hội đồng đánh giá cao:

1. **Hiểu sâu hệ thống mình viết** — biết chính xác dòng nào gây lỗi, kịch bản nào làm lỗi.
2. **Tư duy phản biện với chính mình** — tự tìm ra lỗi trong sản phẩm của mình thay vì chỉ trình bày ưu điểm.
3. **Hiểu nguyên tắc toàn vẹn dữ liệu** — biết rằng hai giao dịch đồng thời có thể phá vỡ ràng buộc, biết rằng comment nói "có retry" không có nghĩa là có retry.

Cách trình bày đề nghị: một bảng 10 dòng ở phụ lục, và **hai đoạn văn** trong chương kết luận nói rõ: *"quá trình kiểm thử phát hiện ba lỗi có thể làm mất tồn kho; các lỗi này đã được ghi nhận và đề xuất cách sửa, là ưu tiên trước khi mở rộng tính năng."*

Nếu **đã sửa thực tế** một vài lỗi trong số này, đó là nội dung mạnh nhất của cả báo cáo. Bảng ở mục 7.3 cho biết sửa được gì trong 1 tuần.

---

## 9. Kết luận

### 9.1. Trả lời câu hỏi nghiên cứu

**Hệ thống còn có thể phát triển được những gì?**
Khảo sát xác định được **30 hạng mục** có thể triển khai: 10 nợ kỹ thuật phải sửa (nhóm T), 7 tính năng nghiệp vụ kho và tạp hoá (nhóm A), 6 nhóm tính năng bán hàng và vận hành quầy (nhóm B), và 7 hạng mục hạ tầng kỹ thuật (nhóm C). Tổng công sức ước lượng **67 người-ngày** (14 + 25 + 13,5 + 14,5), không tính trùng.

**Cái nào thực sự thuộc nghiệp vụ kho và tạp hoá?**
Bảy tính năng nhóm A, trong đó ba tính năng có tính đặc thù cao nhất — tức là **không thể áp dụng cho phần mềm khác mà chỉ tạp hoá cần**:

- **A2 — quản lý lô và hạn sử dụng**: chỉ có nghĩa với hàng thực phẩm.
- **A1 — kiểm kê và điều chỉnh tồn**: nghiệp vụ định kỳ bắt buộc của cửa hàng bán lẻ.
- **A5 — ngưỡng tồn tối thiểu theo từng mặt hàng**: cần vì nhịp bán mỗi mặt hàng rất khác nhau.

**Thứ tự nào hợp lý?**
Sửa nền trước. Ba lỗi toàn vẹn dữ liệu (T1, T2, T3) làm cho mọi báo cáo đặt lên trên chúng trở nên không đáng tin. Vì vậy **Đợt 0 phải là nhóm T**, rồi mới tới tính năng. Chi tiết ở mục 7.2.

**Phương án kỹ thuật là gì?**
Đã trình bày cho từng tính năng ở mục 4: bảng dữ liệu mới (đủ cột, kiểu, khoá ngoại), endpoint mới, luồng trạng thái, quyền theo vai trò, file cần sửa, công sức, rủi ro và tiêu chí nghiệm thu.

### 9.2. Ba kết luận quan trọng nhất

**1. Giá trị lớn nhất không nằm ở tính năng mới, mà ở ba lỗi đã có.**
Luồng trả hàng đang làm mất tồn kho (T1), hàm ghi sổ tồn kho có thể bị ghi đè khi hai quầy bán cùng lúc (T2), và việc duyệt chứng từ có thể trừ tồn hai lần (T3). Ba lỗi này **chỉ hơn 5 người-ngày để sửa**. Nếu đồ án chỉ làm được một việc, nên làm việc này — vì nó bảo vệ tính đúng đắn của toàn bộ phần còn lại.

**2. Khoảng trống lớn nhất về nghiệp vụ là giá vốn.**
Hệ thống biết doanh thu nhưng không có **một con số nào** về giá nhập — bảng `stock_import_items` thậm chí không có cột giá. Điều này khiến câu hỏi cơ bản nhất của người kinh doanh ("tháng này lãi bao nhiêu?") không thể trả lời. A3 + A4 giải quyết việc này trong 7 ngày (chưa kể T7 — điều kiện tiên quyết), và là hướng đi **có giá trị thực tiễn cao nhất** sau khi đã sửa nền.

**3. Có ba tính năng gần như miễn phí vì backend đã sẵn.**
`GET /dashboard/revenue-trend` đã viết xong nhưng giao diện không gọi (B5, 1 ngày); CSS in đã có nhưng không có lệnh `window.print()` (B1, 1 ngày); ngưỡng tồn đã có trong backend nhưng chỉ là hằng số (A5, 2 ngày). Tổng 4 ngày để có ba tính năng nhìn thấy rõ. Nên làm **ngay từ đầu** để có kết quả trình diễn được, trong khi nhóm T vẫn đang được xử lý song song.

### 9.3. Khuyến nghị cuối cùng

| Ưu tiên | Việc | Thời gian |
|---|---|---|
| **1** | Sửa T1, T2, T3 — ba lỗi toàn vẹn dữ liệu nghiêm trọng nhất | 5,5 ngày |
| **2** | Làm A5, B1, B5 — ba tính năng rẻ, demo được ngay | 4 ngày |
| **3** | Sửa T4, T5, T6, T8, T9 — các lỗi còn lại của nhóm T | 4 ngày |
| **4** | Làm A1 (kiểm kê) — tính năng nghiệp vụ ấn tượng nhất | 3 ngày |
| **5** | Làm C1 (migration) **trước** mọi bảng mới tiếp theo | 2 ngày |
| **6** | Làm A3 + A4 (nhà cung cấp, giá vốn, lãi lỗ) — T7 phải xong trước | 7 ngày |
| **7** | Làm A2 + A7 (lô, hạn dùng, truy vết) — đặc thù tạp hoá | 10 ngày |
| **8** | Còn lại theo thời gian | — |

---

## 10. Phụ lục — Bảng đối chiếu căn cứ mã nguồn

Bảng dưới liệt kê mọi khẳng định kỹ thuật trong tài liệu, kèm vị trí chính xác để kiểm chứng. Cột **Đã kiểm chứng** ghi cách xác minh.

### 10.1. Căn cứ cho nhóm T (nợ kỹ thuật)

| Mã | Khẳng định | Vị trí | Đã kiểm chứng |
|---|---|---|---|
| T1 | Duyệt trả hàng trừ đủ `item.baseQuantity` khỏi tồn cửa hàng | `src/modules/returns/returns.service.ts:193-205` | Đọc mã nguồn |
| T1 | Xác nhận trả hàng cộng tồn kho theo `receivedBaseQuantity` | `src/modules/returns/returns.service.ts:286-295` | Đọc mã nguồn |
| T1 | `received` mặc định bằng `item.quantity` khi thiếu xác nhận | `src/modules/returns/returns.service.ts:258` | Đọc mã nguồn |
| T1 | Enum giao dịch không có giá trị hao hụt/điều chỉnh | `src/common/enums/inventory-transaction-type.enum.ts:6-13` | Đọc mã nguồn |
| T1 | DTO xác nhận cho phép bỏ trống danh sách dòng | `src/modules/returns/dto/confirm-return.dto.ts:40-44` | Đọc mã nguồn |
| T1 | Luồng xuất kho có xử lý thiếu hụt, luồng trả hàng không có | `src/modules/deliveries/deliveries.service.ts:355-418` | Đọc mã nguồn |
| T2 | `adjustStock` đọc trị số rồi ghi giá trị tuyệt đối | `src/modules/inventories/inventories.service.ts:154-174` | Đọc mã nguồn |
| T2 | `Inventory` không có `@VersionColumn`, có ràng buộc duy nhất | `src/entities/inventory.entity.ts:19-51` | Đọc mã nguồn |
| T2 | Không có `FOR UPDATE` / `pessimistic_write` ở hàm ghi tồn | `src/modules/inventories/inventories.service.ts:146-189` | Đọc mã nguồn |
| T3 | Kiểm tra trạng thái trước khi mở transaction, không đọc lại bên trong | `src/modules/deliveries/deliveries.service.ts:226-242` | Đọc mã nguồn |
| T3 | Cùng mẫu ở duyệt trả hàng | `src/modules/returns/returns.service.ts:182-193` | Đọc mã nguồn |
| T3 | Cùng mẫu ở huỷ phiếu bán | `src/modules/sales/sales.service.ts:287-312` | Đọc mã nguồn |
| T4 | `generateCode` dùng `count + 1` | `src/modules/sales/sales.service.ts:504-522` | Đọc mã nguồn |
| T4 | Comment nói "sẽ thử lại" nhưng **không có retry** trong mã | `src/modules/sales/sales.service.ts:504-521` | Đọc mã nguồn |
| T4 | Cùng công thức ở 4 service khác | `deliveries.service.ts:446-459`, `returns.service.ts:383-396`, `requisitions.service.ts:305-318`, `stock-imports.service.ts:186-199` | Đọc mã nguồn |
| T4 | Cột `code` có ràng buộc duy nhất | `src/entities/sale.entity.ts:27` | Đọc mã nguồn |
| T5 | Kiểm tra tồn tại phiếu xuất **không lọc trạng thái** | `src/modules/deliveries/deliveries.service.ts:160-168` | Đọc mã nguồn |
| T5 | Huỷ phiếu xuất không trả đề nghị về trạng thái trước | `src/modules/deliveries/deliveries.service.ts:420-433` | Đọc mã nguồn |
| T5 | Đề nghị chỉ huỷ được khi `PENDING` | `src/modules/requisitions/requisitions.service.ts:246-248` | Đọc mã nguồn |
| T5 | Duyệt đề nghị đặt `APPROVED` kể cả khi mọi số duyệt bằng 0 | `src/modules/requisitions/requisitions.service.ts:201` | Đọc mã nguồn |
| T6 | Tạo phiếu bổ sung không kiểm tra đã có phiếu bổ sung chưa | `src/modules/deliveries/deliveries.service.ts:355-418` | Đọc mã nguồn |
| T7 | `StockImport` không có `status`/`approvedBy`/`approvedAt` | `src/entities/stock-import.entity.ts:18-46` | Đọc mã nguồn |
| T7 | Controller nhập kho chỉ có GET, GET/:id, POST | `src/modules/stock-imports/stock-imports.controller.ts:27-43` | Đọc mã nguồn |
| T7 | Cộng tồn ngay trong transaction tạo phiếu | `src/modules/stock-imports/stock-imports.service.ts:107-145` | Đọc mã nguồn |
| T7 | DTO chặn số lượng âm nên không thể đảo bằng phiếu âm | `src/modules/stock-imports/dto/create-stock-import.dto.ts:29-31` | Đọc mã nguồn |
| T8 | Lỗi không phải `HttpException` trả nguyên `exception.message` | `src/exceptions/http-exception.filter.ts:42-44` | Đọc mã nguồn |
| T9 | `saleDate` chỉ có `@IsDateString()`, không có biên | `src/modules/sales/dto/create-sale.dto.ts:19-21` | Đọc mã nguồn |
| T9 | Ngày "hôm nay" tính theo múi giờ tiến trình Node | `src/modules/sales/sales.service.ts:500-502` | Đọc mã nguồn |
| T9 | Cơ sở dữ liệu ghim múi giờ `+07:00` | `src/app.module.ts:59` | Đọc mã nguồn |
| T10 | Chọn kho bằng `order: { id: 'ASC' }`, lấy kho đầu tiên | `src/modules/deliveries/deliveries.service.ts:170-176` | Đọc mã nguồn |
| T10 | Cùng cách chọn kho ở luồng trả hàng | `src/modules/returns/returns.service.ts:150-156` | Đọc mã nguồn |
| T10 | Cho phép gán quản lý kho vào một kho cụ thể | `src/modules/users/users.service.ts:196-204` | Đọc mã nguồn |
| T10 | Duyệt/xác nhận không so `warehouseId` với kho của người dùng | `deliveries.service.ts:225-263`, `returns.service.ts:181-215` | Đọc mã nguồn |

### 10.2. Căn cứ cho nhóm A (tính năng nghiệp vụ)

| Mã | Khẳng định | Vị trí | Đã kiểm chứng |
|---|---|---|---|
| A1 | Ngưỡng tồn là hằng số cứng trong mã | `src/modules/dashboard/dashboard.service.ts:27` | Đọc mã nguồn |
| A1 | Không có bảng kiểm kê, không có enum điều chỉnh | `src/common/enums/inventory-transaction-type.enum.ts:6-13` | Đọc mã nguồn |
| A1 | Mọi thay đổi tồn đi qua `adjustStock` | `src/modules/inventories/inventories.service.ts:146-189` | Đọc mã nguồn |
| A2 | Không có bảng lô, không có hạn sử dụng | `src/entities/` (18 entity, không có lô) | Liệt kê entity |
| A2 | Lý do trả chỉ có một giá trị enum `EXPIRED` | `src/common/enums/return-reason.enum.ts` | Đọc mã nguồn |
| A3 | `stock_import_items` **không có cột giá** | `src/entities/stock-import-item.entity.ts:18-62` | Đọc mã nguồn |
| A3 | `delivery_items` cũng không có cột giá | `src/entities/delivery-item.entity.ts:18-85` | Đọc mã nguồn |
| A3 | `sale_items` có `unitPrice` nhưng là giá bán | `src/entities/sale-item.entity.ts:61-68` | Đọc mã nguồn |
| A4 | Doanh thu được snapshot đúng (đối chiếu tốt để học theo) | `src/entities/sale.entity.ts:47-55`, `sale-item.entity.ts:61-68` | Đọc mã nguồn |
| A4 | Báo cáo cơ cấu nhóm hàng dùng **giá hiện tại**, không snapshot | `src/modules/dashboard/dashboard.service.ts:196-200` | Đọc mã nguồn |
| A5 | Ba chỗ hard-code số 20 ở giao diện tồn kho | `inventories.js:69`, `inventories.js:80`, `inventories.html:23` | Đọc mã nguồn |
| A5 | Lọc tồn thấp chạy **sau** phân trang | `public/assets/js/pages/inventories.js:62-72` | Đọc mã nguồn |
| A5 | Backend không có tham số lọc tồn thấp | `src/modules/inventories/dto/query-inventories.dto.ts:9-36` | Đọc mã nguồn |
| A5 | Badge "Hoạt động" dùng để hiển thị trạng thái tồn | `public/assets/js/pages/inventories.js:80` | Đọc mã nguồn |
| A6 | Không có chứng từ chuyển kho | 65 endpoint, không có chuyển kho | Liệt kê endpoint |
| A6 | Trả hàng rồi cấp lại là đường duy nhất hiện có | `returns.service.ts`, `deliveries.service.ts` | Đọc mã nguồn |
| A7 | Không có endpoint truy vết | 65 endpoint | Liệt kê endpoint |

### 10.3. Căn cứ cho nhóm B và C

| Mã | Khẳng định | Vị trí | Đã kiểm chứng |
|---|---|---|---|
| B1 | Có `@media print` nhưng **không có** `window.print()` | `public/assets/css/main.css`; tìm `window.print` trong `public/` → 0 kết quả | Tìm kiếm |
| B1 | Hoá đơn chỉ tồn tại trong modal Bootstrap | `public/sales.html:13` | Đọc mã nguồn |
| B2 | Không có trường mã vạch | tìm `barcode` trong `src/` và `public/` → 0 kết quả | Tìm kiếm |
| B2 | Chọn hàng bằng danh sách thả xuống | `public/assets/js/pages/sales.js:271-274` | Đọc mã nguồn |
| B3 | `Sale` không có cột thanh toán, ca làm việc | `src/entities/sale.entity.ts:22-95` | Đọc mã nguồn |
| B4 | Không có `Blob`/download/`createObjectURL` | tìm trong `public/` → 0 kết quả | Tìm kiếm |
| B5 | Backend đã có endpoint xu hướng doanh thu | `src/modules/dashboard/dashboard.controller.ts:39-46`, `dashboard.service.ts:156-179` | Đọc mã nguồn |
| B5 | Giao diện **không gọi** endpoint đó | tìm `revenue-trend` trong `public/` → 0 kết quả | Tìm kiếm |
| B5 | "Biểu đồ" chỉ là thanh tiến trình CSS | `public/assets/js/pages/dashboard.js:145`, `:191` | Đọc mã nguồn |
| B6 | Không có `type="file"` (không nhập được CSV) | tìm trong `public/` → 0 kết quả | Tìm kiếm |
| B6 | Không có checkbox chọn dòng để thao tác hàng loạt | tìm `type="checkbox"` → chỉ có trường `isActive` của form | Tìm kiếm |
| C1 | `synchronize: true` ở hai nơi | `src/app.module.ts:56`, `src/database/data-source.ts:21` | Đọc mã nguồn |
| C1 | Không có thư mục migration | `src/database/` chỉ có `create-database.ts`, `data-source.ts`, `seeds/` | Liệt kê thư mục |
| C2 | Không có Swagger | tìm `swagger` trong `src/` → 0 kết quả | Tìm kiếm |
| C3 | CORS chấp nhận mọi origin kèm credentials | `src/main.ts:26` | Đọc mã nguồn |
| C3 | Không có CSRF, không có rate limit | tìm `csrf`, `Throttler` → 0 kết quả | Tìm kiếm |
| C4 | Chỉ có 2 file spec, đều test hàm tiện ích | `src/common/utils/revenue.spec.ts`, `unit-conversion.spec.ts` | Liệt kê file |
| C4 | 13 service không có test | `src/modules/*/` không có `*.spec.ts` | Liệt kê file |
| C5 | Huỷ phiếu xuất không lưu ai/khi nào/vì sao | `src/modules/deliveries/deliveries.service.ts:429-430` | Đọc mã nguồn |
| C5 | Huỷ phiếu bán **có** lưu đầy đủ (đối chiếu tốt) | `src/entities/sale.entity.ts:65-73`, `sales.service.ts:326-331` | Đọc mã nguồn |
| C5 | DTO huỷ phiếu bán bắt buộc lý do | `src/modules/sales/dto/cancel-sale.dto.ts` | Đọc mã nguồn |
| C6 | `test:e2e` trỏ tới file không tồn tại | `package.json:17`; `./test/jest-e2e.json` không có | Kiểm tra đường dẫn |
| C6 | Cấu hình jest đặt `rootDir: "src"` | `package.json:69-70` | Đọc mã nguồn |
| C7 | Dashboard chèn tên sản phẩm/cửa hàng không escape | `public/assets/js/pages/dashboard.js:140`, `:163-166`, `:188` | Đọc mã nguồn |
| C7 | Các trang khác **có** dùng `escapeHtml` (đối chiếu) | `public/assets/js/pages/products.js:94-96` | Đọc mã nguồn |

### 10.4. Căn cứ về phạm vi và roadmap đã tuyên bố

| Khẳng định | Vị trí |
|---|---|
| Dự án đã tuyên bố để ngoài phạm vi: nhà cung cấp, máy in/máy quét, lô và hạn dùng, ca làm việc | `docs/chuong-2-phan-tich-thiet-ke.md:58-63` |
| Roadmap đã nêu: kiểm kê kho, nhà cung cấp, báo cáo Excel/PDF, ca làm việc, migration | `README.md:436-444` |
| Mục 2.9.3 của Chương 2 đã có bảng 7 dòng "hướng phát triển" | `docs/chuong-2-phan-tich-thiet-ke.md:2620-2630` |
| Nguyên tắc "mọi thay đổi tồn kho phải có chứng từ" (N01) | `docs/chuong-2-phan-tich-thiet-ke.md:105` |
| Nguyên tắc "biết ai làm gì, lúc nào, vì sao" (N06) | `docs/chuong-2-phan-tich-thiet-ke.md:110` |
| Quyết định snapshot giá để doanh thu lịch sử không đổi (đối chiếu cho A4) | `docs/chuong-2-phan-tich-thiet-ke.md:2608` |
| Quyết định một điểm ghi sổ `adjustStock` cho mọi biến động tồn | `docs/chuong-2-phan-tich-thiet-ke.md:2609` |

---

> **Ghi chú về tài liệu này:** toàn bộ số liệu, tên bảng, tên cột, tên endpoint và số dòng được đối chiếu trực tiếp với mã nguồn đang chạy trong `src/` và `public/`. Mọi đề xuất thiết kế bảng chỉ là **đề xuất trên giấy** — chưa có thay đổi nào được áp dụng vào cơ sở dữ liệu hay mã ứng dụng.