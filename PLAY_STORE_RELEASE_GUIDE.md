# Neon Bastion — Google Play Store Release Guide

This step-by-step launch checklist takes **Neon Bastion** (`neon-bastion/`) from its current pre-release configuration to a compliant, signed **Android App Bundle (`.aab`)** published on **Google Play Console**.

---

## Step 1: Replace `com.anonymous.neonbastion` & Regenerate `google-services.json`

Google Play rejects apps using `com.anonymous.*` package names, and Firebase requires `google-services.json` to match your exact production Android package ID.

1. **Choose a unique reverse-domain package ID**, e.g. `com.<yourstudio>.neonbastion`.
2. **Update `neon-bastion/app.json`**:
   - Set `"expo.android.package"` (currently `"com.anonymous.neonbastion"`) to `"com.<yourstudio>.neonbastion"`.
   - Set `"expo.ios.bundleIdentifier"` (currently `"com.anonymous.neonbastion"`) to `"com.<yourstudio>.neonbastion"`.
3. **Update native Android files** (choose one approach):
   - **Recommended (Expo CNG):** Run `npx expo prebuild --platform android --clean` inside `neon-bastion/` after updating `app.json` (remember to re-verify any custom release `signingConfigs` in `android/app/build.gradle` afterward).
   - **Manual edit:** Update:
     - `neon-bastion/android/app/build.gradle`: `namespace` and `defaultConfig.applicationId` from `'com.anonymous.neonbastion'` to `'com.<yourstudio>.neonbastion'`.
     - Move `MainActivity.kt` and `MainApplication.kt` from `android/app/src/main/java/com/anonymous/neonbastion/` to `android/app/src/main/java/com/<yourstudio>/neonbastion/` and update their `package` declarations.
4. **Regenerate Firebase config (`google-services.json`):**
   - Open **Firebase Console → Project Settings → Your apps → Add app (Android)**.
   - Register package name `com.<yourstudio>.neonbastion` (and add your upload/Play App Signing SHA-1 & SHA-256 fingerprints once generated in Step 4).
   - Download the new `google-services.json` and overwrite `neon-bastion/google-services.json` (and copy to `neon-bastion/android/app/google-services.json` if building directly with Gradle without re-running `expo prebuild`).
   - Verify **Google Analytics** and **Firebase Crashlytics** are enabled in Firebase Console for this Android app (and regenerate `GoogleService-Info.plist` if also shipping iOS).

---

## Step 2: Configure Production AdMob IDs & Host `app-ads.txt`

Currently, `neon-bastion/app.json` and `neon-bastion/src/constants/adUnits.ts` default to Google's official test IDs (`ca-app-pub-3940256099942544~3347511713` and test unit IDs). **Shipping with test IDs generates $0 revenue; shipping with production IDs during local dev risks AdMob policy bans.**

