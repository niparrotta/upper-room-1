# Add Facebook SDK for Android Install Attribution

## What & Why
Set up the Meta (Facebook) SDK in the Android project so that Facebook/Instagram ad campaigns can attribute app installs on Android, matching the iOS attribution already being added in Task #101.

Facebook App ID: 1461542389038577
App Display Name: Upper Room Learning
Package: com.nicolaparrotta.upperroom

## Done looks like
- `android/app/build.gradle` includes the Facebook SDK dependency
- `strings.xml` contains `facebook_app_id`, `fb_login_protocol_scheme`, and `facebook_client_token` entries
- `AndroidManifest.xml` declares the required Facebook meta-data and the FacebookActivity
- The SDK is initialized on app launch so install events are automatically sent to Meta
- No changes to the web app or iOS project

## Out of scope
- Custom event tracking beyond automatic app-open/install events
- Facebook Login UI or authentication flows
- Any changes to server/routes or frontend

## Steps
1. **Add SDK dependency** — Add the `com.facebook.android:facebook-core` dependency to `android/app/build.gradle`.

2. **Update strings.xml** — Add `facebook_app_id`, `fb_login_protocol_scheme` (fb1461542389038577), and `facebook_client_token` string resources needed by the SDK.

3. **Update AndroidManifest.xml** — Add `<meta-data>` entries for `com.facebook.sdk.ApplicationId` and `com.facebook.sdk.ClientToken`, and declare the `com.facebook.FacebookActivity` activity.

4. **Initialize SDK on launch** — Call `FacebookSdk.sdkInitialize` (or rely on the auto-init via the manifest) and `AppEventsLogger.activateApp` in `MainActivity.java` so install and app-open events are tracked automatically.

## Relevant files
- `android/app/build.gradle`
- `android/app/src/main/res/values/strings.xml`
- `android/app/src/main/AndroidManifest.xml`
- `android/app/src/main/java/com/nicolaparrotta/upperroom/MainActivity.java`
