# UI kit — Smart Home, chuyển thể cho tiếng Việt

Bản đặc tả dựa trên ảnh tham chiếu: hai màn hình điện thoại, nền xám rất nhạt, mặt nội dung trắng, chữ than và một điểm nhấn cam. Số đo dưới đây là giá trị dựng lại theo tỷ lệ ảnh, không phải thông số gốc của thiết kế.

## 1. Nền tảng

| Token | Giá trị | Sử dụng |
|---|---|---|
| `surface.canvas` | `#F0F0EC` | Nền màn hình, vùng biểu đồ |
| `surface.sheet` | `#FFFFFF` | Sheet nội dung, nút tròn sáng |
| `surface.subtle` | `#EFEFEB` | Ô chỉ số, nền biểu tượng |
| `surface.chip` | `#F3F3F3` | Chip chưa chọn |
| `ink.primary` | `#343434` | Tiêu đề, số liệu, icon |
| `ink.secondary` | `#707070` | Nội dung phụ cần đọc |
| `ink.decorative` | `#AAAAA8` | Chữ trang trí, không dùng cho thông tin thiết yếu |
| `border.default` | `#E4E4E2` | Viền thẻ, đường phân cách |
| `accent.orange` | `#F47721` | Trạng thái, lựa chọn và điểm biểu đồ |
| `accent.orangeText` | `#A83B00` | Chữ nhỏ trên nền sáng |
| `control.dark` | `#373737` | Nút tròn và tab đang chọn |

Cam trong ảnh có tương phản thấp với chữ trắng nhỏ. Để giữ đúng sắc cam mà vẫn dễ đọc, dùng chữ `#242424` trên nền cam cho nhãn nhỏ; nếu cần chữ trắng, chuyển nền sang `#B84300`. Không truyền đạt trạng thái chỉ bằng màu.

## 2. Kiểu chữ

**Be Vietnam Pro** là font chính: hỗ trợ tiếng Việt đầy đủ, sans-serif gần tinh thần hình mẫu. Dùng một họ font xuyên suốt; không cần thêm font trang trí. Nạp các độ đậm 400, 500, 600, 700; fallback `system-ui, sans-serif`. Bật `font-variant-numeric: tabular-nums` cho giờ, nhiệt độ và chỉ số.

| Vai trò | Cỡ / dòng | Độ đậm | Ví dụ |
|---|---|---|---|
| Số biểu đồ | 64 / 1 | 400 | 138°C |
| Lời chào | 32 / 0.98 | 700 | Chào buổi sáng |
| Tiêu đề trang / section | 24 / 1.2 | 600–700 | Nhiệt độ |
| Giá trị ô chỉ số | 32 / 1.1 | 400 | 04:18 |
| Tên thiết bị | 18 / 1.3 | 600 | Máy pha cà phê |
| Nội dung phụ | 16 / 1.35 | 400 | Đã kết nối |
| Chip / nhãn | 14 / 1.25 | 500–600 | Đang làm nóng |

Kiểm tra dấu ở các chuỗi “Nhiệt độ”, “Đang kết nối”, “Nguyên liệu sắp hết”; không cố định chiều cao dòng quá chặt cho tiếng Việt.

### Nội dung dưới tiêu đề

Không thêm câu mô tả chung hoặc câu dẫn ngay dưới tiêu đề trang và tiêu đề khu vực khi tiêu đề đã đủ rõ. Ví dụ, giữ “Chào buổi sáng” và bỏ “Đây là tình hình kho của cửa hàng hôm nay”; giữ “Nguyên liệu sắp hết” và bỏ câu giải thích lặp lại ý đó. Giữ lại nhãn chỉ số, đơn vị, trạng thái và hướng dẫn thực sự cần thiết để người dùng hiểu hoặc thao tác.

## 3. Lưới, khoảng cách và hình dạng

Thiết kế gốc được dựng trong khung gần **390 × 840 px**; chiều rộng thực tế co giãn theo viewport. Dùng lề ngang 20 px, khoảng cách cơ sở 4 px, các bước chính 8 / 12 / 16 / 20 / 24 / 32 px. Vùng nội dung trắng bo hai góc trên 40 px; thẻ chỉ số bo 20 px; thẻ danh sách bo 20 px, viền 1 px; chip bo tròn 999 px. Nút icon tròn 48–52 px. Không dùng bóng cho các thẻ bên trong; bóng mềm bên ngoài khung thiết bị chỉ dành cho ảnh trình bày.

