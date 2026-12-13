# CPW Scanner — "Định Giá Bền Vững"

> Công cụ mua sắm có trách nhiệm dành cho sinh viên TP.HCM: quét từ khóa chất lượng trên đánh giá 1–2 sao và tính chi phí mỗi lần mặc (**Cost-Per-Wear**) trước khi bấm mua từ video/livestream.

---

## 1. Vấn đề & Giải pháp

* **Vấn đề giải quyết:** Sinh viên TP.HCM thường bấm mua nhanh qua link affiliate khi xem video/livestream mà chưa kịp lọc phản hồi tiêu cực về độ bền hoặc ước tính chi phí sử dụng thực tế.
* **Giải pháp:**
  1. **Quét từ khóa chất lượng trên đánh giá 1–2 sao:** Chuẩn hóa tiếng Việt có/không dấu & teencode, đếm tần suất từ khóa (*mỏng, xù lông, giãn, phai màu, sai phom, đứt chỉ...*) theo tỷ lệ `n/N` trên **tổng đánh giá `N`**. Tách riêng lỗi giao hàng/đóng gói (`BR3`), ẩn kết luận khi `N < 20` (`BR1`).
  2. **Bộ tính Cost-Per-Wear (CPW) nhanh:** Tính `(Giá + Phí giặt/sửa - Giá bán lại) / Số lần mặc dự kiến` ngay cạnh giá niêm yết.
  3. **Gợi ý thay thế có cân nhắc:** Đề xuất local brand hoặc đồ secondhand tuyển chọn tại TP.HCM, gắn nhãn nguồn minh bạch (*Tự chọn độc lập / Affiliate / Đối tác tài trợ*).
* **Ứng xử truyền thông đa phương tiện:** Minh bạch nhãn quảng cáo/affiliate; nêu rõ điều kiện ánh sáng – kích thước – chất liệu; dùng câu chữ trung tính, không đánh tráo trải nghiệm cá nhân thành chuẩn mực chung.

---

## 2. Cấu trúc dự án

```text
├── src/
│   ├── types/cpw.ts                 # Kiểu dữ liệu & quy tắc nghiệp vụ
│   ├── engine/analyzer.ts           # Chuẩn hóa tiếng Việt/teencode, phân loại & tính CPW
│   ├── engine/analyzer.test.ts      # Unit test (Vitest)
│   ├── data/mockProducts.ts         # Dữ liệu mẫu & gợi ý local brand / 2hand TP.HCM
│   └── components/                  # Giao diện Web Mobile-First (4 tab)
├── extension/
│   ├── manifest.json                # Chrome Extension Manifest V3
│   ├── contentExtractor.ts          # Đọc dữ liệu thật trên tab Shopee / Lazada / TikTok
│   ├── contentScript.ts             # Nút nổi CPW Scanner ngay trên trang TMĐT
│   ├── aiReviewer.ts                # Tích hợp Gemini API (tùy chọn)
│   └── popup.tsx                    # Giao diện popup Extension
├── public/
│   ├── manifest.webmanifest         # Cấu hình PWA (iPhone / iPad / Android)
│   └── cpw-scanner-extension.zip    # Gói Extension đóng sẵn để tải từ Web App
└── CPW Scanner tong quan va use case.png
```

---

## 3. Hướng dẫn cài đặt & sử dụng trên từng thiết bị

> **Lưu ý bảo mật trình duyệt:** Chrome/Edge/Safari không cho phép website tự cài tiện ích âm thầm nếu chưa đưa lên Store. Vì vậy hệ thống cung cấp **Extension** cho máy tính/Android và **PWA Mini-App + Bookmarklet** cho iPad/iPhone.

