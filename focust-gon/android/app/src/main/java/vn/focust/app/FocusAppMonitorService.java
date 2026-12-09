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
    public static final String EXTRA_PLANT = "plant";
    public static final String EXTRA_HOLO_STATE = "holoState";
    public static final String EXTRA_PROGRESS = "progress";
    public static final String EXTRA_RED_APP_NAME = "redAppName";
    public static final String EXTRA_ALERT_NOTIFICATION_ID = "alertNotificationId";
    public static final String PREFERENCES_NAME = "focust_focus_monitor_state";
    public static final String PENDING_RED_APP_RESET_KEY = "pending_red_app_reset";

    private static final String SERVICE_CHANNEL_ID = "focust_focus_monitor";
    private static final String ALERT_CHANNEL_ID = "focust_app_alerts";
    private static final int SERVICE_NOTIFICATION_ID = 4310;
    private static final long POLL_INTERVAL_MS = 1000;
    private static final long ALERT_COOLDOWN_MS = 15000;
    // Ở app Đỏ quá 10 giây hoặc app Vàng quá 1 phút thì cây héo và phiên kết thúc. App khác (Xanh) không sao.
    private static final int RED_LIMIT_SECONDS = 10;
    private static final int YELLOW_LIMIT_SECONDS = 60;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Map<String, TrackedApp> trackedApps = new HashMap<>();
    private final Map<String, Long> lastAlerts = new HashMap<>();
    private final Map<Integer, Runnable> pendingRedChoices = new HashMap<>();
    private UsageStatsManager usageStatsManager;
    private long lastQueryTime;
    private long expiresAt;
    private String foregroundPackage;
    private int outSeconds;
    private long startedAt;
    private int durationSeconds;
    private int totalSeconds;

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
            if (checkWilt(now)) return;
            HoloPlantLink.send(FocusAppMonitorService.this, HoloPlantLink.FOCUS, progress(now), 0);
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
            // Gửi trạng thái cuối cho HoloPlant: tạm dừng giữ nguyên cây, héo, hoàn thành hoặc về chờ.
            int holoState = intent == null ? -1 : intent.getIntExtra(EXTRA_HOLO_STATE, -1);
            int holoProgress = intent == null ? 0 : intent.getIntExtra(EXTRA_PROGRESS, 0);
            if (holoState == HoloPlantLink.WILTED) HoloPlantLink.send(this, HoloPlantLink.IDLE, holoProgress, 100);
            else if (holoState >= 0) HoloPlantLink.send(this, holoState, holoProgress, 0);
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
        // Không có app Đỏ/Vàng vẫn chạy để HoloPlant lớn theo phiên.
        if (durationSeconds <= 0) {
            stopSelf();
            return START_NOT_STICKY;
        }

        totalSeconds = Math.max(durationSeconds, intent.getIntExtra(EXTRA_TOTAL_SECONDS, durationSeconds));
        String plant = intent.getStringExtra(EXTRA_PLANT);
        HoloPlantLink.plant = plant == null ? "" : plant.replaceAll("[^a-z0-9_]", "");
        startedAt = System.currentTimeMillis();
        expiresAt = startedAt + durationSeconds * 1000L;
        HoloPlantLink.send(this, HoloPlantLink.FOCUS, progress(startedAt), 0);
        getSharedPreferences(PREFERENCES_NAME, MODE_PRIVATE)
            .edit()
            .remove(PENDING_RED_APP_RESET_KEY)
            .apply();
        lastQueryTime = System.currentTimeMillis();
        foregroundPackage = null;
        outSeconds = 0;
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
            if (identifier.isEmpty() || (!"red".equals(group) && !"yellow".equals(group))) continue;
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
                foregroundPackage = null;  // tắt màn hình thì không tính là đang dùng app
                continue;
            }
            boolean foregroundEvent = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
                ? eventType == UsageEvents.Event.ACTIVITY_RESUMED
                : eventType == UsageEvents.Event.MOVE_TO_FOREGROUND;
            if (!foregroundEvent) continue;

            if (!event.getPackageName().equals(foregroundPackage)) outSeconds = 0;
            foregroundPackage = event.getPackageName();
            TrackedApp app = trackedApps.get(foregroundPackage);
            if (app != null) postAppAlert(foregroundPackage, app, now);
        }
        lastQueryTime = now;
    }

    private void postAppAlert(String packageName, TrackedApp app, long now) {
        Long lastAlert = lastAlerts.get(packageName);
        if (lastAlert != null && now - lastAlert < ALERT_COOLDOWN_MS) return;
        lastAlerts.put(packageName, now);

        boolean redApp = "red".equals(app.group);
        String title = "Cây của bạn sắp héo!";
        String body = app.name + (redApp
            ? " thuộc vùng Đỏ. Quay lại Focust trong 10 giây, nếu không cây sẽ héo."
            : " thuộc vùng Vàng. Quay lại Focust trong 1 phút, nếu không cây sẽ héo.");
        int notificationId = 5000 + (packageName.hashCode() & 0x3fff);
        ((NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE))
            .notify(
                notificationId,
                buildNotification(title, body, ALERT_CHANNEL_ID, false)
            );
    }

    /** Đếm thời gian ở app Đỏ/Vàng. Quá giới hạn: báo cho app biết cây héo rồi dừng theo dõi. */
    private boolean checkWilt(long now) {
        TrackedApp app = foregroundPackage == null ? null : trackedApps.get(foregroundPackage);
        if (app == null) {
            outSeconds = 0;
            return false;
        }
        outSeconds++;
        int limit = "red".equals(app.group) ? RED_LIMIT_SECONDS : YELLOW_LIMIT_SECONDS;
        if (outSeconds <= limit) return false;
        HoloPlantLink.send(this, HoloPlantLink.IDLE, progress(now), 100);
        resolveRedAppChoice(app.name, 5000 + (foregroundPackage.hashCode() & 0x3fff), true);
        stopSelf();
        return true;
    }

    private int progress(long now) {
        if (totalSeconds <= 0) return 0;
        long done = totalSeconds - durationSeconds + (now - startedAt) / 1000;
        return (int) Math.max(0, Math.min(100, done * 100 / totalSeconds));
    }

    private void resolveRedAppChoice(String appName, int notificationId, boolean resetTimer) {
        Runnable timeout = pendingRedChoices.remove(notificationId);
        if (timeout != null) handler.removeCallbacks(timeout);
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
                "Cây đã héo",
                "Bạn ở " + appName + " quá lâu nên cây đã héo và phiên học kết thúc.",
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
                "Tiếp tục (reset timer)",
                resetPendingIntent
            );
            if (launchIntent != null) {
                builder.addAction(
                    android.R.drawable.ic_menu_close_clear_cancel,
                    "Rời app Đỏ",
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
        NotificationManager notifications =
            (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        for (Map.Entry<Integer, Runnable> entry : pendingRedChoices.entrySet()) {
            handler.removeCallbacks(entry.getValue());
            if (notifications != null) notifications.cancel(entry.getKey());
        }
        pendingRedChoices.clear();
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
