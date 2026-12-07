"""Đổi ảnh PNG 320x240 trong thư mục anh/ thành cay_giai_doan.h (RGB565) cho firmware.
Thay ảnh khác (ví dụ ảnh nhóm vẽ, nền đen) thì giữ tên file rồi chạy lại: python doi_anh.py
"""
from pathlib import Path
from PIL import Image

here = Path(__file__).parent
out = ["// Tạo bởi doi_anh.py từ thư mục anh/ - không sửa tay.", "#pragma once", "#include <pgmspace.h>", ""]
for name in ("cay_mam", "cay_vua", "cay_lon"):
    im = Image.open(here / "anh" / f"{name}.png").convert("RGB").resize((320, 240))
    d = im.tobytes()
    px = [((d[i] >> 3) << 11) | ((d[i + 1] >> 2) << 5) | (d[i + 2] >> 3) for i in range(0, len(d), 3)]
    rows = [", ".join(f"0x{v:04X}" for v in px[i:i + 16]) for i in range(0, len(px), 16)]
    out.append(f"const uint16_t {name}[{len(px)}] PROGMEM = {{\n" + ",\n".join(rows) + "\n};\n")
(here / "cay_giai_doan.h").write_text("\n".join(out), encoding="utf-8")
print("Đã tạo cay_giai_doan.h")