### A. Máy tính (Windows / macOS — Chrome, Edge, Cốc Cốc, Brave)
1. Tải file `public/cpw-scanner-extension.zip` (hoặc bấm nút **Cài đặt** ngay trên Web App) rồi **giải nén** thành thư mục.
2. Mở trình duyệt, truy cập `chrome://extensions` (hoặc `edge://extensions`).
3. Bật **Developer mode** (Chế độ nhà phát triển) ở góc trên bên phải.
4. Bấm **Load unpacked** (Tải tiện ích đã giải nén) và chọn thư mục vừa giải nén.
5. Mở trang sản phẩm trên **Shopee**, **Lazada** hoặc **TikTok Shop**:
   * Nút nổi **CPW Scanner** sẽ tự động xuất hiện ở góc dưới bên phải màn hình.
   * Cuộn xuống phần **Đánh giá** (nên lọc 1–2 sao) rồi bấm **Quét lại** để đọc đánh giá thật.
   * *(Tùy chọn AI)*: Bấm biểu tượng **CPW Scanner** trên thanh tiện ích → **Cài API Key** → dán **Gemini API Key** (từ Google AI Studio) để AI đọc và tóm tắt đánh giá.

### B. iPad & iPhone (Safari — iOS / iPadOS)
1. **Cài Web App bổ trợ (PWA):**
   * Mở link Web App trên **Safari** → bấm biểu tượng **Chia sẻ (Share)** → chọn **Thêm vào Màn hình chính (Add to Home Screen)**.
   * Mở ứng dụng từ màn hình chính để tính CPW, lưu Giỏ 24h, so sánh sản phẩm hoặc dán đánh giá thủ công (`FR-02`).
2. **Dùng Bookmarklet quét nhanh trên Safari:**
   * Trên Web App, bấm **Cài đặt → tab iPad & iPhone → Sao chép mã Bookmarklet Safari**.
   * Lưu một trang bất kỳ vào Dấu trang (Bookmarks) trên Safari, sau đó sửa lại URL của Dấu trang đó bằng mã vừa chép.
   * Khi đang xem sản phẩm trên Shopee/Lazada bằng Safari, cuộn xuống phần đánh giá rồi chạm vào Dấu trang này để quét nhanh từ khóa lỗi.

### C. Điện thoại Android
* **Cách 1 — PWA Mini-App (Chrome):** Mở Web App bằng Chrome → bấm menu `⋮` → chọn **Thêm vào Màn hình chính / Cài đặt ứng dụng**.
* **Cách 2 — Chạy Extension như máy tính:** Cài trình duyệt **Kiwi Browser** hoặc **Mises Browser** trên Google Play → tải file `cpw-scanner-extension.zip` → vào mục **Extensions** → bật **Developer mode** → chọn **+ (from .zip/.crx)** để nạp file `.zip`.

---

## 4. Hướng dẫn chạy Local (cho lập trình viên)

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

## 5. Hướng dẫn Deploy Web App lên Internet (Miễn phí)

### Bước 1: Đẩy code lên GitHub
```bash
git add .
git commit -m "chore: prepare README and multi-device support for deploy"
git remote add origin https://github.com/<username>/<ten-repo>.git
git push -u origin main
```

### Bước 2: Deploy lên Vercel (Khuyên dùng, nhanh ~2 phút)
1. Truy cập [vercel.com](https://vercel.com/) và đăng nhập bằng tài khoản **GitHub**.
2. Bấm **Add New... → Project** → chọn repo GitHub vừa tạo (**Import**).
3. Giữ nguyên cấu hình mặc định:
   * **Framework Preset:** `Vite`
   * **Build Command:** `npm run build`
   * **Output Directory:** `dist`
4. Bấm **Deploy**. Sau khoảng 1–2 phút bạn sẽ nhận được đường link `https://ten-du-an.vercel.app` hoạt động 24/7 trên cả máy tính, iPad và điện thoại (kèm sẵn link tải `cpw-scanner-extension.zip`).

*(Hoặc bạn có thể dùng **Netlify** / **Cloudflare Pages** với cùng thông số `Build command: npm run build` và `Publish directory: dist`.)*
