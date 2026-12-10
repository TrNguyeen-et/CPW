# CPW Scanner — "Định Giá Bền Vững"

Công cụ mua sắm có trách nhiệm dành cho sinh viên TP.HCM: kiểm tra độ bền qua đánh giá thực tế và tính chi phí mỗi lần mặc (**Cost-Per-Wear**) trước khi bấm mua từ video/livestream.

---

## 1. Vấn đề & Giải pháp

* **Vấn đề:** Sinh viên TP.HCM thường bấm mua nhanh qua link affiliate khi xem video/livestream mà chưa kịp lọc phản hồi tiêu cực về độ bền hoặc ước tính chi phí sử dụng thực tế.
* **Giải pháp:**
  1. **Quét từ khóa chất lượng trên đánh giá 1–2 sao:** Tổng hợp tần suất các từ khóa (*mỏng, xù lông, giãn, phai màu, sai phom, đứt chỉ...*) theo tỷ lệ `n/N` trên **tổng số đánh giá `N`**, tách riêng lỗi giao hàng/đóng gói (`BR3`), ẩn kết luận khi `N < 20` (`BR1`).
  2. **Bộ tính Cost-Per-Wear (CPW) nhanh:** Cho phép nhập số lần mặc dự kiến, phí giặt/sửa và giá bán lại để tính chi phí mỗi lần mặc ngay cạnh giá niêm yết.
  3. **Gợi ý thay thế có cân nhắc:** Đề xuất local brand hoặc đồ secondhand tuyển chọn tại TP.HCM, gắn nhãn nguồn minh bạch (*Tự chọn độc lập / Affiliate / Đối tác tài trợ*).
* **Ứng xử truyền thông đa phương tiện:** Minh bạch nhãn quảng cáo/affiliate; ghi rõ điều kiện ánh sáng – kích thước – chất liệu; dùng câu chữ trung tính, không đánh tráo trải nghiệm cá nhân thành chuẩn mực chung.

---

## 2. Cấu trúc dự án

```text
├── src/
│   ├── types/cpw.ts              # Kiểu dữ liệu & quy tắc nghiệp vụ
│   ├── engine/analyzer.ts        # Chuẩn hóa tiếng Việt/teencode, phân loại & tính CPW
│   ├── engine/analyzer.test.ts   # Unit test (Vitest)
│   ├── data/mockProducts.ts      # Dữ liệu mẫu & gợi ý local brand / 2hand TP.HCM
│   └── components/               # Giao diện Web Mobile-First (4 tab)
├── extension/
│   ├── manifest.json             # Chrome Extension Manifest V3
│   ├── contentExtractor.ts       # Đọc dữ liệu thật trên tab Shopee / Lazada / TikTok
│   ├── contentScript.ts          # Nút nổi CPW Scanner ngay trên trang TMĐT
│   ├── aiReviewer.ts             # Tích hợp Gemini API (tùy chọn)
│   └── popup.tsx                 # Giao diện popup Extension
├── public/
│   └── cpw-scanner-extension.zip # Gói Extension đóng sẵn để tải từ Web App
└── CPW Scanner tong quan va use case.png
```

---

## 3. Hướng dẫn chạy trên máy (Local)

Yêu cầu: **Node.js >= 18**.

```bash
# 1. Cài đặt thư viện
npm install

# 2. Chạy unit test
npm test

# 3. Chạy Web App (http://127.0.0.1:5173/)
npm run dev

# 4. Build Web App & Chrome Extension
npm run build
npm run build:extension
```

---

## 4. Cài đặt Chrome / Edge Extension

> **Lưu ý bảo mật trình duyệt:** Chrome/Edge không cho phép website tự cài extension âm thầm nếu chưa đưa lên Chrome Web Store. Bạn có thể tải gói `.zip` ngay trên Web App (nút **Cài Extension**) hoặc dùng trực tiếp thư mục `dist-extension/`.

1. Tải và giải nén `public/cpw-scanner-extension.zip` (hoặc build ra `dist-extension/`).
2. Mở `chrome://extensions` (hoặc `edge://extensions`).
3. Bật **Developer mode** (góc trên bên phải).
4. Bấm **Load unpacked** và chọn thư mục vừa giải nén.
5. Truy cập **Shopee**, **Lazada** hoặc **TikTok Shop** → nút nổi **CPW Scanner** sẽ xuất hiện ở góc phải màn hình (và có thể mở popup trên thanh tiện ích để dùng thêm **Gemini AI**).

---

## 5. Deploy Web App lên Internet (Miễn phí)

1. Push repo này lên **GitHub**.
2. Đăng nhập [Vercel](https://vercel.com/) hoặc [Netlify](https://www.netlify.com/), chọn **Import Git Repository**.
3. Giữ nguyên cấu hình mặc định của Vite (`Build command: npm run build`, `Output directory: dist`) và bấm **Deploy**.
