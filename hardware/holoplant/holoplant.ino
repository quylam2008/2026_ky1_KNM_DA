// HoloPlant - firmware ESP32: hiển thị cây theo phiên học, điều khiển từ app qua BLE.
//
// GIAO THỨC (app -> ESP32): ghi chuỗi ASCII "trang_thai,tien_do,heo,ma_cay" vào characteristic CMD_UUID
//   trang_thai: 0 = chờ, 1 = đang học, 2 = tạm dừng, 3 = hoàn thành
//   tien_do   : 0..100 (% phiên đã học; app chỉ gửi theo bậc 10%)
//   heo       : 0, 50 hoặc 100 (0 = tươi, 100 = héo hẳn)
//   ma_cay    : mã cây đang trồng trong app (vd morning_sprout); thiếu hoặc lạ thì dùng cây đầu bảng
//   App chỉ gửi khi có thay đổi: bắt đầu, mỗi 10%, tạm dừng, héo, kết thúc.
//   "1,0,0,europe_oak"  bắt đầu học: cây mầm hiện ra
//   "1,30,0,europe_oak" mỗi 10% mới: chiếu cảnh tưới nước
//   "2,30,0,europe_oak" tạm dừng: cây đứng yên
//   "1,60,50,..."       vào app/web Đỏ quá 10 giây: cây héo dần
//   "3,100,0,..."       xong phiên: cây lớn
//   "0,60,100,..."      bỏ cuộc / héo hẳn: cây héo ở đúng giai đoạn
//   "0,0,0"             đặt lại: màn đen (giống lúc mới cắm nguồn)
// Có thể gõ chính chuỗi đó vào Serial Monitor (115200, Newline) để test không cần app.

#include <SPI.h>
#include <TFT_eSPI.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include "cay_giai_doan.h"  // tạo bằng doi_anh.py từ thư mục anh/

#define IMG_W 240  // màn dọc
#define IMG_H 320

#define SERVICE_UUID "6e1a0001-4b6f-4c61-9e70-686f6c6f706c"
#define CMD_UUID     "6e1a0002-4b6f-4c61-9e70-686f6c6f706c"

enum { CHO = 0, DANG_HOC = 1, TAM_DUNG = 2, HOAN_THANH = 3 };

TFT_eSPI tft;
uint16_t lineBuf[IMG_W];
int ox, oy;

// Lệnh mới nhất, ghi từ task BLE / Serial; loop() lấy ra dưới khóa.
portMUX_TYPE cmdLock = portMUX_INITIALIZER_UNLOCKED;
char cmdBuf[48];
volatile bool cmdNew = false;

void queueCmd(const char* s) {
  portENTER_CRITICAL(&cmdLock);
  strncpy(cmdBuf, s, sizeof(cmdBuf) - 1);
  cmdBuf[sizeof(cmdBuf) - 1] = 0;
  cmdNew = true;
  portEXIT_CRITICAL(&cmdLock);
}

int st = CHO, prog = 0, wilt = 0, plant = 0;

bool takeCmd() {
  char s[48];
  portENTER_CRITICAL(&cmdLock);
  bool fresh = cmdNew;
  memcpy(s, cmdBuf, sizeof(s));
  cmdNew = false;
  portEXIT_CRITICAL(&cmdLock);
  if (!fresh) return false;
  int a, b, c;
  char id[24] = "";
  int n = sscanf(s, "%d,%d,%d,%23[a-z0-9_]", &a, &b, &c, id);
  if (n < 3) return false;
  st = constrain(a, 0, 3);
  prog = constrain(b, 0, 100);
  wilt = constrain(c, 0, 100);
  if (n == 4) {
    plant = 0;
    for (int i = 0; i < N_PLANTS; i++)
      if (!strcmp(PLANTS[i].id, id)) plant = i;
  }
  return true;
}

int stageIndex() {
  if (st == HOAN_THANH || prog >= 100) return 2;
  return prog >= 50 ? 1 : 0;  // 0-49% mầm, 50-99% cây vừa, 100% cây lớn
}

// Pha màu điểm ảnh RGB565: héo -> ngả nâu + tối dần. Nền đen giữ đen.
uint16_t shade(uint16_t p, int heo) {
  if (!heo || !p) return p;
  int r = (p >> 11) << 3, g = ((p >> 5) & 0x3F) << 2, b = (p & 0x1F) << 3;
  int lum = (r * 77 + g * 150 + b * 29) >> 8;
  int tr = lum, tg = lum * 3 / 4, tb = lum / 3;  // màu lá khô
  r += (tr - r) * heo / 100;
  g += (tg - g) * heo / 100;
  b += (tb - b) * heo / 100;
  int k = 100 - heo * 2 / 5;                    // héo hẳn còn 60% độ sáng
  r = r * k / 100; g = g * k / 100; b = b * k / 100;
  return ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
}