1. **Create the app & ad units in Google AdMob:**
   - Add **Neon Bastion** (Android) in AdMob and note your **AdMob App ID** (`ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY`).
   - Create 3 ad units in AdMob:
     - **Rewarded** (used for 2× Run Shards, Second Wind Revive, Overclock Boost, Buff Reroll, Lab/Crate Skips, Daily Shop Gift)
     - **Interstitial** (used on Game Over with 180s cooldown when user hasn't purchased `neon_no_ads` or `neon_coin_2x`)
     - **Banner** (reserved in `src/constants/adUnits.ts`)
2. **Set the Production AdMob App ID in `neon-bastion/app.json`:**
   - Replace `plugins["react-native-google-mobile-ads"].androidAppId` (and `iosAppId` if building iOS):
     ```json
     [
       "react-native-google-mobile-ads",
       {
         "androidAppId": "ca-app-pub-XXXXXXXXXXXXXXXX~YYYYYYYYYY",
         "iosAppId": "ca-app-pub-XXXXXXXXXXXXXXXX~ZZZZZZZZZZ"
       }
     ]
     ```
   - Also update `android/app/src/main/AndroidManifest.xml` (`com.google.android.gms.ads.APPLICATION_ID`) or re-run `npx expo prebuild --platform android`.
3. **Set Production Unit IDs via `EXPO_PUBLIC_ADMOB_*` environment variables:**
   - `src/constants/adUnits.ts` (`getAdUnit()`) automatically uses Google test IDs when `__DEV__` is `true`, and reads these exact `EXPO_PUBLIC_*` build-time variables in Release builds:
     ```env
     EXPO_PUBLIC_ADMOB_REWARDED_ANDROID=ca-app-pub-XXXXXXXXXXXXXXXX/1111111111
     EXPO_PUBLIC_ADMOB_INTERSTITIAL_ANDROID=ca-app-pub-XXXXXXXXXXXXXXXX/2222222222
     EXPO_PUBLIC_ADMOB_BANNER_ANDROID=ca-app-pub-XXXXXXXXXXXXXXXX/3333333333

     # Optional if also releasing on iOS:
     EXPO_PUBLIC_ADMOB_REWARDED_IOS=ca-app-pub-XXXXXXXXXXXXXXXX/4444444444
     EXPO_PUBLIC_ADMOB_INTERSTITIAL_IOS=ca-app-pub-XXXXXXXXXXXXXXXX/5555555555
     EXPO_PUBLIC_ADMOB_BANNER_IOS=ca-app-pub-XXXXXXXXXXXXXXXX/6666666666
     ```
   - Put these in `.env.production` (do not commit secrets if private, though AdMob unit IDs are public in bundles) or configure them in `eas.json` under `build.production.env` before building.
4. **Configure Google UMP Consent Form in AdMob:**
   - In **AdMob → Privacy & messaging**, create and publish a **GDPR (European regulations)** message (and US state regulations message as applicable) for **Neon Bastion**.
   - `AdService.ts` calls `AdsConsent.requestInfoUpdate()` / `loadAndShowConsentFormIfRequired()` at startup and exposes `showPrivacyOptionsForm()` via **Settings → ACCOUNT & DATA → PRIVACY PREFERENCES**.
5. **Host `app-ads.txt`:**
   - Copy your publisher line from **AdMob → Apps → View all apps → app-ads.txt**, e.g.:
     ```text
     google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0
     ```
   - Host it at `https://<your-developer-domain>/app-ads.txt` (HTTP 200, `text/plain`).
   - Add that exact developer website domain to your **Google Play Console → Store settings** so AdMob can crawl and verify `app-ads.txt`.

---

## Step 3: Install `react-native-iap` & Create the 7 Play Console IAP Products

`neon-bastion/src/services/BillingService.ts` loads `react-native-iap` dynamically so dev builds never crash, but `react-native-iap` is **not yet in `neon-bastion/package.json`**. You must install it before building the production `.aab`.

1. **Install `react-native-iap`:**
   ```bash
   cd /Users/madhav/Projects/game/neon-bastion
   npx expo install react-native-iap
   ```
   - Rebuild native Android code (`npx expo prebuild --platform android`) so the Play Billing native module is autolinked and the `com.android.vending.BILLING` permission is merged into the release manifest.
2. **Upload an initial Internal Testing `.aab`** (after Step 4) so Play Console unlocks the **Monetize → Products → In-app products** menu.
3. **Create the exact 7 In-App Products in Google Play Console** matching `PRODUCT_CATALOG` in `src/services/BillingService.ts`:

   | Exact Product ID (`sku`) | In-Game Title | Reference Price (USD) | Codebase `type` | Play Console Setup & Notes |
   | :--- | :--- | :--- | :--- | :--- |
   | `neon_no_ads` | `NO ADS LIFETIME` | `$4.99` | `non_consumable` | One-time product (not consumed; restored via `restorePurchases()`). Unlocks `noAds` entitlement. |
   | `neon_starter_pack` | `BASTION STARTER BUNDLE` | `$2.99` | `non_consumable` | One-time product (not consumed; `BillingService` guards duplicate restore). Grants 300 Gems, 1,500 Shards, Epic `Plasma Barrel` module. |
   | `neon_coin_2x` | `2× PERMANENT SHARDS` | `$9.99` | `non_consumable` | One-time product (not consumed; restored via `restorePurchases()`). Unlocks `coin2x` entitlement (2× Shards + removes interstitials). |
   | `neon_vip_pass` | `OVERCLOCK VIP (30D)` | `$4.99` | `consumable` | Create as a **One-time product** (managed product) in Play Console—`BillingService.ts` finishes it with `isConsumable: true` so players can renew 30-day VIP + 150 Bonus Gems via `requestPurchase()`. |
   | `neon_gems_100` | `100 GEMS` | `$0.99` | `consumable` | One-time product (consumed by app via `isConsumable: true`). Grants 100 Gems. |
   | `neon_gems_600` | `600 GEMS` | `$4.99` | `consumable` | One-time product (consumed by app via `isConsumable: true`). Grants 600 Gems. |
   | `neon_gems_1500` | `1,500 GEMS` | `$9.99` | `consumable` | One-time product (consumed by app via `isConsumable: true`). Grants 1,500 Gems. |

   - Set every product status to **Active** in Play Console.
   - Add test Gmail accounts under **Play Console → Setup → License testing** to verify sandbox purchases with a test card.

---

## Step 4: Generate Upload Keystore, Configure `signingConfigs.release` & Build Signed `.aab`

Right now, `neon-bastion/android/app/build.gradle` signs `release` builds with `signingConfigs.debug` (`debug.keystore`). Google Play **rejects** `.aab` files signed with a debug key.

### 4.1 Generate an Upload Keystore (`keytool`)
Run this in a secure directory (and **never commit the `.keystore` or passwords to git**):
```bash
keytool -genkeypair -v \
  -storetype PKCS12 \
  -keystore neonbastion-upload.keystore \
  -alias neonbastion-upload \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```
- Back up `neonbastion-upload.keystore`, store password, alias, and key password in a password manager / secure vault. If lost, you must request an upload key reset via Google Play Support.

### 4.2 Verify Target SDK, R8 Minification & Resource Shrinking
1. **Target API Level:** Ensure `targetSdkVersion` and `compileSdkVersion` in `neon-bastion/android/build.gradle` (or via `expo-build-properties` in `app.json`) meet Google Play's current requirement (API `35` / Android 15 minimum; API `36` recommended for new 2026 apps).
2. **R8 & Resource Shrinking:**
   - `neon-bastion/android/gradle.properties` already sets `android.enableMinifyInReleaseBuilds=true` and `android.enablePngCrunchInReleaseBuilds=true`.
   - Enable resource shrinking as well by adding to `neon-bastion/android/gradle.properties`:
     ```properties
     android.enableShrinkResourcesInReleaseBuilds=true
     ```
   - Verify `neon-bastion/android/app/proguard-rules.pro` keeps native reflection classes if R8 strips anything used by Skia, Reanimated (`com.swmansion.reanimated.**` is already present), Firebase, AdMob, or `react-native-iap`.

### 4.3 Configure `signingConfigs.release` in `android/app/build.gradle`
Place `neonbastion-upload.keystore` outside git (or in `android/app/` if gitignored via `*.keystore` in `.gitignore`) and supply credentials via `~/.gradle/gradle.properties` or environment variables:

```groovy
// In neon-bastion/android/app/build.gradle
signingConfigs {
    debug {
        storeFile file('debug.keystore')
        storePassword 'android'
        keyAlias 'androiddebugkey'
        keyPassword 'android'
    }
    release {
        storeFile file(System.getenv("NEON_UPLOAD_STORE_FILE") ?: 'neonbastion-upload.keystore')
        storePassword System.getenv("NEON_UPLOAD_STORE_PASSWORD")
        keyAlias System.getenv("NEON_UPLOAD_KEY_ALIAS") ?: 'neonbastion-upload'
        keyPassword System.getenv("NEON_UPLOAD_KEY_PASSWORD")
    }
}

buildTypes {
    release {
        signingConfig signingConfigs.release
        // ...existing shrinkResources / minifyEnabled / proguardFiles
    }
}
```

### 4.4 Build the Signed `.aab`
Choose **Option A (Local Gradle)** or **Option B (EAS Build)**:

- **Option A — Local Gradle Build:**
  ```bash
  cd /Users/madhav/Projects/game/neon-bastion/android
  ./gradlew bundleRelease
  ```
  Output bundle: `neon-bastion/android/app/build/outputs/bundle/release/app-release.aab`.

- **Option B — EAS Build (Cloud):**
  Create `neon-bastion/eas.json` with a `production` profile (`"android": { "buildType": "app-bundle" }`) and `EXPO_PUBLIC_ADMOB_*` env vars, then run:
  ```bash
  cd /Users/madhav/Projects/game/neon-bastion
  eas build --platform android --profile production
  ```
  (EAS manages Play App Signing credentials if configured via `eas credentials`.)

---

## Step 5: Verify the `.aab` Locally with `bundletool`

Always test the **exact Release `.aab`** (with R8 enabled and no Metro server running) on a physical Android device before uploading to Play Console.

1. **Install `bundletool`** (e.g., `brew install bundletool` on macOS).
2. **Generate an `.apks` archive signed with your upload keystore:**
   ```bash
   bundletool build-apks \
     --bundle=/Users/madhav/Projects/game/neon-bastion/android/app/build/outputs/bundle/release/app-release.aab \
     --output=/tmp/neon-bastion-release.apks \
     --ks=/path/to/neonbastion-upload.keystore \
     --ks-key-alias=neonbastion-upload \
     --connected-device
   ```
3. **Install onto a connected physical Android device (`adb devices`):**
   ```bash
   bundletool install-apks --apks=/tmp/neon-bastion-release.apks
   ```
4. **Release Smoke-Test Checklist:**
   - [ ] App launches cleanly to Battle screen without Metro running.
   - [ ] Verify 64-bit native ABIs (`arm64-v8a` and `armeabi-v7a`) exist inside the `.aab` (`unzip -l app-release.aab | grep .so`).
   - [ ] Skia canvas renders at 60/120 FPS through Wave 1 → Buff Picker → Game Over → Workshop → Modules → Shop.
   - [ ] Google UMP consent dialog triggers on fresh install in EEA/test mode, and **Settings → PRIVACY PREFERENCES** re-opens it.
   - [ ] Test AdMob ads load (use AdMob test device ID if verifying on your own phone—never click your own live production ads!).
   - [ ] License-tester sandbox purchase succeeds for a consumable (`neon_gems_100`) and non-consumable (`neon_no_ads`), and **RESTORE PURCHASES** restores `neon_no_ads`.
   - [ ] Check `adb logcat` for any R8/ProGuard `ClassNotFoundException` or native crashes.

---

## Step 6: Play Console Compliance, Store Declarations & 12-Tester Closed Testing

Before submitting for review, complete all Play Console **App content** declarations:

### 6.1 Privacy Policy & Data Safety Form
1. **Privacy Policy URL:** Host `PRIVACY_POLICY.md` as an HTTPS webpage (with placeholders filled in) and paste the URL into **Play Console → App content → Privacy policy**.
2. **Data Safety Form:** Declare:
   - **Does your app collect or share any of the required user data types?** → **Yes**.
   - **Is all of the user data collected by your app encrypted in transit?** → **Yes** (AdMob, Firebase, and Google Play Billing use HTTPS/TLS).
   - **Data deletion:** Note that local MMKV save data can be deleted in-app via **Settings → RESET PROGRESS**, and provide your privacy email for Firebase/identifier deletion inquiries.
   - **Data types to declare (mapped to SDKs in `neon-bastion`):**
     - **Device or other IDs** (Advertising ID / app-instance IDs) — *Collected & Shared* — Purposes: *Advertising or marketing* (AdMob), *Analytics* (Firebase), *Fraud prevention, security, and compliance*.
     - **App activity → App interactions** — *Collected* — Purposes: *Analytics* (Firebase Analytics gameplay/UI events), *Advertising or marketing* (AdMob ad interactions).
     - **App info and performance → Crash logs & Diagnostics** — *Collected* — Purposes: *Analytics*, *App functionality* (Firebase Crashlytics / error logging).
     - **Financial info → Purchase history** — *Collected* — Purposes: *App functionality* (Google Play Billing SKU entitlements & Restore Purchases).
     - *(Local MMKV save data stored strictly on-device does not leave the device.)*

### 6.2 Advertising ID (`AD_ID`) Declaration
- In **Play Console → App content → Advertising ID**:
  - Select **Yes**, the app uses an Advertising ID.
  - Check **Analytics** and **Advertising or marketing** (and **Fraud prevention, security, and compliance** if desired).
  - Ensure `com.google.android.gms.permission.AD_ID` is present in the merged release `AndroidManifest.xml` (automatically merged by `react-native-google-mobile-ads` / Play Services Ads SDK).

### 6.3 Target Audience & Content Rating (IARC)
1. **Target Audience:**
   - Select **13–15, 16–17, 18 and over** (i.e., **13+**). Do **not** include children under 13 unless you completely remove standard behavioral AdMob ads and comply with Google Play Families Policy.
2. **IARC Content Rating Questionnaire:**
   - Category: **Game** (Action / Tower Defense).
   - **Violence:** Minimal / stylized abstract geometric / sci-fi fantasy violence (turret shooting neon shapes).
   - **In-App Purchases / Digital Goods:** **Yes**.
   - **Loot Boxes / Random Item Purchases (Module Gacha):**
     - Because players can spend **Gems** (purchasable via IAP) on Module pulls in the Shop, disclose random-item mechanics accurately in IARC and **clearly display the exact drop rates in the Shop UI** (matching `rollModuleRarity` in `src/store/useMetaStore.ts`):
       - **Common:** `55%`
       - **Rare:** `30%`
       - **Epic:** `12%`
       - **Legendary:** `3%`
       - **Pity Guarantee:** Guaranteed **Epic or Legendary** on every **10th pull** (`80%` Epic / `20%` Legendary when pity triggers).

### 6.4 12-Tester, 14-Day Closed Testing Track (New Personal Play Accounts)
Google Play requires personal developer accounts created after November 2023 to complete closed testing before Production access is unlocked:

1. Upload your signed `.aab` to **Testing → Closed testing** (enable **Google Play App Signing** when prompted on first upload).
2. Configure **Countries/regions** and create an email list of **at least 12 testers** (recommend 15–20 so dropouts don't reset the clock).
3. Share the Play Store opt-in link and ensure **at least 12 testers stay opted in continuously for at least 14 consecutive days** while actively playing builds.
4. Monitor **Firebase Crashlytics** and **Play Console → Android vitals** throughout the 14 days (target **>99.5% crash-free sessions**, zero ANRs) and push patch builds if any issues appear.
5. After 14 continuous days of closed testing, click **Apply for production** in Play Console, answer the closed-testing summary questions, and submit your Store Listing (512×512 icon, 1024×500 feature graphic, 4–8 1080×1920 screenshots, and optional 30s gameplay video) for Production review.
