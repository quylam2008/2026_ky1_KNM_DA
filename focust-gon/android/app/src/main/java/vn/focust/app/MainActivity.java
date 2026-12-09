package vn.focust.app;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.content.Intent;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(InstalledAppsPlugin.class);
        super.onCreate(savedInstanceState);
        handleRedAppNotificationIntent(getIntent());
        requestHoloPlantPermissions();
    }

    private void requestHoloPlantPermissions() {
        String[] permissions = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
            ? new String[] { Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT }
            : new String[] { Manifest.permission.ACCESS_FINE_LOCATION };
        for (String permission : permissions) {
            if (checkSelfPermission(permission) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(permissions, 4311);
                return;
            }
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleRedAppNotificationIntent(intent);
    }

    private void handleRedAppNotificationIntent(Intent intent) {
        if (intent == null || !FocusAppMonitorService.ACTION_LEAVE_RED_APP.equals(intent.getAction())) return;
        Intent serviceIntent = new Intent(this, FocusAppMonitorService.class)
            .setAction(FocusAppMonitorService.ACTION_LEAVE_RED_APP)
            .putExtra(
                FocusAppMonitorService.EXTRA_ALERT_NOTIFICATION_ID,
                intent.getIntExtra(FocusAppMonitorService.EXTRA_ALERT_NOTIFICATION_ID, 0)
            );
        startService(serviceIntent);
        intent.setAction(null);
    }
}