## 4. Thành phần

- **Header lời chào:** hai dòng, dòng đầu màu than, dòng sau xám nhạt; hai nút icon tròn cạnh phải, một nền trắng và một nền than. Icon nét 1.75–2 px.
- **Sheet chính:** nền trắng phủ lên canvas; padding 20 px. Đầu sheet gồm tên thiết bị, chip trạng thái cam và nút thêm hình tròn ở góc phải.
- **Cặp thẻ chỉ số:** hai cột bằng nhau, cách 8 px; nền `surface.subtle`, nhãn trên trái, vòng tiến độ trên phải, giá trị lớn dưới trái. Vòng dùng track trắng và cung than, đầu nét tròn.
- **Hàng thiết bị:** nền trắng, viền mảnh, icon trong đĩa xám nhạt; tên và trạng thái xếp dọc; nút ba chấm cuối hàng. Vùng chạm ít nhất 44 × 44 px.
- **Thanh chọn thời gian:** nhãn xám trên canvas; mục chọn là pill than với chữ trắng. Đặt tên đầy đủ cho trình đọc màn hình, ví dụ “8 tháng”.
- **Biểu đồ:** lưới rất nhạt, đường than mảnh, vùng dưới đường chuyển xám nhẹ; điểm được chọn là vạch cam với halo nhạt. Luôn có giá trị văn bản đi kèm và bảng dữ liệu thay thế cho công nghệ hỗ trợ.
- **Chip nhiệt độ:** nền xám nhạt khi chưa chọn; nền cam khi chọn. Các chip là nút thật với `aria-pressed`, không chỉ đổi màu.
- **Hàng thành phần:** icon tròn, tên đậm, mô tả phụ và giá trị trong pill viền mảnh; các hàng ngăn bằng đường kẻ 1 px.

## 5. Hai bố cục mẫu

**Tổng quan:** status bar → lời chào + nút nhanh → sheet trắng với tên thiết bị và trạng thái → hai ô chỉ số → tiêu đề danh sách + “Xem tất cả” → các hàng thiết bị.

**Chi tiết:** status bar → quay lại / tiêu đề giữa / menu → bộ chọn thời gian → tháng và nhiệt độ lớn → biểu đồ → sheet trắng chứa chip nhiệt độ và danh sách thành phần. Trên màn hình nhỏ, cho nội dung cuộn tự nhiên; không cắt nội dung để ép theo khung ảnh.

## 6. Trạng thái và khả dụng

Mọi nút cần hover, pressed, disabled và focus-visible rõ ràng; viền focus 2 px `#343434` với khoảng cách 2 px. Nội dung chữ thông thường đạt tương phản tối thiểu 4.5:1; chữ lớn và biểu tượng chức năng tối thiểu 3:1. Nhãn xám nhạt trong ảnh chỉ dùng trang trí; với trạng thái có ý nghĩa dùng `ink.secondary` hoặc đậm hơn. Hỗ trợ phóng chữ, tên dài xuống dòng, thao tác bàn phím và giảm chuyển động. Biểu đồ và vòng tiến độ không phụ thuộc màu sắc để truyền thông tin.

## 7. Token CSS khởi điểm

```css
:root {
  --surface-canvas: #f0f0ec;
  --surface-sheet: #fff;
  --surface-subtle: #efefeb;
  --surface-chip: #f3f3f3;
  --ink-primary: #343434;
  --ink-secondary: #707070;
  --border-default: #e4e4e2;
  --accent: #f47721;
  --control-dark: #373737;
  --radius-sheet: 40px;
  --radius-card: 20px;
  --radius-pill: 999px;
  --space-page: 20px;
  --font-ui: 'Be Vietnam Pro', system-ui, sans-serif;
}
```

Font có thể tự lưu trữ để tránh phụ thuộc mạng; cần tải đúng các tệp có tập ký tự tiếng Việt và kiểm tra giấy phép phân phối trước khi đưa vào sản phẩm.
