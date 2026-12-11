# Antigravity Theme Studio (Desktop + IDE)

Bộ công cụ tùy biến giao diện **On-Demand** qua Chrome DevTools Protocol (CDP) dành cho **Google Antigravity Desktop** và **Antigravity IDE** trên Windows.

- **Không sửa file cài đặt gốc** của ứng dụng (không gây cảnh báo *corrupt installation*, không mất khi cập nhật app).
- **Zero-Overhead**: Không chạy tiến trình ngầm, chỉ kích hoạt khi bạn bấm shortcut hoặc chạy lệnh.
- **Đồng bộ toàn diện Desktop & IDE**:
  - **Antigravity Desktop**: Giao diện kính mờ Kanagawa, tích hợp trực tiếp tại **⚙ Settings > Custom Theme** và nút **🎨 Theme** trên header.
  - **Antigravity IDE**: Làm trong suốt và đồng bộ kính mờ cho **Editor**, **Explorer/Sidebar**, **Thanh Terminal (WebGL key-out giữ nguyên độ nét chữ)** và **Khung Chat Box** (căn lớp nền trùng khớp từng pixel từ Editor sang Chat).
  - Nút nổi **🎨 Theme** nằm gọn trên thanh tiêu đề góc trên bên phải của IDE để đổi ảnh nền, độ sáng, độ mờ (blur) và độ trong suốt trực tiếp.

---

## Yêu cầu hệ thống

- **Windows 10 / 11**
- **Python 3.10+** (có sẵn `python` và `pip` trong `PATH`)
- Thư viện `websockets>=12.0` (tự động cài qua `requirements.txt`)

---

## Cài đặt nhanh (1-Click)

1. Clone hoặc tải repo về máy:
   ```powershell
   git clone <URL-REPO-CUA-BAN>
   cd antigravity-theme-studio
   ```
2. Nhấp đúp file **`install.bat`** (hoặc chạy `.\install.ps1` bằng PowerShell). Script cài đặt sẽ tự động:
   - Cài thư viện `websockets` từ `requirements.txt`.
   - Sao chép plugin vào `%USERPROFILE%\.gemini\config\plugins\desktop-theme`.
   - Thêm `"remote-debugging-port": "9223"` vào `%USERPROFILE%\.antigravity-ide\argv.json` (giữ nguyên các cấu hình sẵn có của bạn).
   - Tạo 2 file **`Bật Theme Antigravity.bat`** và **`Tắt Theme Antigravity.bat`** trên màn hình Desktop.
3. Nếu **Antigravity IDE** đang mở trước khi cài, hãy **đóng hoàn toàn và mở lại 1 lần** để IDE kích hoạt cổng CDP `9223`.

### Cài đặt / Chạy thủ công (không cần script cài đặt)

```powershell
python -m pip install -r requirements.txt
```

- Đảm bảo `%USERPROFILE%\.antigravity-ide\argv.json` có dòng `"remote-debugging-port": "9223"` (kiểu chuỗi).
- Bật theme trực tiếp từ thư mục repo bằng **`scripts\enable-theme.bat`** hoặc tắt bằng **`scripts\disable-theme.bat`**.

---

## Cách sử dụng

### 1. Dùng nút bấm 1-Click trên Desktop
- **`Bật Theme Antigravity.bat`**: Bật và đồng bộ theme cho tất cả cửa sổ Antigravity Desktop & Antigravity IDE đang mở.
- **`Tắt Theme Antigravity.bat`**: Gỡ sạch CSS/DOM đã tiêm và đưa giao diện về mặc định 100%.

### 2. Dùng qua dòng lệnh (CLI)

```powershell
# Bật / làm mới theme cho cả Desktop và IDE
python "%USERPROFILE%\.gemini\config\plugins\desktop-theme\scripts\inject.py" --force

# Tắt theme cho cả Desktop và IDE
python "%USERPROFILE%\.gemini\config\plugins\desktop-theme\scripts\inject.py" --disable

# Chỉ bật hoặc tắt riêng Antigravity IDE
python "%USERPROFILE%\.gemini\config\plugins\desktop-theme\scripts\inject.py" --target ide --force
python "%USERPROFILE%\.gemini\config\plugins\desktop-theme\scripts\inject.py" --target ide --disable

# Chỉ bật hoặc tắt riêng Antigravity Desktop
python "%USERPROFILE%\.gemini\config\plugins\desktop-theme\scripts\inject.py" --target desktop --force

# Dùng cổng CDP khác cho IDE (mặc định: 9223 hoặc biến môi trường ANTIGRAVITY_IDE_DEBUG_PORT)
python "%USERPROFILE%\.gemini\config\plugins\desktop-theme\scripts\inject.py" --target ide --ide-port 9223 --force
```

### 3. Tùy chỉnh trực tiếp trong giao diện
- **Antigravity Desktop**: Mở **⚙ Settings > Custom Theme** hoặc bấm nút **🎨 Theme** trên header.
- **Antigravity IDE**: Bấm nút **🎨 Theme** trên thanh tiêu đề góc trên bên phải để chọn preset có sẵn (*Kanagawa Wave*, *Windows XP Bliss*), dán URL `https://...`, chọn ảnh từ máy tính, hoặc kéo thanh trượt độ sáng / blur / độ trong suốt.

---

## Cấu trúc thư mục

```text
antigravity-theme-studio/
├── assets/
│   └── logo.svg
├── scripts/
│   ├── inject.py                          # Script điều phối CDP cho Desktop + IDE + Chat iframe
│   ├── antigravity-theme-injector.js      # Injector cho Antigravity Desktop
│   ├── antigravity-ide-theme-injector.js  # Injector cho Antigravity IDE (Trusted Types safe)
│   ├── enable-theme.bat
│   └── disable-theme.bat
├── skills/
│   └── desktop-theme/
│       └── SKILL.md
├── hooks.json
├── plugin.json
├── requirements.txt
├── install.ps1
├── install.bat
├── .gitignore
└── LICENSE
```

---

## Lưu ý & Xử lý sự cố

- **IDE báo chưa mở cổng debug `9223`**: Đóng hoàn toàn Antigravity IDE (kể cả tiến trình nền nếu có) rồi mở lại 1 lần sau khi đã cấu hình `"remote-debugging-port": "9223"` trong `%USERPROFILE%\.antigravity-ide\argv.json`.
- **Đang dùng extension `shalldie.background` trong IDE**: Nên đặt `"background.enabled": false` trong `settings.json` của IDE để tránh 2 lớp ảnh nền chồng lên nhau.
- **Ảnh nền trong Antigravity IDE**: Chính sách CSP của IDE cho phép URL `https://` và ảnh chọn từ máy tính (tự động chuyển sang `data:image/jpeg;base64,...`), không nạp trực tiếp đường dẫn `file:///`.
- **Sau khi thay đổi kích thước khung Chat trên IDE**: Chạy lại `Bật Theme Antigravity.bat` (hoặc `--target ide --force`) để cập nhật lại tọa độ nền khớp với khung Chat mới.

---

## License

[MIT](LICENSE)
