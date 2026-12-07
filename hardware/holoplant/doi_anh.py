"""Đổi ảnh PNG trong thư mục anh/ thành cay_giai_doan.h cho firmware.

Mỗi cây 3 file: <ma_cay>_0.png (mầm), <ma_cay>_1.png (cây vừa), <ma_cay>_2.png (cây lớn),
240x320 (màn dọc), nên để nền đen. <ma_cay> là mã cây trong app (vd morning_sprout). Cây đầu tiên
(morning_sprout) là cây mặc định khi app gửi mã lạ.
Ảnh được nén theo dòng (RLE: số điểm, màu RGB565) vì nền đen chiếm gần hết ảnh.
Chạy: python doi_anh.py
"""
from pathlib import Path
from PIL import Image

W, H = 240, 320
here = Path(__file__).parent
ids = sorted({p.stem.rsplit("_", 1)[0] for p in (here / "anh").glob("*_[012].png")})
ids.sort(key=lambda i: i != "morning_sprout")  # cây mặc định đứng đầu


def rle(path):
    d = Image.open(path).convert("RGB").resize((W, H)).tobytes()
    px = [((d[i] >> 3) << 11) | ((d[i + 1] >> 2) << 5) | (d[i + 2] >> 3) for i in range(0, len(d), 3)]
    data, rows = [], []
    for y in range(H):
        rows.append(len(data))
        row, x = px[y * W:(y + 1) * W], 0
        while x < W:
            n = 1
            while x + n < W and n < 255 and row[x + n] == row[x]:
                n += 1
            data += [n, row[x] & 0xFF, row[x] >> 8]
            x += n
    assert len(data) < 65536
    # tự kiểm tra: giải nén lại phải ra đúng ảnh gốc
    back = []
    for y in range(H):
        i = rows[y]
        while len(back) < (y + 1) * W:
            back += [data[i + 1] | data[i + 2] << 8] * data[i]
            i += 3
    assert back == px, path
    return data, rows


out = ["// Tạo bởi doi_anh.py từ thư mục anh/ - không sửa tay.", "#pragma once", "#include <pgmspace.h>", ""]
table = []
for pid in ids:
    names = []
    for s in range(3):
        data, rows = rle(here / "anh" / f"{pid}_{s}.png")
        n = f"{pid}_{s}"
        out.append(f"const uint8_t {n}[{len(data)}] PROGMEM = {{{','.join(map(str, data))}}};")
        out.append(f"const uint16_t {n}_rows[{H}] PROGMEM = {{{','.join(map(str, rows))}}};")
        names.append(n)
    table.append(f'  {{"{pid}", {{{", ".join(names)}}}, {{{", ".join(n + "_rows" for n in names)}}}}},')
out += ["", "struct Plant { const char* id; const uint8_t* data[3]; const uint16_t* rows[3]; };",
        "const Plant PLANTS[] = {", *table, "};",
        "const int N_PLANTS = sizeof(PLANTS) / sizeof(PLANTS[0]);", ""]
(here / "cay_giai_doan.h").write_text("\n".join(out), encoding="utf-8")
print(f"Đã tạo cay_giai_doan.h: {len(ids)} cây")
