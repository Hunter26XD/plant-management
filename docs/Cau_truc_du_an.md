# Cấu trúc dự án

``` text
plant-management/
│
├── .github/             # GitHub Actions, PR templates
│
├── docs/                # Tài liệu dự án và quy ước nhóm
│
├── frontend/
│   ├── public/           # Tài nguyên tĩnh
│   └── src/
│       ├── pages/        # Các màn hình chính
│       ├── components/   # Thành phần giao diện dùng chung
│       ├── modules/
│       │   ├── stores/         # Quản lý cửa hàng
│       │   ├── employees/      # Quản lý nhân viên
│       │   ├── plants/         # Danh mục cây cảnh
│       │   ├── products/       # Sản phẩm kinh doanh
│       │   ├── inventory/      # Quản lý tồn kho
│       │   ├── purchasing/     # Nhập hàng
│       │   ├── sales/          # Bán hàng
│       │   ├── customers/      # Quản lý khách hàng
│       │   └── consultations/  # Tư vấn khách hàng
│       └── services/     # Kết nối API
│
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       # Định nghĩa cấu trúc CSDL
│   │   └── migrations/         # Lịch sử thay đổi CSDL
│   └── src/
│       ├── config/             # Cấu hình hệ thống
│       ├── middlewares/        # Xác thực, phân quyền
│       ├── modules/
│       │   ├── auth/           # Đăng nhập, xác thực
│       │   ├── roles/          # Vai trò và quyền hạn
│       │   ├── stores/         # Quản lý cửa hàng
│       │   ├── employees/      # Quản lý nhân viên
│       │   ├── plants/         # Dữ liệu cây cảnh
│       │   ├── products/       # Sản phẩm kinh doanh
│       │   ├── inventory/      # Quản lý tồn kho
│       │   ├── suppliers/      # Nhà cung cấp
│       │   ├── purchasing/     # Nhập hàng
│       │   ├── sales/          # Bán hàng
│       │   ├── customers/      # Khách hàng
│       │   └── consultations/  # Tư vấn khách hàng
│       ├── app.ts              # Khởi tạo Express, middleware và routes
│       └── server.ts           # Khởi động HTTP server
│
├── .env.example               # Biến môi trường mẫu
├── .gitignore
└── README.md
```

## Mô tả cấu trúc hệ thống

### 2.1. Tầng giao diện (Frontend)

Được xây dựng bằng React và TypeScript, phục vụ chủ cửa hàng và nhân
viên trong quá trình vận hành hoạt động kinh doanh.

Cung cấp giao diện quản lý cửa hàng, nhân viên, cây cảnh, sản phẩm, nhập
hàng, bán hàng và tồn kho. Đồng thời hỗ trợ tra cứu thông tin cây cảnh,
điều kiện sinh trưởng và hướng dẫn chăm sóc để nhân viên có thể tư vấn
trực tiếp cho khách hàng.

### 2.2. Tầng nghiệp vụ và API (Backend)

Được xây dựng bằng Node.js, Express.js và TypeScript, chịu trách nhiệm
xử lý các nghiệp vụ của hệ thống thông qua REST API.

Bao gồm xác thực người dùng, phân quyền theo vai trò, kiểm soát phạm vi
dữ liệu theo từng cửa hàng, quản lý nhập hàng, bán hàng và tồn kho. Đảm
bảo tính nhất quán dữ liệu, hạn chế tình trạng tồn kho âm và lưu trữ
lịch sử giao dịch để phục vụ việc kiểm tra, đối soát.

### 2.3. Tầng dữ liệu và tài liệu (Database & Documentation)

Sử dụng PostgreSQL để lưu trữ dữ liệu có cấu trúc như thông tin doanh nghiệp,
cửa hàng, nhân viên, cây cảnh, sản phẩm, khách hàng, nhà cung cấp, đơn
hàng và các giao dịch kho.

Sử dụng Prisma ORM để hỗ trợ tương tác với cơ sở dữ liệu, quản lý cấu
trúc bảng và các thay đổi dữ liệu thông qua migrations. Các tài liệu đặc
tả yêu cầu, thiết kế hệ thống và quy ước làm việc nhóm được lưu trữ
trong thư mục `docs/`.
