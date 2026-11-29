/**
 * Áp trạng thái thu gọn sidebar trước khi trình duyệt vẽ khung đầu tiên.
 *
 * Script này chạy đồng bộ trong <head> nên class đã có sẵn khi CSS được áp,
 * nhờ đó không còn cảnh sidebar hiện ra ở dạng mở rồi mới thu vào mỗi khi
 * chuyển trang. layout.js sẽ gỡ class này sau khi dựng xong giao diện.
 */
(function () {
  try {
    if (window.localStorage.getItem('erp-sidebar-collapsed') === '1') {
      document.documentElement.classList.add('erp-boot-collapsed');
    }
  } catch (error) {
    // Trình duyệt chặn localStorage: bỏ qua, giao diện vẫn chạy bình thường.
  }
})();
