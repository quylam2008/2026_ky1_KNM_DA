package vn.focust.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.HashMap;
import java.util.Map;

public class FocusAppMonitorService extends Service {
    public static final String ACTION_START = "vn.focust.app.START_APP_MONITOR";
    public static final String ACTION_STOP = "vn.focust.app.STOP_APP_MONITOR";
    public static final String ACTION_RESET_RED_TIMER = "vn.focust.app.RESET_RED_TIMER";
    public static final String ACTION_LEAVE_RED_APP = "vn.focust.app.LEAVE_RED_APP";
    public static final String EXTRA_APPS = "apps";
    public static final String EXTRA_DURATION_SECONDS = "durationSeconds";
    public static final String EXTRA_TOTAL_SECONDS = "totalSeconds";
    public static final String EXTRA_HOLO_STATE = "holoState";
    public static final String EXTRA_RED_APP_NAME = "redAppName";
    public static final String EXTRA_ALERT_NOTIFICATION_ID = "alertNotificationId";
    public static final String PREFERENCES_NAME = "focust_focus_monitor_state";
    public static final String PENDING_RED_APP_RESET_KEY = "pending_red_app_reset";

    private static final String SERVICE_CHANNEL_ID = "focust_focus_monitor";
    private static final String ALERT_CHANNEL_ID = "focust_app_alerts";
    private static final int SERVICE_NOTIFICATION_ID = 4310;
    private static final long POLL_INTERVAL_MS = 1000;
    private static final long ALERT_COOLDOWN_MS = 15000;
    // Vùng Đỏ: cảnh báo ngay, phớt lờ quá RED_GRACE_SECONDS thì cây héo hẳn sau RED_WILT_SECONDS.
    // Vùng Vàng và app/web chưa xếp vùng: được OUT_GRACE_SECONDS (3 phút), sau đó héo dần trong WILT_SECONDS.
    // Vùng Xanh: dùng thoải mái. Héo hẳn thì phiên học kết thúc. Quay lại: cây tươi lại hết trong RECOVER_SECONDS.
    static final int RED_GRACE_SECONDS = 10;
    static final int RED_WILT_SECONDS = 10;
    static final int OUT_GRACE_SECONDS = 180;
    private static final int WILT_SECONDS = 60;
    private static final int RECOVER_SECONDS = 60;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Map<String, TrackedApp> trackedApps = new HashMap<>();
    private final Map<String, Long> lastAlerts = new HashMap<>();
    private UsageStatsManager usageStatsManager;
    private long lastQueryTime;
    private long expiresAt;
    private long startedAt;
    private int durationSeconds;
    private int totalSeconds;
    private String foregroundPackage;
    private String alertedKey;
    private int outSeconds;
    // Trang web đang mở, do FocusWebWatcher (Trợ năng) cập nhật; chỉ dùng khi browserPackage đang ở trước.
    static volatile String browserPackage;
    static volatile String browserHost;
    // static: tạm dừng thì service dừng, chạy tiếp vẫn giữ mức héo cũ (tạm dừng = cây không đổi).
    private static double wilt;

