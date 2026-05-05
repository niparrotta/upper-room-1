# iOS Push Notification Native Config

## What & Why
The app's Xcode project is missing the native push notification capability. There is no `.entitlements` file and the Xcode project does not have the Push Notifications capability enabled. Without this, iOS will never show the permission prompt and the app won't appear in iPhone notification settings — even though the server-side and web-side notification logic is fully in place.

## Done looks like
- An `App.entitlements` file exists with the APS environment entitlement
- The entitlements file is referenced in the Xcode project (`project.pbxproj`)
- The `AppDelegate.swift` includes the remote notification delegate methods so Capacitor can forward device tokens correctly
- After a rebuild in Xcode and a new TestFlight submission, the notification permission prompt appears on first login

## Out of scope
- The actual Xcode rebuild and TestFlight submission (done manually by the user)
- Any changes to server-side push notification logic
- Any changes to web/client notification UI

## Tasks
1. **Create entitlements file** — Add `ios/App/App/App.entitlements` with the `aps-environment` key set to `production` (and `development` for debug builds), granting the Push Notifications capability natively.
2. **Register entitlements in Xcode project** — Update `ios/App/App.xcodeproj/project.pbxproj` to reference the new entitlements file for both Debug and Release build configurations.
3. **Update AppDelegate** — Add `didRegisterForRemoteNotificationsWithDeviceToken` and `didFailToRegisterForRemoteNotificationsWithError` methods to `AppDelegate.swift`, forwarding through `ApplicationDelegateProxy` so Capacitor's push plugin receives the device token correctly.

## Relevant files
- `ios/App/App/AppDelegate.swift`
- `ios/App/App.xcodeproj/project.pbxproj`
- `ios/App/App/Info.plist`
- `client/src/lib/pushNotifications.ts`
