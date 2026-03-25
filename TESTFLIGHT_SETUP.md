# TestFlight Setup Guide

Complete these steps on a Mac with Xcode installed. The app uses Capacitor to wrap the live deployed web app in a native iOS shell.

---

## What is Already Done for You

- Capacitor packages installed
- `capacitor.config.ts` configured with Bundle ID `com.theupperroom.app` and the production URL
- `resources/icon.png` (1024x1024) and `resources/splash.png` (2732x2732) ready for asset generation
- `ios-icons/` directory contains pre-generated PNGs at every required iOS size (20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024 px)
- Status bar and splash screen configured for dark navy theme

---

## Prerequisites

- Mac running macOS 13 or later
- Xcode 15 or later (download free from the Mac App Store)
- Apple Developer account ($99/year enrollment)
- Node.js 20+ on your Mac (`node --version` to verify)
- Project cloned to your Mac

---

## Step 1: Production URL

The production URL is already set in `capacitor.config.ts`:

```ts
server: {
  url: 'https://upperroomlearning.com',
```

No change needed. The iOS app will load from your live domain.

---

## Step 2: Install Dependencies and Build

In Terminal, navigate to the project folder:

```bash
npm install
npm run build
```

`npm run build` compiles the frontend into `dist/public/`. This is what Capacitor will bundle.

---

## Step 3: Add the iOS Platform

```bash
npx cap add ios
```

This creates an `ios/` directory containing the full Xcode project. You only need to run this once. If you see a warning about Xcode command-line tools, run `xcode-select --install` first.

---

## Step 3b: Register the Deep Link URL Scheme

Sign-in uses a custom URL scheme (`upperroom://`) to return users to the app after logging in. You need to register this scheme in iOS once, right after `cap add ios`.

Open `ios/App/App/Info.plist` in a text editor (not Xcode). Find the closing `</dict>` tag near the very end of the file and add these lines immediately before it:

```xml
<key>CFBundleURLTypes</key>
<array>
  <dict>
    <key>CFBundleURLName</key>
    <string>com.theupperroom.app</string>
    <key>CFBundleURLSchemes</key>
    <array>
      <string>upperroom</string>
    </array>
  </dict>
</array>
```

Save the file. This tells iOS to open The Upper Room app whenever a link starting with `upperroom://` is tapped.

---

## Step 4: Copy Icons into Xcode

Copy all pre-generated icons into the Xcode asset catalog:

```bash
cp ios-icons/*.png ios/App/App/Assets.xcassets/AppIcon.appiconset/
```

Then open `ios/App/App/Assets.xcassets/AppIcon.appiconset/Contents.json` in a text editor and verify each entry points to the right file (Xcode may have created placeholder entries). Alternatively, use `@capacitor/assets` to handle this automatically:

```bash
npx @capacitor/assets generate --ios
```

That command reads `resources/icon.png` and `resources/splash.png` and writes all sizes into the correct Xcode locations.

---

## Step 5: Sync the Web Build to iOS

```bash
npx cap sync ios
```

This copies `dist/public/` into the iOS project and installs any Capacitor plugin native code. Run this again any time you do `npm run build`.

---

## Step 6: Open in Xcode

```bash
npx cap open ios
```

Xcode opens. Wait 1-2 minutes for the indexing spinner (bottom toolbar) to finish before making any changes.

---

## Step 7: Configure Signing in Xcode

**What you will see:** On the left, the Project Navigator shows a blue folder icon labeled **App** at the top.

1. Click the blue **App** icon in the Project Navigator (top of the file tree on the left).
2. In the center panel, you will see two columns: **PROJECT** and **TARGETS**. Under **TARGETS**, click **App**.
3. Click the **Signing & Capabilities** tab (fourth tab, between "Resource Tags" and "Info").
4. Check the box labeled **Automatically manage signing**.
5. A popup may appear asking to enable automatic signing — click **Enable Automatic**.
6. Under **Team**, click the dropdown and select your Apple Developer account. If none appears, go to Xcode > Settings > Accounts and sign in with your Apple ID.
7. Set **Bundle Identifier** to `com.theupperroom.app`. If Xcode reports this ID is already registered to a different account, change it to `com.yourname.theupperroom`.
8. The **Signing Certificate** and **Provisioning Profile** rows should populate automatically within a few seconds.

---

## Step 8: Register the App ID in Apple Developer Portal (if needed)

If Xcode shows a red error "Failed to register bundle ID," complete this step:

