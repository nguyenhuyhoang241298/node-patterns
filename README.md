# PDF Reader

Đọc PDF trên web với mục lục, chuyển trang nhanh và zoom. File PDF được lưu trên
**Cloudflare R2**: tải lên ngay trong sidebar, danh sách và nội dung đọc trực tiếp từ R2.

Stack: Next.js 16, React 19, react-pdf, shadcn/ui, Tailwind CSS v4.

## Cài đặt

```bash
pnpm install
cp .env.example .env.local   # rồi điền các giá trị bên dưới
pnpm dev
```

| Biến                   | Ý nghĩa                                                   |
| ---------------------- | --------------------------------------------------------- |
| `R2_ACCOUNT_ID`        | Account ID của Cloudflare (trang R2 → Overview)           |
| `R2_ACCESS_KEY_ID`     | Access key của R2 API token (quyền Object Read & Write)   |
| `R2_SECRET_ACCESS_KEY` | Secret của token trên                                     |
| `R2_BUCKET`            | Tên bucket                                                |
| `UPLOAD_PASSWORD`      | Tuỳ chọn. Nếu đặt, phải nhập mật khẩu này mới upload được |

Nên đặt `UPLOAD_PASSWORD` khi deploy công khai, nếu không ai có link cũng upload được
vào bucket của bạn.

## Cấu hình CORS cho bucket

Trình duyệt upload (PUT) và đọc (GET) PDF trực tiếp từ R2 qua link ký sẵn, nên bucket
cần cho phép origin của app. Vào **R2 → bucket → Settings → CORS Policy** và dán:

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000", "https://your-domain.example"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": [
      "ETag",
      "Content-Length",
      "Content-Range",
      "Accept-Ranges"
    ],
    "MaxAgeSeconds": 3600
  }
]
```

Thay `https://your-domain.example` bằng domain thật khi deploy.

## Cách hoạt động

- File nằm trong bucket dưới prefix `pdfs/`. Tiêu đề lấy từ metadata của PDF lúc upload
  và lưu ở object metadata `title`.
- Trùng tên thì thêm hậu tố (`sach-1.pdf`), không ghi đè.
- Giới hạn 200 MB mỗi file. Link ký sẵn hết hạn sau 1 giờ.

| Route                       | Mô tả                                      |
| --------------------------- | ------------------------------------------ |
| `GET /api/pdfs`             | Danh sách PDF trong bucket                 |
| `POST /api/pdfs/upload-url` | Tạo link upload ký sẵn (kiểm tra mật khẩu) |
| `GET /api/pdfs/url?key=`    | Tạo link đọc ký sẵn cho một file           |

## Lệnh

- `pnpm dev`: chạy dev server
- `pnpm build`: build production
- `pnpm test`: chạy unit test (Vitest)
- `pnpm lint`, `pnpm typecheck`, `pnpm format`
