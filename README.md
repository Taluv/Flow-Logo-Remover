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
