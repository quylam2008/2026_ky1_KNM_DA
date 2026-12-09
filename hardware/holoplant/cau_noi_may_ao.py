"""Cầu nối demo: app Focust trong máy ảo Android -> laptop -> ESP32 qua cáp USB.

Máy ảo không có Bluetooth thật, nên app gửi lệnh "trang_thai,tien_do,heo" bằng UDP
tới laptop (cổng 4210); script này chuyển nguyên dòng đó xuống cổng COM của ESP32.
Cần: pip install pyserial. Đóng Serial Monitor của Arduino IDE trước khi chạy.
Chạy: python cau_noi_may_ao.py          (tự tìm cổng COM)
      python cau_noi_may_ao.py COM5     (chỉ định cổng)
"""
import socket
import sys
import time

import serial
from serial.tools import list_ports


def find_port():
    ports = list(list_ports.comports())
    for p in ports:
        if any(k in (p.description or "") for k in ("CP210", "CH340", "USB")):
            return p.device
    if ports:
        return ports[0].device
    sys.exit("Không thấy ESP32. Cắm cáp USB (loại truyền dữ liệu) rồi chạy lại.")


port = sys.argv[1] if len(sys.argv) > 1 else find_port()
esp = serial.Serial(port, 115200, timeout=0)
sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
sock.bind(("0.0.0.0", 4210))
print(f"Đang chuyển lệnh từ máy ảo xuống ESP32 ở {port}. Ctrl+C để dừng.")

last = None
while True:
    line = sock.recv(64).decode("ascii", "ignore").strip()
    if not line:
        continue
    try:
        esp.write((line + "\n").encode("ascii"))
    except serial.SerialException:
        # Cáp USB chập chờn hoặc ESP32 vừa reset: mở lại cổng rồi gửi lại.
        print("Mất kết nối ESP32, đang mở lại cổng...")
        esp.close()
        while True:
            try:
                esp = serial.Serial(port, 115200, timeout=0)
                break
            except serial.SerialException:
                time.sleep(1)
        esp.write((line + "\n").encode("ascii"))
    if line != last:
        print("->", line)
        last = line
