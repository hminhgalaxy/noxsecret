# Noxeras Shop Noel · payOS · noxeras.xyz

Bản bổ sung cho hminhgalaxy/noxsecret tại bc06936. Trang /noel và /noel/nap-tien dùng ví riêng, không đồng bộ số dư Nox Coin. Không ghi đè quy tắc Firebase hiện tại. Kiểm tra quyền truy cập dữ liệu của cả hai ứng dụng trên Preview trước khi triển khai.

## Bật dịch vụ

1. Các khóa đã xuất hiện trên ảnh cần thu hồi và cấp lại ở payOS. Nếu không có nút thay khóa, liên hệ hỗ trợ payOS. Không dùng khóa cũ. Không gửi khóa qua chat.
2. Ghép api/noel.js, noel/ và vercel.json vào gốc repo trên nhánh mới. Giữ API và package.json gốc. Chọn Node 24.x, Other, dùng cấu hình build và site-dist trong vercel.json. Chạy các lệnh quản trị từ thư mục noel sau npm ci. Không commit .env.
3. Vercel → Project → Settings → Environment Variables. Dùng tên trong .env.example. Đánh dấu Sensitive cho biến bí mật. Không thêm tiền tố NEXT_PUBLIC hoặc VITE. Không dùng chung khóa và dữ liệu Production với Preview.
4. APP_URL=https://noxeras.xyz, không dấu / cuối, phải trùng domain chính. Nếu domain tự chuyển sang www, dùng URL chính xác ở mọi bước. Với Preview dùng domain Preview riêng.
5. FIREBASE_ADMIN_JSON là nội dung JSON tài khoản dịch vụ Firebase Admin của dự án noxgalaxy-2cd71 trên một dòng, giữ nguyên chuỗi escape trong private_key. Cần Firebase Auth và Realtime Database. Không đưa tệp JSON vào Git. public/config.js giữ cấu hình web của shop. Kiểm tra Authorized Domains, Google OAuth origins, Google provider và Email/Password. Bật hostname của shop tại Turnstile và đặt TURNSTILE_SECRET_KEY.
6. INVENTORY_KEY là khóa riêng 32 byte mã hóa Base64, tạo một lần bằng openssl rand -base64 32 rồi lưu trong kho bí mật. Không thay khi đang có dữ liệu. ADMIN_UID là UID Firebase đã xác minh của hminhgalaxy@gmail.com. Cấp DEV một lần từ máy cục bộ tin cậy đã đặt biến môi trường bằng npm ci rồi npm run dev:grant. Đăng nhập lại. Admin biên tập không có quyền duyệt tiền.
7. PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY phải cùng kênh mới. PAYOS_ACCOUNT_NUMBER là số nhận đúng theo kênh payOS, giữ số 0 đầu và bỏ khoảng trắng. PAYOS_BIN là 970422 nếu đúng MB. Không nhập mã nhận từ ảnh VietQR cũ. Nếu API trả về tài khoản ảo khác, xác minh với payOS trước khi chỉnh. MAX_DEPOSIT là mức tối đa ban đầu. Mức tối thiểu tại shop là 2.000đ, còn phụ thuộc hạn mức kênh.
8. Deploy lại sau khi đặt biến. Đăng ký webhook https://noxeras.xyz/api/payos-webhook trên kênh payOS hoặc chạy npm run payos:confirm từ máy tin cậy có biến APP_URL và biến payOS. Lệnh này đăng ký webhook cho kênh, chỉ chạy khi kênh dùng riêng cho shop. Đường dẫn POST cần truy cập được từ payOS, không đi qua trang đăng nhập, CAPTCHA hay chuyển hướng. Mở bằng trình duyệt GET không phải cách thử webhook.
9. Kiểm tra trên domain thật bằng tài khoản khách và giao dịch nhỏ do chủ shop tự xác nhận. Kiểm tra tên người nhận, số tiền, nội dung, trạng thái trên payOS, số dư và sổ cái. Nếu có bất kỳ lệch nào, dừng thu tiền và đối chiếu. Chưa có kiểm chứng giao dịch thật.

## Vận hành

Máy chủ tạo orderCode riêng và liên kết với UID, mã lệnh và số tiền. QR dùng chuỗi trả về từ paymentRequests.create, không dùng số in trên ảnh cũ. Chỉ webhook có chữ ký hợp lệ và thông tin giao dịch khớp truy vấn paymentRequests.get mới tự cộng ví. Trang quay lại, nút yêu cầu kiểm tra và ảnh chụp không xác nhận tiền. Khi hộp QR mở, trình duyệt kiểm tra lại trạng thái mỗi 6 giây. Nếu chưa nhận thông báo, kiểm tra sao kê và kênh trước khi duyệt tay. Dùng đúng mã tham chiếu ngân hàng, không duyệt lại cùng giao dịch. Nếu lệnh lỗi hoặc đã quá 30 phút, kiểm tra thủ công. Không tự động hoàn tiền ngân hàng.

Firebase RTDB lưu nhánh mới nx_payos_v2 gồm shop, sessions và media. Không nhập dữ liệu SQLite hay ví cũ. Quy tắc kèm theo mặc định từ chối truy cập trực tiếp. Trên dự án dùng chung, giữ nguyên rules cũ và bảo đảm không có quyền đọc/ghi công khai tại nhánh mới hoặc cha của nó. Không ghi đè toàn bộ rules cũ. Mọi dữ liệu ví, đơn và kho nằm trong trạng thái mã hóa AES-256-GCM với ghi có điều kiện bằng ETag. Ảnh sản phẩm công khai đi qua /media. Phiên dùng cookie HttpOnly và bản băm trên Firebase, không dùng đĩa tạm. Cách lưu cả trạng thái phù hợp shop nhỏ. Theo dõi băng thông, số lần ghi đồng thời, dọn phiên hết hạn và sao lưu. Giới hạn tốc độ bộ nhớ chỉ áp dụng cho từng instance, nên bổ sung giới hạn ở Vercel khi đưa vào vận hành. Không ghi log headers, webhook đầy đủ hoặc bí mật.

Tài liệu https://payos.vn/docs/api/ và https://vercel.com/docs/functions
