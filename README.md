# FlowLogo

Ứng dụng web **100% client-side (offline trên trình duyệt)** chuyên dùng để **xóa watermark ngôi sao 4 cánh (Google Flow / Gemini)** và giữ nguyên toàn bộ metadata gốc của ảnh khi xuất cùng định dạng.

## Tính năng chính

- **Chỉ tập trung xóa logo**: Không xóa metadata (giữ nguyên EXIF, XMP, C2PA, PNG chunks... khi xuất đúng định dạng gốc).
- **Tự động nhận diện watermark**: Dò chính xác tâm, bán kính, độ mở cánh sao và độ mờ (alpha) trên nhiều độ phân giải (1K, 2K, 4K).
- **Xóa logo giữ nguyên chi tiết nền**: Dùng Reverse Alpha Blending kết hợp làm mịn viền giữ nét (edge-preserving perimeter healing).
- **Xem trước trực quan**:
  - Thanh trượt **So sánh Trước / Sau (Split)**
  - **Soi góc logo 4×** hỗ trợ kéo trực tiếp khung tâm để tinh chỉnh tọa độ
- **Xử lý hàng loạt**: Kéo thả nhiều ảnh hoặc cả thư mục, xuất từng ảnh, tải về file **ZIP**, hoặc lưu trực tiếp vào thư mục (trên Chrome/Edge).

## Chạy trên máy (Local)

```bash
npm install
npm run dev
```

Hoặc trên Windows, chạy trực tiếp file `start.bat`.

Build bản production:

```bash
npm run build
```

## Deploy miễn phí (Vercel / Cloudflare Pages / Netlify / GitHub Pages)

Kết nối repository này với nền tảng bạn chọn và dùng cấu hình mặc định của Vite:

- **Build command**: `npm run build`
- **Output directory**: `dist`
