# Flow Logo Remover

Ứng dụng web **100% client-side (offline trên trình duyệt)** chuyên dùng để **xóa watermark ngôi sao 4 cánh (Google Flow / Gemini)** và giữ nguyên toàn bộ metadata gốc của ảnh khi xuất cùng định dạng.

![Giao diện chính Flow Logo Remover — So sánh Trước / Sau](./docs/images/studio-split.png)

## So sánh Trước / Sau (Phóng to 3× vùng góc logo)

Ảnh mẫu dưới đây minh họa quá trình tự động nhận diện tâm, bán kính, độ mở cánh sao và khôi phục nền bằng **Reverse Alpha Blending + Làm mịn viền giữ nét** trong khi vẫn giữ nguyên metadata gốc:

![So sánh Trước / Sau khi xóa logo Flow](./docs/images/before-after-grid.png)

## Chế độ Soi góc logo 4× & Tinh chỉnh thủ công

Chế độ **Soi góc logo 4×** chia đôi trực tiếp ngay tại tâm watermark để đối chiếu từng pixel Trước / Sau, đồng thời hỗ trợ kéo khung tâm màu xanh nếu cần tinh chỉnh tọa độ thủ công:

![Chế độ Soi góc logo 4× trên Flow Logo Remover](./docs/images/studio-loupe.png)

## Tính năng chính

- **Chỉ tập trung xóa logo**: Không xóa metadata (giữ nguyên EXIF, XMP, C2PA, PNG chunks... khi xuất đúng định dạng gốc).
- **Tự động nhận diện watermark**: Dò chính xác tâm, bán kính, độ mở cánh sao và độ mờ (alpha) trên nhiều độ phân giải (1K, 2K, 4K).
- **Xóa logo giữ nguyên chi tiết nền**: Dùng Reverse Alpha Blending kết hợp làm mịn viền giữ nét (edge-preserving perimeter healing).
- **Xem trước trực quan**:
  - Thanh trượt **So sánh Trước / Sau (Split)**
  - **Soi góc logo 4×** hỗ trợ kéo trực tiếp khung tâm để tinh chỉnh tọa độ
- **Xử lý hàng loạt**: Kéo thả nhiều ảnh hoặc cả thư mục, xuất từng ảnh, tải về file **ZIP**, hoặc lưu trực tiếp vào thư mục (trên Chrome/Edge).

## Cách 1 — Dùng trực tiếp trên Web & Điện thoại (iPhone / Android)

Mở trực tiếp trên trình duyệt (Chrome, Safari...) thông qua **GitHub Pages**, không cần cài đặt:

- Link web: **https://taluv.github.io/Flow-Logo-Remover/**
- Xử lý **100% trực tiếp trên máy / điện thoại**, không gửi ảnh lên server.
- Trên **iPhone (Safari)** hoặc **Android (Chrome)**: hỗ trợ bấm **Thêm vào màn hình chính (Add to Home Screen)** để dùng như ứng dụng, kéo thanh so sánh / tâm logo bằng cảm ứng và dùng nút **Lưu vào Ảnh / Chia sẻ** để lưu thẳng vào thư viện ảnh.

## Cách 2 — Chạy ngay bằng 1 file duy nhất (Offline trên máy tính)

Phù hợp nhất để gửi file trực tiếp hoặc mở khi không có mạng trên máy tính:

1. Tải file [`Flow-Logo-Remover.html`](./Flow-Logo-Remover.html) (bấm vào tên file trên GitHub rồi chọn **Download raw file** `↓`, hoặc tải cả ZIP rồi giải nén).
2. **Bấm đúp chuột** vào `Flow-Logo-Remover.html` để mở trực tiếp bằng Chrome / Edge / Firefox — chạy 100% offline, không cần cài Node.js hay chạy `start.bat`.

## Cách 3 — Chạy trên máy bằng Node.js (Local)

```bash
npm install
npm run dev
```

Hoặc trên Windows, giải nén thư mục rồi chạy trực tiếp file `start.bat`.

Build bản production (`dist/`) hoặc đóng gói lại 1 file HTML độc lập (`Flow-Logo-Remover.html`):

```bash
npm run build
npm run build:singlefile
```

## Deploy miễn phí (Vercel / Cloudflare Pages / Netlify / GitHub Pages)

Kết nối repository này với nền tảng bạn chọn và dùng cấu hình mặc định của Vite:

- **Build command**: `npm run build`
- **Output directory**: `dist`