    private final Runnable poller = new Runnable() {
        @Override
        public void run() {
            long now = System.currentTimeMillis();
            if (now >= expiresAt) {
                HoloPlantLink.send(FocusAppMonitorService.this, HoloPlantLink.DONE, 100, 0);
                stopSelf();
                return;
            }
            inspectUsageEvents(now);
            if (updatePlant(now)) return;
            handler.postDelayed(this, POLL_INTERVAL_MS);
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        usageStatsManager = (UsageStatsManager) getSystemService(Context.USAGE_STATS_SERVICE);
        createNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || ACTION_STOP.equals(intent.getAction())) {
            int holoState = intent == null ? -1 : intent.getIntExtra(EXTRA_HOLO_STATE, -1);
            if (holoState == HoloPlantLink.PAUSED) {
                HoloPlantLink.send(this, holoState, progress(System.currentTimeMillis()), (int) Math.round(wilt));
            } else if (holoState == HoloPlantLink.WILTED) {
                // Service đã tự dừng vì héo hẳn thì cây trên mô hình đã héo sẵn, không gửi lại.
                if (totalSeconds > 0) HoloPlantLink.send(this, HoloPlantLink.IDLE, progress(System.currentTimeMillis()), 100);
            } else if (holoState >= 0) {
                HoloPlantLink.send(this, holoState, holoState == HoloPlantLink.DONE ? 100 : 0, 0);
            }
            stopSelf();
            return START_NOT_STICKY;
        }
        if (ACTION_RESET_RED_TIMER.equals(intent.getAction())) {
            String appName = intent.getStringExtra(EXTRA_RED_APP_NAME);
            int notificationId = intent.getIntExtra(EXTRA_ALERT_NOTIFICATION_ID, 0);
            resolveRedAppChoice(appName, notificationId, true);
            stopSelf();
            return START_NOT_STICKY;
        }
        if (ACTION_LEAVE_RED_APP.equals(intent.getAction())) {
            int notificationId = intent.getIntExtra(EXTRA_ALERT_NOTIFICATION_ID, 0);
            resolveRedAppChoice(null, notificationId, false);
            if (trackedApps.isEmpty()) stopSelf();
            return START_NOT_STICKY;
        }
        if (!ACTION_START.equals(intent.getAction())) return START_NOT_STICKY;

        try {
            parseTrackedApps(intent.getStringExtra(EXTRA_APPS));
        } catch (JSONException error) {
            stopSelf();
            return START_NOT_STICKY;
        }

        durationSeconds = intent.getIntExtra(EXTRA_DURATION_SECONDS, 0);
        if (durationSeconds <= 0) {
            stopSelf();
            return START_NOT_STICKY;
        }
        totalSeconds = Math.max(durationSeconds, intent.getIntExtra(EXTRA_TOTAL_SECONDS, durationSeconds));
        startedAt = System.currentTimeMillis();
        foregroundPackage = null;
        alertedKey = null;
        outSeconds = 0;
        if (durationSeconds == totalSeconds) wilt = 0;  // phiên mới; chạy tiếp sau tạm dừng thì giữ nguyên
        HoloPlantLink.send(this, HoloPlantLink.FOCUS, progress(startedAt), (int) Math.round(wilt));

        expiresAt = System.currentTimeMillis() + durationSeconds * 1000L;
        getSharedPreferences(PREFERENCES_NAME, MODE_PRIVATE)
            .edit()
            .remove(PENDING_RED_APP_RESET_KEY)
            .apply();
        lastQueryTime = System.currentTimeMillis();
        startAsForeground();
        handler.removeCallbacks(poller);
        handler.post(poller);
        return START_NOT_STICKY;
    }

    private void parseTrackedApps(String json) throws JSONException {
        trackedApps.clear();
        if (json == null) return;
        JSONArray apps = new JSONArray(json);
        for (int i = 0; i < apps.length(); i++) {
            JSONObject item = apps.getJSONObject(i);
            String identifier = item.optString("identifier");
            String group = item.optString("group");
            if (identifier.isEmpty()
                || (!"red".equals(group) && !"yellow".equals(group) && !"green".equals(group))) continue;
            trackedApps.put(identifier, new TrackedApp(item.optString("name", identifier), group));
        }
    }

