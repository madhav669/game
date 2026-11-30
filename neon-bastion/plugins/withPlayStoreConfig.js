const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('@expo/config-plugins');

const MARKER_START = '# --- Neon Bastion Play Store ProGuard Rules ---';
const MARKER_END = '# --- End Neon Bastion Play Store ProGuard Rules ---';

const PROGUARD_RULES_BLOCK = `${MARKER_START}
# React Native Reanimated, TurboModules & Hermes
-keep class com.swmansion.reanimated.** { *; }
-keep class com.facebook.react.turbomodule.** { *; }
-keep class com.facebook.hermes.** { *; }

# Shopify React Native Skia
-keep class com.shopify.reactnative.skia.** { *; }

# Nitro Modules & MMKV
-keep class com.margelo.nitro.** { *; }
-keep class com.tencent.mmkv.** { *; }

# Google Mobile Ads & UMP Consent SDK
-keep class com.google.android.gms.ads.** { *; }
-keep class com.google.android.ump.** { *; }

# Google Play Billing Library
-keep class com.android.billingclient.** { *; }

# Firebase
-keep class com.google.firebase.** { *; }
${MARKER_END}`;

/**
 * Idempotently ensures Neon Bastion's Play Store ProGuard keep rules are
 * present in android/app/proguard-rules.pro during `expo prebuild`.
 */
function upsertProguardRules(contents) {
  const startIdx = contents.indexOf(MARKER_START);
  const endIdx = contents.indexOf(MARKER_END);

  if (startIdx !== -1 && endIdx !== -1 && endIdx >= startIdx) {
    const before = contents.slice(0, startIdx);
    const after = contents.slice(endIdx + MARKER_END.length);
    return `${before}${PROGUARD_RULES_BLOCK}${after}`;
  }

  if (startIdx !== -1) {
    return contents;
  }

  const trimmed = contents.replace(/\s+$/, '');
  return trimmed.length > 0
    ? `${trimmed}\n\n${PROGUARD_RULES_BLOCK}\n`
    : `${PROGUARD_RULES_BLOCK}\n`;
}

/**
 * Expo config plugin for Play Store release configuration.
 */
function withPlayStoreConfig(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const proguardPath = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'proguard-rules.pro'
      );

      const existing = fs.existsSync(proguardPath)
        ? fs.readFileSync(proguardPath, 'utf8')
        : '';

      const updated = upsertProguardRules(existing);
      if (updated !== existing) {
        fs.mkdirSync(path.dirname(proguardPath), { recursive: true });
        fs.writeFileSync(proguardPath, updated, 'utf8');
      }

      return modConfig;
    },
  ]);
}

module.exports = withPlayStoreConfig;
module.exports.PROGUARD_RULES_BLOCK = PROGUARD_RULES_BLOCK;
module.exports.upsertProguardRules = upsertProguardRules;
