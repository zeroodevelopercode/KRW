package com.rwbz.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "RwbzUpdater")
public class RwbzUpdaterPlugin extends Plugin {
  @PluginMethod
  public void checkInstallPermission(PluginCall call) {
    boolean allowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getContext().getPackageManager().canRequestPackageInstalls();
    JSObject result = new JSObject();
    result.put("allowed", allowed);
    call.resolve(result);
  }

  @PluginMethod
  public void openInstallSettings(PluginCall call) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      getContext().startActivity(intent);
    }
    call.resolve();
  }

  @PluginMethod
  public void downloadAndInstall(PluginCall call) {
    String source = call.getString("url", "");
    if (!source.startsWith("https://github.com/zeroodevelopercode/KRW/releases/")) {
      call.reject("Invalid RWBZ update source.", "INVALID_UPDATE_URL");
      return;
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getContext().getPackageManager().canRequestPackageInstalls()) {
      call.reject("Allow RWBZ to install updates in Android settings first.", "INSTALL_PERMISSION_REQUIRED");
      return;
    }
    new Thread(() -> {
      HttpURLConnection connection = null;
      try {
        connection = (HttpURLConnection) new URL(source).openConnection();
        connection.setInstanceFollowRedirects(true);
        connection.setConnectTimeout(20000);
        connection.setReadTimeout(90000);
        connection.setRequestProperty("User-Agent", "RWBZ-Android-Updater");
        connection.connect();
        int status = connection.getResponseCode();
        if (status < 200 || status >= 300) throw new Exception("Download failed (HTTP " + status + ").");
        File apk = new File(getContext().getCacheDir(), "rwbz-update.apk");
        try (InputStream input = connection.getInputStream(); FileOutputStream output = new FileOutputStream(apk)) {
          byte[] buffer = new byte[16384];
          int count;
          long received = 0;
          long total = connection.getContentLengthLong();
          long lastUpdate = 0;
          int lastPercent = -1;
          while ((count = input.read(buffer)) != -1) {
            output.write(buffer, 0, count);
            received += count;
            int percent = total > 0 ? (int) Math.min(100, (received * 100) / total) : -1;
            long now = System.currentTimeMillis();
            if (percent != lastPercent || now - lastUpdate >= 250) {
              JSObject progress = new JSObject();
              progress.put("phase", "download");
              progress.put("received", received);
              progress.put("total", total);
              progress.put("percent", percent);
              getActivity().runOnUiThread(() -> notifyListeners("downloadProgress", progress));
              lastPercent = percent;
              lastUpdate = now;
            }
          }
          output.flush();
        }
        if (!apk.exists() || apk.length() < 100 * 1024) throw new Exception("Downloaded APK is incomplete.");
        JSObject completed = new JSObject();
        completed.put("phase", "install");
        completed.put("received", apk.length());
        completed.put("total", apk.length());
        completed.put("percent", 100);
        getActivity().runOnUiThread(() -> notifyListeners("downloadProgress", completed));
        Uri apkUri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
        Intent install = new Intent(Intent.ACTION_VIEW);
        install.setDataAndType(apkUri, "application/vnd.android.package-archive");
        install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(install);
        JSObject result = new JSObject();
        result.put("started", true);
        getActivity().runOnUiThread(() -> call.resolve(result));
      } catch (Exception error) {
        getActivity().runOnUiThread(() -> call.reject(error.getMessage() == null ? "Unable to install update." : error.getMessage(), "UPDATE_FAILED"));
      } finally {
        if (connection != null) connection.disconnect();
      }
    }, "rwbz-apk-updater").start();
  }
}
