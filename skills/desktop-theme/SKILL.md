---
name: desktop-theme
description: Manage, customize, and toggle Galaxy wallpapers, glassmorphism transparency, and themes on Antigravity Desktop and Antigravity IDE on-demand.
---

# Antigravity Theme Studio (On-Demand Mode: Desktop + IDE)

Theme tùy biến giao diện cao cấp dành cho **Google Antigravity Desktop** và **Antigravity IDE** (Chỉ bật khi kích hoạt theo yêu cầu qua CDP, không sửa file cài đặt gốc, không tự động chạy ngầm).

## 1. Cơ chế hoạt động (On-Demand)
- **Mặc định khi mở Antigravity Desktop / IDE**: Theme hoàn toàn TẮT, không có tiến trình ngầm chạy tự động, không tiêu tốn RAM hay CPU.
- **Antigravity Desktop**: Tự mở cổng CDP qua `%APPDATA%\Antigravity\DevToolsActivePort`.
- **Antigravity IDE**: Tự động mở cổng CDP `9223` thông qua `%USERPROFILE%\.antigravity-ide\argv.json` (`"remote-debugging-port": "9223"`) hoặc biến môi trường `ANTIGRAVITY_IDE_DEBUG_PORT`. Dùng chung `theme_config.json` với Desktop.

## 2. Cách kích hoạt & Tắt Theme
1. **Qua lệnh Chat với AI / Terminal**:
   - Bật cho **cả Desktop + IDE**:
     ```bash
     python "%USERPROFILE%\.gemini\config\plugins\desktop-theme\scripts\inject.py" --force
     ```
   - Chỉ bật/tắt riêng từng app (`--target desktop` hoặc `--target ide`, có thể thêm `--ide-port 9223`):
     ```bash
     python "%USERPROFILE%\.gemini\config\plugins\desktop-theme\scripts\inject.py" --target ide --force
     python "%USERPROFILE%\.gemini\config\plugins\desktop-theme\scripts\inject.py" --target ide --disable
     ```
   - Tắt sạch cho **cả Desktop + IDE** (về giao diện gốc):
     ```bash
     python "%USERPROFILE%\.gemini\config\plugins\desktop-theme\scripts\inject.py" --disable
     ```
2. **Qua file Shortcut 1-Click trên Desktop (Màn hình chính)**:
   - `Bật Theme Antigravity.bat`
   - `Tắt Theme Antigravity.bat`
3. **Qua giao diện trực tiếp**:
   - **Antigravity Desktop**: Mở **⚙ Settings > Custom Theme** (hoặc nút **🎨 Theme** trên header).
   - **Antigravity IDE**: Nhấn nút nổi **🎨 Theme** trên thanh tiêu đề góc trên bên phải cửa sổ IDE.

## 3. Lưu ý cho Antigravity IDE
- Nếu đang bật extension `shalldie.background` (`"background.enabled": true` trong `settings.json`), ảnh nền của extension đó có thể đè hoặc làm tối thêm ảnh nền của Theme Studio; nên đặt `"background.enabled": false` nếu chỉ dùng tool này.
- CSP của Antigravity IDE hỗ trợ ảnh `https://` và ảnh chọn từ máy tính (chuyển thành `data:image/...`), không nạp trực tiếp đường dẫn `file:///`.
- Toàn bộ UI tiêm vào IDE dùng DOM API chuẩn (không dùng `.innerHTML`), tuân thủ Trusted Types và không dùng `MutationObserver`.
