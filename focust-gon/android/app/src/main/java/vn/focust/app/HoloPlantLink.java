package vn.focust.app;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelUuid;

import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Gửi trạng thái cây sang mô hình HoloPlant (ESP32) qua BLE.
 * Lệnh: "trang_thai,tien_do,heo" — 0 chờ, 1 đang học, 2 tạm dừng, 3 hoàn thành; tiến độ và héo 0..100.
 * Kết nối sống theo tiến trình app; mất kết nối thì lần gửi sau tự quét lại.
 */
final class HoloPlantLink {
    static final int IDLE = 0, FOCUS = 1, PAUSED = 2, DONE = 3;
    /** Chỉ dùng trong app: dừng phiên và để cây héo hẳn ở giai đoạn đang có (gửi IDLE,tiến độ,100). */
    static final int WILTED = 4;

    private static final UUID SERVICE_UUID = UUID.fromString("6e1a0001-4b6f-4c61-9e70-686f6c6f706c");
    private static final UUID CMD_UUID = UUID.fromString("6e1a0002-4b6f-4c61-9e70-686f6c6f706c");
    private static final long SCAN_TIMEOUT_MS = 10000;

    private static final Handler handler = new Handler(Looper.getMainLooper());
    private static Context appContext;
    private static BluetoothLeScanner scanner;
    private static BluetoothGatt gatt;
    private static BluetoothGattCharacteristic command;
    private static String pending;
    private static String lastWritten;
    private static String lastUdp;
    /** Mã cây đang trồng trong app (vd morning_sprout), để mô hình chiếu đúng loài. */
    static String plant = "";

    // Máy ảo không có Bluetooth thật: gửi lệnh UDP tới laptop (10.0.2.2), script
    // hardware/holoplant/cau_noi_may_ao.py chuyển tiếp xuống ESP32 qua cáp USB.
    private static final boolean EMULATOR = Build.HARDWARE.contains("ranchu") || Build.HARDWARE.contains("goldfish");
    private static final int EMULATOR_PORT = 4210;
    private static ExecutorService udp;

    private HoloPlantLink() {}

    private static void sendToEmulatorHost(String line) {
        if (udp == null) udp = Executors.newSingleThreadExecutor();
        udp.execute(() -> {
            byte[] data = (line + '\n').getBytes(StandardCharsets.US_ASCII);
            try (DatagramSocket socket = new DatagramSocket()) {
                socket.send(new DatagramPacket(data, data.length, InetAddress.getByName("10.0.2.2"), EMULATOR_PORT));
            } catch (Exception ignored) {
                // Laptop chưa chạy script cầu nối: bỏ qua, lệnh đầy đủ được gửi lại mỗi giây.
            }
        });
    }

    static synchronized void send(Context context, int state, int progress, int wilt) {
        appContext = context.getApplicationContext();
        // Chỉ gửi khi cần: tiến độ theo bậc 10% (mô hình tưới nước mỗi bậc), héo chỉ 0 / 50 / 100.
        int step = state == DONE ? 100 : clamp(progress) / 10 * 10;
        int heo = wilt <= 0 ? 0 : wilt <= 50 ? 50 : 100;
        pending = state + "," + step + "," + heo + "," + plant;
        if (EMULATOR) {
            if (!pending.equals(lastUdp)) sendToEmulatorHost(pending);
            lastUdp = pending;
            return;
        }
        if (pending.equals(lastWritten)) return;
        if (command != null) write();
        else if (gatt == null && scanner == null) startScan();
    }

    private static int clamp(int value) {
        return Math.max(0, Math.min(100, value));
    }

    private static boolean hasPermission(String permission) {
        return appContext.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    private static boolean canUseBluetooth() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
            ? hasPermission(Manifest.permission.BLUETOOTH_SCAN) && hasPermission(Manifest.permission.BLUETOOTH_CONNECT)
            : hasPermission(Manifest.permission.ACCESS_FINE_LOCATION);
    }

    @SuppressWarnings("MissingPermission")
    private static void startScan() {
        if (!canUseBluetooth()) return;
        BluetoothManager manager = appContext.getSystemService(BluetoothManager.class);
        BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
        if (adapter == null || !adapter.isEnabled()) return;
        BluetoothLeScanner leScanner = adapter.getBluetoothLeScanner();
        if (leScanner == null) return;
        try {
            leScanner.startScan(
                Collections.singletonList(
                    new ScanFilter.Builder().setServiceUuid(new ParcelUuid(SERVICE_UUID)).build()
                ),
                new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(),
                scanCallback
            );
            scanner = leScanner;
            handler.postDelayed(HoloPlantLink::stopScan, SCAN_TIMEOUT_MS);
        } catch (SecurityException ignored) {
            // Người dùng chưa cấp quyền Bluetooth: bỏ qua, app vẫn chạy bình thường.
        }
    }

    @SuppressWarnings("MissingPermission")
    private static synchronized void stopScan() {
        handler.removeCallbacksAndMessages(null);
        if (scanner == null) return;
        try {
            scanner.stopScan(scanCallback);
        } catch (SecurityException | IllegalStateException ignored) {
        }
        scanner = null;
    }

    private static final ScanCallback scanCallback = new ScanCallback() {
        @Override
        @SuppressWarnings("MissingPermission")
        public void onScanResult(int callbackType, ScanResult result) {
            synchronized (HoloPlantLink.class) {
                if (scanner == null || gatt != null) return;
                stopScan();
                BluetoothDevice device = result.getDevice();
                try {
                    gatt = device.connectGatt(appContext, false, gattCallback, BluetoothDevice.TRANSPORT_LE);
                } catch (SecurityException ignored) {
                    gatt = null;
                }
            }
        }
    };

    private static final BluetoothGattCallback gattCallback = new BluetoothGattCallback() {
        @Override
        @SuppressWarnings("MissingPermission")
        public void onConnectionStateChange(BluetoothGatt connection, int status, int newState) {
            synchronized (HoloPlantLink.class) {
                try {
                    if (newState == BluetoothProfile.STATE_CONNECTED) {
                        connection.discoverServices();
                        return;
                    }
                    connection.close();
                } catch (SecurityException ignored) {
                }
                if (gatt == connection) {
                    gatt = null;
                    command = null;
                    lastWritten = null;
                }
            }
        }

        @Override
        public void onServicesDiscovered(BluetoothGatt connection, int status) {
            synchronized (HoloPlantLink.class) {
                BluetoothGattService service = connection.getService(SERVICE_UUID);
                command = service == null ? null : service.getCharacteristic(CMD_UUID);
                if (command != null) write();
            }
        }
    };

    @SuppressWarnings({"MissingPermission", "deprecation"})
    private static void write() {
        if (pending == null || gatt == null || command == null) return;
        byte[] value = pending.getBytes(StandardCharsets.US_ASCII);
        boolean ok;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                ok = gatt.writeCharacteristic(
                    command, value, BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE
                ) == BluetoothGatt.GATT_SUCCESS;
            } else {
                command.setWriteType(BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE);
                command.setValue(value);
                ok = gatt.writeCharacteristic(command);
            }
        } catch (SecurityException ignored) {
            ok = false;
        }
        // Lệnh luôn là trạng thái đầy đủ, ghi hụt thì lần gửi sau (mỗi giây) tự bù.
        if (ok) lastWritten = pending;
    }
}
