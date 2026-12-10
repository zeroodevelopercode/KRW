package com.rwbz.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.VpnService;
import android.os.Build;
import android.provider.Settings;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.wireguard.android.backend.GoBackend;
import com.wireguard.android.backend.Tunnel;
import com.wireguard.config.Config;
import com.wireguard.crypto.Key;
import com.wireguard.crypto.KeyPair;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "RwbzWireGuard")
public class RwbzWireGuardPlugin extends Plugin {
    private static final String PREFS = "rwbz_wireguard";
    private static final String PRIVATE_KEY = "private_key_ciphertext";
    private static final String KEY_ALIAS = "rwbz_wireguard_keystore_key";
    private static final String SERVER_PUBLIC_KEY = "dqWTf7yL1M6x4mmZCMkhP3F8xl76Bp2sVzNB2XCCh2U=";
    private static final String ENDPOINT = "199.246.88.184:51820";
    private static final String TUNNEL_NAME = "rwbz";
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private GoBackend backend;
    private String pendingAssignedIp;
    private String pendingServerPublicKey;
    private String pendingServerEndpoint;
    private final Tunnel tunnel = new Tunnel() {
        @Override public String getName() { return TUNNEL_NAME; }
        @Override public void onStateChange(State state) { }
    };

    @Override
    public void load() {
        backend = new GoBackend(getContext().getApplicationContext());
    }

    @PluginMethod
    public void getIdentity(PluginCall call) {
        executor.execute(() -> {
            try {
                KeyPair pair = loadOrCreateKeyPair();
                JSObject result = new JSObject();
                result.put("publicKey", pair.getPublicKey().toBase64());
                result.put("registered", false);
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Could not prepare this device's WireGuard identity.", error);
            }
        });
    }

    @PluginMethod
    public void getDeviceInfo(PluginCall call) {
        String androidId = Settings.Secure.getString(getContext().getContentResolver(), Settings.Secure.ANDROID_ID);
        if (androidId == null || androidId.length() < 8) {
            call.reject("Could not identify this Android device.");
            return;
        }
        JSObject result = new JSObject();
        result.put("deviceId", "android:" + androidId);
        result.put("deviceName", Build.MANUFACTURER + " " + Build.MODEL);
        call.resolve(result);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        try {
            JSObject result = new JSObject();
            result.put("active", backend != null && backend.getState(tunnel) == Tunnel.State.UP);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not read connection status.", error);
        }
    }

    @PluginMethod
    public void start(PluginCall call) {
        JSObject config = call.getObject("config");
        String assignedIp = config == null ? null : config.optString("assignedIp", "");
        String serverPublicKey = config == null ? null : config.optString("serverPublicKey", "");
        String serverEndpoint = config == null ? null : config.optString("serverEndpoint", "");
        if (!validAssignedIp(assignedIp) || !serverPublicKey.matches("^[A-Za-z0-9+/]{43}=$")
                || !serverEndpoint.matches("^[A-Za-z0-9.-]+:\\d{1,5}$")) {
            call.reject("Konfigurasi server RWBZ belum valid atau perangkat belum terdaftar.");
            return;
        }
        int port;
        try {
            port = Integer.parseInt(serverEndpoint.substring(serverEndpoint.lastIndexOf(':') + 1));
        } catch (Exception error) {
            call.reject("Endpoint server RWBZ tidak valid.");
            return;
        }
        if (port < 1 || port > 65535) {
            call.reject("Port server RWBZ tidak valid.");
            return;
        }
        pendingAssignedIp = assignedIp;
        pendingServerPublicKey = serverPublicKey;
        pendingServerEndpoint = serverEndpoint;
        Intent permissionIntent = VpnService.prepare(getContext());
        if (permissionIntent != null) {
            startActivityForResult(call, permissionIntent, "vpnPermissionResult");
            return;
        }
        activate(call);
    }

    private boolean validAssignedIp(String value) {
        if (value == null || !value.matches("^10\\.66\\.0\\.(?:[3-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-4])$")) return false;
        return true;
    }

    @ActivityCallback
    private void vpnPermissionResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != android.app.Activity.RESULT_OK) {
            call.reject("VPN permission was not granted.");
            return;
        }
        activate(call);
    }

    private void activate(PluginCall call) {
        executor.execute(() -> {
            try {
                KeyPair pair = loadOrCreateKeyPair();
                if (!validAssignedIp(pendingAssignedIp) || pendingServerPublicKey == null || pendingServerEndpoint == null) {
                    throw new IllegalStateException("Server provisioning data is missing.");
                }
                String configText = "[Interface]\n"
                    + "PrivateKey = " + pair.getPrivateKey().toBase64() + "\n"
                    + "Address = " + pendingAssignedIp + "/32\n"
                    + "DNS = 1.1.1.1\n"
                    + "MTU = 1420\n\n"
                    + "[Peer]\n"
                    + "PublicKey = " + pendingServerPublicKey + "\n"
                    + "Endpoint = " + pendingServerEndpoint + "\n"
                    + "AllowedIPs = 0.0.0.0/0\n"
                    + "PersistentKeepalive = 25\n";
                Config config = Config.parse(new ByteArrayInputStream(configText.getBytes(StandardCharsets.UTF_8)));
                backend.setState(tunnel, Tunnel.State.UP, config);
                JSObject result = new JSObject();
                result.put("active", true);
                result.put("publicKey", pair.getPublicKey().toBase64());
                call.resolve(result);
            } catch (Exception error) {
                call.reject("RWBZ could not start the secure tunnel: " + error.getMessage(), error);
            }
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        executor.execute(() -> {
            try {
                if (backend != null) backend.setState(tunnel, Tunnel.State.DOWN, null);
                JSObject result = new JSObject();
                result.put("active", false);
                call.resolve(result);
            } catch (Exception error) {
                call.reject("RWBZ could not stop the tunnel.", error);
            }
        });
    }

    private KeyPair loadOrCreateKeyPair() throws Exception {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String stored = prefs.getString(PRIVATE_KEY, null);
        if (stored != null) {
            byte[] packed = Base64.decode(stored, Base64.NO_WRAP);
            byte[] iv = new byte[12];
            System.arraycopy(packed, 0, iv, 0, iv.length);
            byte[] encrypted = new byte[packed.length - iv.length];
            System.arraycopy(packed, iv.length, encrypted, 0, encrypted.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateAesKey(), new GCMParameterSpec(128, iv));
            String privateKey = new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
            return new KeyPair(Key.fromBase64(privateKey));
        }

        KeyPair pair = new KeyPair();
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateAesKey());
        byte[] encrypted = cipher.doFinal(pair.getPrivateKey().toBase64().getBytes(StandardCharsets.UTF_8));
        byte[] iv = cipher.getIV();
        byte[] packed = new byte[iv.length + encrypted.length];
        System.arraycopy(iv, 0, packed, 0, iv.length);
        System.arraycopy(encrypted, 0, packed, iv.length, encrypted.length);
        prefs.edit().putString(PRIVATE_KEY, Base64.encodeToString(packed, Base64.NO_WRAP)).apply();
        return pair;
    }

    private SecretKey getOrCreateAesKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        java.security.Key existing = keyStore.getKey(KEY_ALIAS, null);
        if (existing instanceof SecretKey) return (SecretKey) existing;

        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        KeyGenParameterSpec.Builder spec = new KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT
        ).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
         .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
         .setRandomizedEncryptionRequired(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) spec.setUnlockedDeviceRequired(true);
        generator.init(spec.build());
        return generator.generateKey();
    }
}
