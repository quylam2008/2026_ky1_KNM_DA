package vn.focust.app;

import android.accessibilityservice.AccessibilityService;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Đọc địa chỉ trên thanh URL của trình duyệt để biết trang web đang mở thuộc vùng nào. Không lưu, không gửi đi đâu. */
public class FocusWebWatcher extends AccessibilityService {
    // Mã ô địa chỉ của các trình duyệt phổ biến trên Android.
    private static final Map<String, String> URL_BARS = new HashMap<>();
    static {
        URL_BARS.put("com.android.chrome", "com.android.chrome:id/url_bar");
        URL_BARS.put("com.chrome.beta", "com.chrome.beta:id/url_bar");
        URL_BARS.put("com.microsoft.emmx", "com.microsoft.emmx:id/url_bar");
        URL_BARS.put("com.brave.browser", "com.brave.browser:id/url_bar");
        URL_BARS.put("com.coccoc.trinhduyet", "com.coccoc.trinhduyet:id/url_bar");
        URL_BARS.put("com.opera.browser", "com.opera.browser:id/url_field");
        URL_BARS.put("com.sec.android.app.sbrowser", "com.sec.android.app.sbrowser:id/location_bar_edit_text");
        URL_BARS.put("org.mozilla.firefox", "org.mozilla.firefox:id/mozac_browser_toolbar_url_view");
    }

    static boolean isEnabled(android.content.Context context) {
        String enabled = android.provider.Settings.Secure.getString(
            context.getContentResolver(),
            android.provider.Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        );
        return enabled != null && enabled.contains(context.getPackageName() + "/");
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event.getPackageName() == null) return;
        String pkg = event.getPackageName().toString();
        String barId = URL_BARS.get(pkg);
        if (barId == null) return;
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return;
        List<AccessibilityNodeInfo> bars = root.findAccessibilityNodeInfosByViewId(barId);
        if (bars == null || bars.isEmpty() || bars.get(0).getText() == null) return;
        // Đang gõ địa chỉ thì ô có focus; chờ trang mở hẳn mới đổi.
        if (bars.get(0).isFocused()) return;
        String host = hostOf(bars.get(0).getText().toString());
        if (host == null) return;
        if (!host.equals(FocusAppMonitorService.browserHost)) android.util.Log.d("FocustWeb", pkg + " " + host);
        FocusAppMonitorService.browserPackage = pkg;
        FocusAppMonitorService.browserHost = host;
    }

    static String hostOf(String text) {
        String t = text.trim().toLowerCase();
        int scheme = t.indexOf("://");
        if (scheme >= 0) t = t.substring(scheme + 3);
        int end = t.length();
        for (char c : new char[] {'/', '?', '#', ':', ' '}) {
            int i = t.indexOf(c);
            if (i >= 0 && i < end) end = i;
        }
        t = t.substring(0, end);
        if (t.startsWith("www.")) t = t.substring(4);
        if (t.startsWith("m.")) t = t.substring(2);
        return t.contains(".") ? t : null;
    }

    @Override
    public void onInterrupt() {}
}
