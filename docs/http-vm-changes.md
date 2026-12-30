# HTTP VM Backend & Android APK Changes (Before vs. After)

This document summarizes every change made so the **ExpensePulse Android APK** can communicate with the backend running over plain **HTTP** on the VM (`http://129.203.69.63:3000/api`), why each layer failed previously, and how to revert safely when moving to HTTPS.

> [!WARNING]
> Plain `http://` sends usernames, 4-digit PINs, JWT tokens, and expense/income data unencrypted over the network. Treat this HTTP configuration as temporary until HTTPS is configured on the VM.

---

## How the Request Flows

```mermaid
flowchart LR
  App["Android APK\nOrigin: https://localhost"] -->|"1. Mixed content check\n(capacitor.config.ts)"| WC["WebView"]
  WC -->|"2. Cleartext HTTP check\n(network_security_config.xml)"| Net["Network"]
  Net -->|"3. CORS check\n(backend2/.env CORS_ORIGIN)"| VM["VM Backend\nhttp://129.203.69.63:3000/api"]
```

Every one of the three gates had to allow the request before sign-in could succeed in the APK.

---

## Before vs. After Changes

### 1. Capacitor Mixed Content — [`frontend/capacitor.config.ts`](../frontend/capacitor.config.ts)

Because the Android WebView runs the app at `https://localhost`, calling an `http://` API is classified as **mixed content** (HTTPS page calling an HTTP endpoint).

```diff
   server: {
     androidScheme: 'https',
   },
   android: {
-    allowMixedContent: false,
+    allowMixedContent: true,
   },
```

| | Behavior |
|---|---|
| **Before** | `allowMixedContent: false` — Android WebView blocked all `http://` API calls from `https://localhost`. |
| **After** | `allowMixedContent: true` — Allows `https://localhost` to call the HTTP VM endpoint while keeping `androidScheme: 'https'` intact (preserving `localStorage` and origin consistency). |

---

### 2. Android Cleartext Traffic Policy — [`frontend/android/app/src/main/res/xml/network_security_config.xml`](../frontend/android/app/src/main/res/xml/network_security_config.xml)

Starting with **Android 9 (API 28)**, the OS blocks plain `http://` (cleartext) network requests by default.

**Before:** File did not exist (all cleartext HTTP blocked by Android).

**After:** Added a domain-scoped config allowing cleartext HTTP **only** for the VM IP (`129.203.69.63`), rather than enabling cleartext globally for all hosts:

```xml
<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
    <domain-config cleartextTrafficPermitted="true">
        <domain includeSubdomains="false">129.203.69.63</domain>
    </domain-config>
</network-security-config>
```

---

### 3. Android Manifest Reference — [`frontend/android/app/src/main/AndroidManifest.xml`](../frontend/android/app/src/main/AndroidManifest.xml)

Linked the new network security config into the `<application>` tag.

```diff
     <application
         android:allowBackup="true"
         android:icon="@mipmap/ic_launcher"
         android:label="@string/app_name"
+        android:networkSecurityConfig="@xml/network_security_config"
         android:roundIcon="@mipmap/ic_launcher_round"
         android:supportsRtl="true"
         android:theme="@style/AppTheme">
```

| | Behavior |
|---|---|
| **Before** | Default Android network policy applied — HTTP requests to `129.203.69.63` were rejected at the OS level. |
| **After** | Cleartext HTTP is allowed specifically for `129.203.69.63`; all other hosts still require HTTPS. |

*(Changes 1–3 were committed in `a45b367`: `changes to allow http ip of vm`.)*

---

### 4. Backend CORS Origins — `backend2/.env` *(and on the VM)*

```diff
- CORS_ORIGIN=http://localhost:5173
+ CORS_ORIGIN=http://localhost:5173,https://localhost,capacitor://localhost
```

| | Behavior |
|---|---|
| **Before** | Only `http://localhost:5173` was allowed. The APK's origin (`https://localhost`) was rejected, producing `Failed to fetch`. |
| **After** | Matches [`backend2/.env.example`](../backend2/.env.example) and allows local web dev (`http://localhost:5173`), Android Capacitor (`https://localhost`), and iOS Capacitor (`capacitor://localhost`). |

---

### 5. Frontend Build API URL

The backend uses a global `/api` prefix ([`backend2/src/main.ts`](../backend2/src/main.ts)), so the APK build must include `/api`:

| | Value |
|---|---|
| **Local dev (`frontend/.env`)** | `VITE_API_URL=http://localhost:3000/api` |
| **VM APK build (`api_url` / `VITE_API_URL`)** | `VITE_API_URL=http://129.203.69.63:3000/api` |

---

## Why It Worked in Postman and on Render

### Why Postman worked while the APK showed `Failed to fetch`
- **Postman** is not a browser or WebView, so it does **not** enforce CORS preflight checks or mixed-content restrictions.
- **The Android APK** runs inside Android WebView (`Origin: https://localhost`), so it enforces mixed content, Android cleartext rules, **and** CORS. When `https://localhost` was missing from `CORS_ORIGIN`, WebView rejected the response with `Failed to fetch`.

### Why Render worked without editing `CORS_ORIGIN`
In [`backend2/src/main.ts`](../backend2/src/main.ts):

```ts
const corsOrigin = config.get<string>(
  'CORS_ORIGIN',
  'http://localhost:5173,https://localhost,capacitor://localhost',
);
```

- **On Render:** `.env` is ignored by git, so `CORS_ORIGIN` was either unset (falling back to the default above, which already includes `https://localhost` and `capacitor://localhost`) or configured with those origins in Render's dashboard.
- **On the VM:** Copying the local `backend2/.env` explicitly set `CORS_ORIGIN=http://localhost:5173`, which **overrode** the built-in default and dropped the Capacitor origins.

---

## Moving Back to HTTPS Later

Once you place HTTPS in front of your VM (e.g., Caddy with a domain or `129-203-69-63.sslip.io` + ports `80`/`443`):

1. Revert `allowMixedContent` in [`frontend/capacitor.config.ts`](../frontend/capacitor.config.ts) back to `false`.
2. Delete [`frontend/android/app/src/main/res/xml/network_security_config.xml`](../frontend/android/app/src/main/res/xml/network_security_config.xml) and remove `android:networkSecurityConfig="@xml/network_security_config"` from [`frontend/android/app/src/main/AndroidManifest.xml`](../frontend/android/app/src/main/AndroidManifest.xml).
3. Keep `CORS_ORIGIN=http://localhost:5173,https://localhost,capacitor://localhost` (plus any hosted web frontend URL) on the VM.
4. Rebuild the APK using `https://<your-host>/api` as `VITE_API_URL`.
