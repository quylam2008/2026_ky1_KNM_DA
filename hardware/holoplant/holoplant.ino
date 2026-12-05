// HoloPlant - firmware ESP32: hiển thị cây theo phiên học, điều khiển từ app qua BLE.
//
// GIAO THỨC (app -> ESP32): ghi chuỗi ASCII "trang_thai,tien_do,heo" vào characteristic CMD_UUID
//   trang_thai: 0 = chờ, 1 = đang học, 2 = tạm dừng, 3 = hoàn thành
//   tien_do   : 0..100 (% thời gian phiên đã học)
//   heo       : 0..100 (mức héo, 0 = tươi, 100 = héo hẳn)
//   Ví dụ: "1,30,0"  "2,30,0"  "1,60,45"  "3,100,0"
// Có thể gõ chính chuỗi đó vào Serial Monitor (115200, Newline) để test không cần app.

#include <SPI.h>
#include <TFT_eSPI.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include "hinh_anh.h"

// ---- Ảnh các giai đoạn: mầm -> đang lớn -> trưởng thành (cùng kích thước IMG_W x IMG_H) ----
// Tạm dùng chung hinh_anh cho cả 3; khi có ảnh từng giai đoạn thì thay tên mảng vào đây.
#define IMG_W 320
#define IMG_H 240
const uint16_t* const STAGES[] = { hinh_anh, hinh_anh, hinh_anh };
const int N_STAGES = sizeof(STAGES) / sizeof(STAGES[0]);

#define SERVICE_UUID "6e1a0001-4b6f-4c61-9e70-686f6c6f706c"
#define CMD_UUID     "6e1a0002-4b6f-4c61-9e70-686f6c6f706c"

enum { CHO = 0, DANG_HOC = 1, TAM_DUNG = 2, HOAN_THANH = 3 };

TFT_eSPI tft;
uint16_t lineBuf[IMG_W];

// Ghi từ task BLE, đọc trong loop(); int 32-bit nên đọc/ghi là nguyên tử.
volatile int st = CHO, prog = 0, wilt = 0;
volatile bool dirty = true;

void applyCmd(const char* s) {
  int a, b, c;
  if (sscanf(s, "%d,%d,%d", &a, &b, &c) != 3) return;
  st = constrain(a, 0, 3);
  prog = constrain(b, 0, 100);
  wilt = constrain(c, 0, 100);
  dirty = true;
}

int stageIndex(int state, int progress) {
  if (state == HOAN_THANH || progress >= 100) return N_STAGES - 1;
  if (state == CHO) return 0;
  return progress * (N_STAGES - 1) / 100;  // 3 ảnh: 0-49% mầm, 50-99% đang lớn, 100% trưởng thành
}

// Pha màu điểm ảnh RGB565: héo -> ngả nâu + tối dần; tạm dừng -> tối đi. Nền đen giữ đen.
uint16_t shade(uint16_t p, int heo, bool dim) {
  int r = (p >> 11) << 3, g = ((p >> 5) & 0x3F) << 2, b = (p & 0x1F) << 3;
  if (heo) {
    int lum = (r * 77 + g * 150 + b * 29) >> 8;
    int tr = lum, tg = lum * 3 / 4, tb = lum / 3;  // màu lá khô
    r += (tr - r) * heo / 100;
    g += (tg - g) * heo / 100;
    b += (tb - b) * heo / 100;
    int k = 100 - heo * 2 / 5;                    // héo hẳn còn 60% độ sáng
    r = r * k / 100; g = g * k / 100; b = b * k / 100;
  }
  if (dim) { r = r * 2 / 5; g = g * 2 / 5; b = b * 2 / 5; }
  return ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
}

void draw(int idx, int heo, bool paused) {
  const uint16_t* img = STAGES[idx];
  int x0 = (tft.width() - IMG_W) / 2, y0 = (tft.height() - IMG_H) / 2;
  for (int y = 0; y < IMG_H; y++) {  // vẽ từng dòng đè lên ảnh cũ -> không nháy màn hình
    for (int x = 0; x < IMG_W; x++) lineBuf[x] = shade(img[y * IMG_W + x], heo, paused);
    tft.pushImage(x0, y0 + y, IMG_W, 1, lineBuf);
  }
  if (paused) {  // biểu tượng "||" đối xứng nên soi qua lăng kính vẫn đúng
    int cx = tft.width() / 2, cy = tft.height() / 2;
    tft.fillRect(cx - 19, cy - 22, 12, 44, TFT_WHITE);
    tft.fillRect(cx + 7, cy - 22, 12, 44, TFT_WHITE);
  }
}

class CmdCb : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic* c) override { applyCmd(c->getValue().c_str()); }
};
class ServerCb : public BLEServerCallbacks {
  void onDisconnect(BLEServer*) override { BLEDevice::startAdvertising(); }  // cho app kết nối lại
};

void setup() {
  delay(200);
  Serial.begin(115200);

  tft.init();
  tft.setRotation(3);
  tft.setSwapBytes(true);
  tft.fillScreen(TFT_BLACK);

  BLEDevice::init("HoloPlant");
  BLEServer* srv = BLEDevice::createServer();
  srv->setCallbacks(new ServerCb());
  BLEService* svc = srv->createService(SERVICE_UUID);
  BLECharacteristic* cmd = svc->createCharacteristic(
      CMD_UUID, BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR);
  cmd->setCallbacks(new CmdCb());
  svc->start();
  BLEDevice::getAdvertising()->addServiceUUID(SERVICE_UUID);
  BLEDevice::startAdvertising();
  Serial.println("HoloPlant san sang (BLE: HoloPlant)");
}

void loop() {
  if (Serial.available()) applyCmd(Serial.readStringUntil('\n').c_str());

  static int lastKey = -1;
  if (!dirty) { delay(20); return; }
  dirty = false;
  int idx = stageIndex(st, prog), heo = wilt;
  bool paused = (st == TAM_DUNG);
  int key = idx * 1000 + heo * 2 + paused;  // chỉ vẽ lại khi hình thực sự đổi
  if (key == lastKey) return;
  lastKey = key;
  draw(idx, heo, paused);
}
