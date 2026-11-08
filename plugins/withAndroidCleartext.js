const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Android 9+ refuses unencrypted HTTP unless the app opts in, and Expo SDK 58 has no `app.json` key for
 * it (nothing in `@expo/config-plugins` reads such a property), so the attribute has to be written into
 * the generated manifest. The dev API is plain `http://<lan-ip>:3000`, which is why every request works
 * in Expo Go — whose own manifest allows cleartext — while a standalone release APK fails before the
 * network is even touched. Remove this plugin when the API is served over HTTPS.
 */
module.exports = function withAndroidCleartext(config) {
  return withAndroidManifest(config, (androidConfig) => {
    const application = androidConfig.modResults.manifest.application?.[0];
    if (application) {
      application.$['android:usesCleartextTraffic'] = 'true';
    }
    return androidConfig;
  });
};