// Giải nén một dòng ảnh (RLE: số điểm, màu thấp, màu cao) vào lineBuf, kèm pha màu héo.
void decodeRow(int idx, int y) {
  const uint8_t* d = PLANTS[plant].data[idx] + pgm_read_word(PLANTS[plant].rows[idx] + y);
  for (int x = 0; x < IMG_W;) {
    int n = pgm_read_byte(d);
    uint16_t c = shade(pgm_read_byte(d + 1) | (pgm_read_byte(d + 2) << 8), wilt);
    d += 3;
    while (n-- && x < IMG_W) lineBuf[x++] = c;
  }
}

void drawTree() {
  int idx = stageIndex();
  for (int y = 0; y < IMG_H; y++) {  // vẽ từng dòng đè lên ảnh cũ -> không nháy màn hình
    decodeRow(idx, y);
    tft.pushImage(ox, oy + y, IMG_W, 1, lineBuf);
  }
}

// Trả lại ảnh cây ở vùng (x, y, w, h) sau khi giọt nước đi qua.
void restore(int x, int y, int w, int h) {
  int idx = stageIndex();
  for (int yy = max(y, 0); yy < min(y + h, IMG_H); yy++) {
    decodeRow(idx, yy);
    tft.pushImage(ox + x, oy + yy, w, 1, lineBuf + x);
  }
}

// Cảnh tưới nước ~2,5 giây: bình tưới nghiêng phía trên bên trái, giọt nước rơi xuống tán cây.
void water() {
  const int N = 14, DW = 3, DH = 7, TOP = 70, GROUND = 302;
  const uint16_t BLUE = tft.color565(90, 180, 255), CAN = tft.color565(120, 150, 170);
  int dx[N], dy[N];
  for (int i = 0; i < N; i++) { dx[i] = 80 + random(80); dy[i] = TOP - random(150); }
  // Bình tưới: thân + vòi.
  tft.fillRoundRect(ox + 12, oy + 40, 44, 26, 6, CAN);
  tft.fillTriangle(ox + 54, oy + 46, ox + 54, oy + 56, ox + 88, oy + 60, CAN);
  tft.drawCircle(ox + 12, oy + 52, 9, CAN);
  uint32_t until = millis() + 2500;
  for (;;) {  // thả giọt mới tới hết giờ, rồi chờ các giọt đang rơi chạm đất
    bool any = false;
    for (int i = 0; i < N; i++) {
      if (dy[i] >= TOP) restore(dx[i], dy[i], DW, DH);
      dy[i] += 9;
      if (dy[i] > GROUND) {
        if (millis() >= until) { dy[i] = 9999; continue; }
        dx[i] = 80 + random(80);
        dy[i] = TOP;
      }
      if (dy[i] >= TOP && dy[i] < 9999) {
        tft.fillRoundRect(ox + dx[i], oy + dy[i], DW, DH, 1, BLUE);
        any = true;
      }
    }
    if (!any && millis() >= until) break;
    delay(30);
  }
  restore(0, 30, 92, 44);  // xóa bình tưới
}

class CmdCb : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic* c) override { queueCmd(c->getValue().c_str()); }
};
class ServerCb : public BLEServerCallbacks {
  void onDisconnect(BLEServer*) override { BLEDevice::startAdvertising(); }  // cho app kết nối lại
};

void setup() {
  delay(200);
  Serial.begin(115200);

  tft.init();
  tft.setRotation(2);  // dọc, xoay 180° cho đúng chiều lắp màn của mô hình
  tft.setSwapBytes(true);
  tft.fillScreen(TFT_BLACK);  // mới cắm nguồn: màn đen, chờ app
  ox = (tft.width() - IMG_W) / 2;
  oy = (tft.height() - IMG_H) / 2;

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
  Serial.printf("HoloPlant san sang (BLE: HoloPlant, %d cay)\n", N_PLANTS);
}

void loop() {
  if (Serial.available()) queueCmd(Serial.readStringUntil('\n').c_str());
  if (!takeCmd()) { delay(20); return; }

  static int lastKey = -1, lastTenth = -1;
  bool blank = st == CHO && wilt == 0;  // chờ / đặt lại: màn đen
  int key = blank ? -2 : (plant * 3 + stageIndex()) * 1000 + wilt;
  if (key != lastKey) {
    lastKey = key;
    if (blank) tft.fillScreen(TFT_BLACK);
    else drawTree();
  }
  // Mỗi bậc 10% mới khi đang học (không tính lúc bắt đầu và lúc xong) thì tưới nước.
  int tenth = st == DANG_HOC ? prog / 10 : -1;
  if (tenth > 0 && tenth < 10 && lastTenth >= 0 && tenth > lastTenth && wilt == 0) water();
  lastTenth = tenth >= 0 ? tenth : (st == TAM_DUNG ? lastTenth : -1);
}
