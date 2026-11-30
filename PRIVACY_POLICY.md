# Privacy Policy — Neon Bastion

**Effective Date:** `[YYYY-MM-DD]`  
**Last Updated:** `[YYYY-MM-DD]`  
**Developer / Studio:** `[YOUR STUDIO / DEVELOPER NAME]`  
**Contact Email:** `[privacy@yourdomain.com]`  
**Website:** `[https://yourdomain.com]`

---

## 1. Overview

This Privacy Policy explains how `[YOUR STUDIO / DEVELOPER NAME]` ("we", "us", or "our") handles information when you play the mobile game **Neon Bastion** (the "Game") on Android or iOS.

We are committed to protecting your privacy and being transparent about the data processed by the Game and its integrated third-party services. By downloading or playing **Neon Bastion**, you agree to the practices described in this Privacy Policy.

---

## 2. Information Stored Locally on Your Device (MMKV)

**Neon Bastion** stores your game save data locally on your device using **MMKV** (`react-native-mmkv`, storage ID `neon_bastion_meta_v1`).

Data stored locally on your device includes:
- Gameplay progression (highest wave reached, unlocked tiers, Shards, Gems, Workshop & Research Lab upgrade levels)
- Inventory and equipment (collected and equipped Neon Modules, supply crate timers, pity counter)
- Daily quests, login streak, and claimed milestone rewards
- Purchase entitlements unlocked on your device (such as No Ads Lifetime, 2× Permanent Shards, and Overclock VIP status)
- Game settings (audio volume, haptics toggle, target FPS, selected Core Skin)

This local save data remains on your device and is **not** transmitted to our own servers. You can erase your local progression at any time inside the Game via **Settings → ACCOUNT & DATA → RESET PROGRESS**, or by uninstalling the Game.

---

## 3. Advertising & Consent (Google AdMob & UMP SDK)

**Neon Bastion** displays optional Rewarded Ads (for in-game bonuses such as 2× Run Shards, Second Wind Revive, Overclock Boost, Buff Rerolls, Lab/Crate skips, and Daily Shop Gifts) and occasional Interstitial Ads (for players who have not purchased an ad-removal pack).

Ads are served via **Google AdMob** (`react-native-google-mobile-ads`) and consent is managed using Google's **User Messaging Platform (UMP) SDK**.

### 3.1 Data Collected by Google AdMob
Depending on your region and consent choices, Google AdMob and its certified ad mediation partners may collect and process:
- **Device & Advertising Identifiers:** Android Advertising ID (`AD_ID`) or Apple Identifier for Advertisers (IDFA, where permitted)
- **Device & Network Information:** Device model, operating system version, screen dimensions, language, IP address (used for approximate country/region-level geolocation and fraud prevention)
- **Ad Interaction Data:** Ad impressions, views, clicks, and conversion events
- **Diagnostics:** Ad-loading performance and crash/error telemetry

### 3.2 Personalized vs. Non-Personalized Ads & UMP Consent
If you are located in the European Economic Area (EEA), the United Kingdom, or another jurisdiction requiring prior consent (including applicable US state privacy frameworks), **Neon Bastion** presents a Google UMP consent dialog before loading ads.
- If you grant consent, AdMob may serve **personalized ads** based on your interests.
- If you decline or withdraw consent, AdMob will serve **non-personalized / limited ads** (which still use contextual signals and technical identifiers for frequency capping, aggregated reporting, and fraud prevention).