    private void startAsForeground() {
        Notification notification = buildNotification(
            "Focust đang theo dõi ứng dụng",
            "Chỉ hoạt động trong phiên tập trung này.",
            SERVICE_CHANNEL_ID,
            true
        );
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                SERVICE_NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            );
        } else {
            startForeground(SERVICE_NOTIFICATION_ID, notification);
        }
    }

    private void inspectUsageEvents(long now) {
        if (usageStatsManager == null || now <= lastQueryTime) return;
        UsageEvents events = usageStatsManager.queryEvents(lastQueryTime, now);
        if (events == null) {
            lastQueryTime = now;
            return;
        }

        UsageEvents.Event event = new UsageEvents.Event();
        while (events.hasNextEvent()) {
            events.getNextEvent(event);
            int eventType = event.getEventType();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                && eventType == UsageEvents.Event.SCREEN_NON_INTERACTIVE) {
                foregroundPackage = null;  // tắt màn hình thì không tính là đang dùng app Đỏ
                continue;
            }
            boolean foregroundEvent = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                ? eventType == UsageEvents.Event.ACTIVITY_RESUMED
                : eventType == UsageEvents.Event.MOVE_TO_FOREGROUND;
            if (!foregroundEvent) continue;

            foregroundPackage = event.getPackageName();
        }
        lastQueryTime = now;
    }

    /** Vùng của thứ đang mở: trang web (nếu trình duyệt ở trước và web đã xếp vùng) rồi mới đến app. */
    private String currentKey() {
        if (foregroundPackage == null) return null;
        String host = foregroundPackage.equals(browserPackage) ? browserHost : null;
        if (host != null) {
            for (String domain = host; domain.contains("."); domain = domain.substring(domain.indexOf('.') + 1)) {
                if (trackedApps.containsKey("web:" + domain)) return "web:" + domain;
            }
        }
        return foregroundPackage;
    }

    static String groupOf(TrackedApp app) {
        return app == null ? "yellow" : app.group;
    }

    private void postAppAlert(String key, TrackedApp app, long now) {
        Long lastAlert = lastAlerts.get(key);
        if (lastAlert != null && now - lastAlert < ALERT_COOLDOWN_MS) return;
        lastAlerts.put(key, now);
        String packageName = key;

        boolean redApp = "red".equals(app.group);
        String kind = key.startsWith("web:") ? "trang web" : "app";
        String title = redApp ? "Thoát ngay! " + app.name + " thuộc vùng Đỏ" : app.name + " thuộc vùng Vàng";
        String body = redApp
            ? "Còn " + RED_GRACE_SECONDS + " giây để rời " + kind + " này, nếu không cây sẽ héo và phiên học kết thúc."
            : "Bạn có " + (OUT_GRACE_SECONDS / 60) + " phút, sau đó cây bắt đầu héo.";
        int notificationId = 5000 + (packageName.hashCode() & 0x3fff);
        ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE))
            .notify(
                notificationId,
                buildNotification(
                    title,
                    body,
                    ALERT_CHANNEL_ID,
                    false,
                    redApp ? app : null,
                    packageName,
                    notificationId,
                    redApp
                )
            );
    }

    private int progress(long now) {
        if (totalSeconds <= 0) return 0;
        long done = totalSeconds - durationSeconds + (now - startedAt) / 1000;
        return (int) Math.min(100, done * 100 / totalSeconds);
    }

    /** Cập nhật mức héo mỗi giây và gửi sang HoloPlant. Trả về true nếu cây héo hẳn và phiên đã dừng. */
    private boolean updatePlant(long now) {
        String key = currentKey();
        TrackedApp app = key == null ? null : trackedApps.get(key);
        String group = groupOf(app);
        boolean out = key != null
            && !key.equals(getPackageName())
            && !"green".equals(group);
        if (out && !key.equals(alertedKey)) {
            // Đổi sang app/web khác thì đếm lại từ đầu theo luật của vùng mới.
            alertedKey = key;
            outSeconds = 0;
            if (app != null) postAppAlert(key, app, now);
        }
        if (out) {
            boolean red = "red".equals(group);
            int grace = red ? RED_GRACE_SECONDS : OUT_GRACE_SECONDS;
            outSeconds++;
            if (!red && outSeconds == grace - 30) postOutWarning();
            if (outSeconds > grace) wilt = Math.min(100, wilt + 100.0 / (red ? RED_WILT_SECONDS : WILT_SECONDS));
            if (wilt >= 100) {
                HoloPlantLink.send(this, HoloPlantLink.FOCUS, progress(now), 100);
                String name = app != null ? app.name : key;
                resolveRedAppChoice(name, 5000 + (key.hashCode() & 0x3fff), true);
                stopSelf();
                return true;
            }
        } else {
            outSeconds = 0;
            alertedKey = null;
            wilt = Math.max(0, wilt - 100.0 / RECOVER_SECONDS);
        }
        HoloPlantLink.send(this, HoloPlantLink.FOCUS, progress(now), (int) Math.round(wilt));
        return false;
    }

    private void postOutWarning() {
        ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).notify(
            SERVICE_NOTIFICATION_ID + 1,
            buildNotification(
                "Quay lại học nhé!",
                "Còn 30 giây nữa cây HoloPlant sẽ bắt đầu héo.",
                ALERT_CHANNEL_ID,
                false
            )
        );
    }

    private void resolveRedAppChoice(String appName, int notificationId, boolean resetTimer) {
        if (resetTimer && appName != null && !appName.isEmpty()) {
            getSharedPreferences(PREFERENCES_NAME, MODE_PRIVATE)
                .edit()
                .putString(PENDING_RED_APP_RESET_KEY, appName)
                .apply();
        }
        NotificationManager notifications =
            (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (notificationId != 0 && notifications != null) notifications.cancel(notificationId);
        if (resetTimer && appName != null && !appName.isEmpty()) {
            Notification resetNotification = buildNotification(
                "Cây đã héo, phiên học kết thúc",
                "Cây đã héo vì ở lại " + appName + " quá lâu. Mở Focust để bắt đầu phiên mới.",
                ALERT_CHANNEL_ID,
                false,
                null,
                null,
                notificationId,
                true
            );
            if (notifications != null && notificationId != 0) {
                notifications.notify(notificationId, resetNotification);
            }
        }
    }

    private Notification buildNotification(
        String title,
        String body,
        String channelId,
        boolean ongoing
    ) {
        return buildNotification(title, body, channelId, ongoing, null, null, 0, false);
    }

    private Notification buildNotification(
        String title,
        String body,
        String channelId,
        boolean ongoing,
        TrackedApp redApp,
        String packageName,
        int notificationId,
        boolean leaveOnTap
    ) {
        Intent launchIntent = getPackageManager().getLaunchIntentForPackage(getPackageName());
        Intent leaveIntent = launchIntent == null || !leaveOnTap
            ? null
            : new Intent(launchIntent)
                .setAction(ACTION_LEAVE_RED_APP)
                .putExtra(EXTRA_ALERT_NOTIFICATION_ID, notificationId);
        PendingIntent pendingIntent = launchIntent == null ? null : PendingIntent.getActivity(
            this,
            leaveOnTap ? 7000 + (notificationId & 0x3fff) : 0,
            leaveOnTap ? leaveIntent : launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? new Notification.Builder(this, channelId)
            : new Notification.Builder(this);
        builder
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body))
            .setOnlyAlertOnce(true)
            .setOngoing(ongoing)
            .setAutoCancel(!ongoing);
        if (pendingIntent != null) builder.setContentIntent(pendingIntent);
        if (redApp != null && packageName != null) {
            Intent resetIntent = new Intent(this, FocusAppMonitorService.class)
                .setAction(ACTION_RESET_RED_TIMER)
                .putExtra(EXTRA_RED_APP_NAME, redApp.name)
                .putExtra(EXTRA_ALERT_NOTIFICATION_ID, notificationId);
            PendingIntent resetPendingIntent = PendingIntent.getService(
                this,
                6000 + (packageName.hashCode() & 0x3fff),
                resetIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            builder.addAction(
                android.R.drawable.ic_media_play,
                "Ở lại (cây héo)",
                resetPendingIntent
            );
            if (launchIntent != null) {
                builder.addAction(
                    android.R.drawable.ic_menu_close_clear_cancel,
                    "Rời khỏi đây",
                    pendingIntent
                );
            }
        }
        return builder.build();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationChannel serviceChannel = new NotificationChannel(
            SERVICE_CHANNEL_ID,
            "Theo dõi phiên tập trung",
            NotificationManager.IMPORTANCE_LOW
        );
        serviceChannel.setDescription("Trạng thái theo dõi ứng dụng trong phiên tập trung.");
        NotificationChannel alertChannel = new NotificationChannel(
            ALERT_CHANNEL_ID,
            "Nhắc nhở ứng dụng",
            NotificationManager.IMPORTANCE_HIGH
        );
        alertChannel.setDescription("Cảnh báo khi mở ứng dụng trong vùng Đỏ hoặc Vàng.");
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager != null) {
            manager.createNotificationChannel(serviceChannel);
            manager.createNotificationChannel(alertChannel);
        }
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(poller);
        trackedApps.clear();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private static final class TrackedApp {
        final String name;
        final String group;

        TrackedApp(String name, String group) {
            this.name = name;
            this.group = group;
        }
    }
}