1. In Safari, go to [developer.apple.com](https://developer.apple.com) and sign in.
2. Click **Account** > **Certificates, IDs & Profiles** > **Identifiers**.
3. Click the **+** button (top right).
4. Select **App IDs**, then **App**, then **Continue**.
5. Fill in:
   - Description: `The Upper Room`
   - Bundle ID: choose **Explicit** and type `com.theupperroom.app`
6. Click **Continue**, then **Register**.
7. Return to Xcode — the error should clear automatically.

---

## Step 9: Create the App in App Store Connect

1. Open [appstoreconnect.apple.com](https://appstoreconnect.apple.com) and sign in.
2. Click **Apps** in the top navigation bar.
3. Click the blue **+** button (top left of the app list), then **New App**.
4. Fill in the form:
   - **Platform**: iOS
   - **Name**: The Upper Room
   - **Primary Language**: English (U.S.)
   - **Bundle ID**: Select `com.theupperroom.app` from the dropdown (it appears after Step 8)
   - **SKU**: `upperroom-ios-1` (any unique string, never shown to users)
5. Click **Create**.

---

## Step 10: Select the Build Target and Archive

**What you will see:** At the top left of Xcode, there is a scheme selector showing the current device target (e.g., "App > iPhone 15 Pro" or "App > My Mac").

1. Click that target selector and change the destination to **Any iOS Device (arm64)**. This must NOT be a simulator — look for the device entries above the separator line, not below it.
2. From the menu bar, choose **Product > Archive**.
3. Xcode will build and then display the **Organizer** window automatically (may take 2-5 minutes).
4. If the Organizer does not open, go to **Window > Organizer** to open it manually.

---

## Step 11: Upload to App Store Connect via Organizer

**What you will see:** The Organizer shows a list of archives on the left, with your new build selected.

1. With your archive selected, click **Distribute App** on the right side.
2. A dialog appears — select **TestFlight & App Store**, then click **Next**.
3. On the "Distribution" screen, leave all defaults and click **Next**.
4. On the "Review" screen, verify the bundle ID and version, then click **Upload**.
5. A progress bar appears. Upload takes 1-5 minutes depending on your connection.
6. When complete, a confirmation dialog appears: "Your app has been successfully uploaded."

---

## Step 12: Process and Test in TestFlight

After uploading:

1. Return to [appstoreconnect.apple.com](https://appstoreconnect.apple.com) > Your App > **TestFlight** tab.
2. Under **iOS Builds**, your build will initially show **Processing** with a yellow dot. This takes 5-20 minutes.
3. Once it shows a green checkmark (status: **Ready to Submit**), click the build row.
4. You may be prompted to answer a Compliance question about encryption — select **No** (the app uses standard HTTPS only).

**To add yourself as an internal tester:**
1. Click **Internal Testing** in the left sidebar.
2. Click **+** and add your Apple ID.
3. You receive an email invitation. Open the **TestFlight app** on your iPhone and accept it.

**To invite external testers (friends/members):**
1. Click **External Groups** > **+** to create a group (e.g., "Beta Testers").
2. Click **+** inside the group to add testers by Apple ID or email.
3. Select the build to test, then submit the group for Apple's Beta App Review (typically approved within 24 hours).
4. Testers receive an email with a link to install TestFlight and join the beta.

---

## Updating the App

Since the iOS shell loads from your live Replit URL, any content or feature update you deploy to Replit is immediately available to all testers without a new build. No Xcode steps required.

If you change Capacitor configuration, app icons, permissions, or add native plugins:

```bash
npm run build
npx cap sync ios
```

Then repeat Steps 10-12 to submit a new build.

---

## Regenerating Icons

If the app icon is ever changed, regenerate `ios-icons/` and `resources/`. The script uses Sharp for high-quality resizing:

```bash
# Install Sharp locally first (only needed once)
npm install sharp

# Regenerate all sizes
node scripts/generate-icons.js
```

Then copy into Xcode or let `@capacitor/assets` handle placement:

```bash
# Option A: copy manually
cp ios-icons/*.png ios/App/App/Assets.xcassets/AppIcon.appiconset/

# Option B: use @capacitor/assets (reads resources/icon.png)
npx @capacitor/assets generate --ios
```

---

## Troubleshooting

**"No provisioning profiles found"**
Go to Xcode > Settings > Accounts. Make sure your Apple Developer account is listed with a green status. If missing, click **+** and sign in.

**Signing error after toggling automatic signing**
Toggle **Automatically manage signing** off, wait 2 seconds, toggle it back on. Xcode re-fetches the provisioning profile.

**App shows a blank white screen after install**
The `server.url` in `capacitor.config.ts` is wrong or the deployment is offline. Verify by opening the URL in Safari on your iPhone. If the site loads there, run `npx cap sync ios` and rebuild.

**Sign-in button does nothing or loops**
Replit Auth opens in the system browser (Safari) and redirects back. This works correctly as long as the deployment URL in `capacitor.config.ts` is live and the bundle ID matches what is registered.

**"App is not authorized to use this service"**
This can appear if the bundle ID in Xcode does not exactly match the registered App ID. Double-check Xcode Signing & Capabilities > Bundle Identifier.