For more details on how Google processes data for advertising, please review Google's Privacy & Terms:  
[https://policies.google.com/technologies/partner-sites](https://policies.google.com/technologies/partner-sites)

---

## 4. Analytics & Crash Diagnostics (Firebase)

To keep **Neon Bastion** stable, balance gameplay difficulty, and diagnose bugs, we use **Google Firebase** services (`@react-native-firebase/analytics`, `@react-native-firebase/remote-config`, and **Firebase Crashlytics**).

### 4.1 Firebase Analytics & Remote Config
Firebase Analytics collects pseudonymous usage and gameplay telemetry, including:
- App launch, screen views, and session duration
- Gameplay events (e.g., `game_start`, `wave_complete`, `wave_clear`, `game_over`, `buff_picked_up`, `overdrive_activate`, `emp_used`, `tier_unlocked`, `daily_quest_claimed`, `module_pulled`)
- Monetization & consent events (e.g., `ad_impression`, `ad_watched`, `ad_skipped`, `iap_initiated`, `iap_completed`, `consent_updated`)
- App-instance identifiers, device type, OS version, country/region, and Remote Config fetch parameters (used to tune gameplay balance and offer timing)

### 4.2 Firebase Crashlytics
Firebase Crashlytics (together with non-fatal exception reporting) collects diagnostic data when an error or crash occurs, such as:
- Crash stack traces, exception messages, and device state at the time of failure
- Device hardware model, OS version, available memory, and app version

This information is used solely in aggregated/pseudonymous form to fix crashes, prevent ANRs (Application Not Responding errors), and improve game performance.

For more information on Firebase data processing, see Google's Privacy Policy:  
[https://policies.google.com/privacy](https://policies.google.com/privacy)

---

## 5. In-App Purchases (Google Play Billing)

**Neon Bastion** offers optional digital in-app purchases (such as **No Ads Lifetime**, **Bastion Starter Bundle**, **2× Permanent Shards**, **Overclock VIP (30D)**, and **Gem Packs**) processed exclusively through **Google Play Billing** (and/or Apple App Store, if distributed on iOS) via `react-native-iap`.

- **Payment Information:** All financial transactions, billing addresses, and payment methods are handled directly by Google Play (or Apple). We **never** receive, process, or store your credit card numbers or banking details.
- **Purchase Verification & Restoration:** Google Play provides purchase tokens, SKU identifiers, and transaction status so the Game can grant your purchased items and support **Restore Purchases** in **Settings → ACCOUNT & DATA → RESTORE PURCHASES**.

Please review Google Play's Terms of Service and Privacy Policy for details on how Google handles payment data:  
[https://policies.google.com/privacy](https://policies.google.com/privacy)

---

## 6. Children's Privacy (13+ Target Audience)

**Neon Bastion** is designed for a general teen and adult audience (**ages 13 and older**) and is **not directed to children under 13** (or under the applicable minimum age of digital consent in your country, such as 13–16 in EEA member states).

- We do not knowingly collect personal information from children under 13.
- Standard behavioral advertising and analytics SDKs are configured for a 13+ audience.
- If you are a parent or guardian and believe that a child under the applicable minimum age has provided personal data through the Game, please contact us at `[privacy@yourdomain.com]` so we can take prompt steps to investigate and request deletion of any applicable identifiers.

---

## 7. Your Privacy Rights & Choices

You have full control over your privacy preferences in **Neon Bastion**:

1. **In-App Privacy Preferences (UMP Consent):**  
   Open **Settings** (gear icon) → **ACCOUNT & DATA** → tap **PRIVACY PREFERENCES** at any time to review, update, or withdraw your advertising consent choices via the Google UMP privacy form.
2. **Device Advertising ID Controls:**  
   - **Android:** Go to **Settings → Google → Ads** (or **Settings → Privacy → Ads**) on your device to **Reset advertising ID** or **Delete advertising ID**.
   - **iOS:** Go to **Settings → Privacy & Security → Tracking** to disable app tracking requests.
3. **Reset Local Save Data:**  
   Open **Settings → ACCOUNT & DATA → RESET PROGRESS** to permanently erase local game progress stored in MMKV on your device.
4. **Regional Privacy Rights (GDPR / UK GDPR / CCPA / CPRA):**  
   Depending on your jurisdiction, you may have the right to access, correct, restrict, object to, or request deletion of data associated with your device or app-instance identifiers, as well as the right to withdraw consent without affecting the lawfulness of prior processing. Because we do not operate user accounts or store personal profiles on our own servers, most data is tied only to your device's local storage or Google/Firebase pseudonymous instance IDs. Contact us at `[privacy@yourdomain.com]` for assistance exercising any applicable rights.

---

## 8. Data Retention & Security

- **Local Save Data:** Retained on your device until you tap **RESET PROGRESS** or uninstall the Game.
- **Analytics & Crash Logs:** Retained by Firebase according to Google's standard retention windows (typically 2–14 months for user-level analytics data and ~90 days for Crashlytics logs).
- **Security:** Local MMKV persistence uses an encrypted storage container on-device, and all network communications with Google AdMob, Firebase, and Google Play Billing occur over encrypted HTTPS/TLS connections. However, no method of electronic storage or transmission is 100% secure.

---

## 9. Changes to This Privacy Policy

We may update this Privacy Policy from time to time to reflect changes in the Game, third-party SDKs, or legal requirements. Any updates will be posted at `[https://yourdomain.com/privacy-policy]` with an updated "Last Updated" date. Continued use of **Neon Bastion** after changes take effect constitutes acceptance of the updated policy.

---

## 10. Contact Us

If you have any questions, privacy requests, or concerns about this Privacy Policy, please contact:

- **Developer / Studio Name:** `[YOUR STUDIO / DEVELOPER NAME]`
- **Email:** `[privacy@yourdomain.com]`
- **Privacy Policy URL:** `[https://yourdomain.com/privacy-policy]`
- **Postal Address (if required in your jurisdiction):** `[CITY, COUNTRY / STUDIO ADDRESS]`
