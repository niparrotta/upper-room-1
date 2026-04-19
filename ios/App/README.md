# iOS Wrapper — Build Instructions

## How to Build and Submit to TestFlight

Follow these steps on a Mac with Xcode installed.

### Step 1: Install CocoaPods Dependencies

Open Terminal, navigate to this directory (`ios/App/`), and run:

```bash
pod install
```

This installs all Capacitor native plugin dependencies, including the Meta (Facebook) SDK.
Run this every time after pulling new changes before opening Xcode.

### Step 2: Open the Workspace in Xcode

Open `App.xcworkspace` — **not** `App.xcodeproj`:

```bash
open App.xcworkspace
```

> **Important:** Always open the `.xcworkspace` file, never the `.xcodeproj` file directly.
> Opening `.xcodeproj` directly skips the CocoaPods integration and the build will fail.

### Step 3: Set Your Signing Team

1. In Xcode's Project Navigator (left sidebar), click the blue **App** icon at the top.
2. Select the **App** target under **TARGETS**.
3. Click the **Signing & Capabilities** tab.
4. Check **Automatically manage signing**.
5. Select your Apple Developer account under **Team**.
6. Confirm the Bundle Identifier is `com.theupperroom.app`.

### Step 4: Archive and Upload to TestFlight

1. In the top toolbar, set the destination to **Any iOS Device (arm64)** — not a simulator.
2. From the menu bar, choose **Product > Archive**.
3. When the Organizer opens, click **Distribute App**.
4. Select **TestFlight & App Store**, then click through to **Upload**.

---

## Meta (Facebook) SDK — Install Attribution

The app includes the Meta SDK (`FBSDKCoreKit`) for tracking Facebook/Instagram ad installs.

- **Facebook App ID:** `1461542389038577`
- **Bundle ID:** `com.theupperroom.app`

This is already wired into `Info.plist` and `AppDelegate.swift`. No additional Xcode configuration
is needed beyond running `pod install`.

Once a build is uploaded to the App Store, register the app at
[developers.facebook.com](https://developers.facebook.com) under your app's
**Settings > Basic** to confirm the Bundle ID matches.

---

## Troubleshooting

**"Missing package product" or build error after opening**
Make sure you opened `App.xcworkspace` (not `App.xcodeproj`) and ran `pod install` first.

**"No Podfile found" when running pod install**
Make sure you are running `pod install` from inside the `ios/App/` directory, not the project root.

**"Sandbox not in sync with Podfile.lock"**
Run `pod install` again from `ios/App/`.

**Facebook SDK warnings in the console**
These are informational and do not affect app install tracking. SKAdNetwork attribution
works regardless of SDK console output.
