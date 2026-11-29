/**
 * Enum loại địa điểm lưu trữ hàng hoá.
 *
 * Mỗi địa điểm trong bảng `locations` là một kho hoặc một cửa hàng; loại địa điểm
 * quyết định nghiệp vụ nào được phép tác động lên nó: phiếu nhập kho chỉ nhận kho,
 * đề nghị cấp hàng và đơn bán chỉ áp dụng cho cửa hàng.
 */

export enum LocationType {
  /** Kho trung tâm: nơi nhập hàng đầu vào và xuất hàng đi các cửa hàng. */
  WAREHOUSE = 'WAREHOUSE',
  /** Cửa hàng: bán hàng tại quầy, nhận hàng từ kho và trả hàng về kho. */
  STORE = 'STORE',
}