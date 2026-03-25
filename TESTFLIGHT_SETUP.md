# TestFlight Setup Guide

This guide walks you through building The Upper Room as a native iOS app and distributing it via TestFlight. Complete these steps on a Mac with Xcode installed.

---

## Prerequisites

- Mac running macOS 13 or later
- Xcode 15 or later (free from the Mac App Store)
- Apple Developer account ($99/year, already approved)
- Node.js 20+ installed on your Mac (`node --version` to check)
- This project cloned or downloaded to your Mac

---

## Step 1: Find Your Deployed URL

Your app is already deployed on Replit. Find the URL:

1. Open your Replit project
2. Click the "Deploy" or "Deployments" tab in the sidebar
3. Copy the live URL (format: `https://your-app-name.replit.app` or similar)

Then open `capacitor.config.ts` in the project root and replace:
```
url: 'YOUR_DEPLOYED_URL',
```
with your actual URL, for example:
```
url: 'https://the-upper-room.replit.app',
```

---

## Step 2: Install Dependencies and Build

Open Terminal, navigate to the project folder, then run:

```bash
npm install
npm run build
```

This installs all packages and builds the frontend into `dist/public/`.

---

## Step 3: Add iOS Platform

```bash
npx cap add ios
```

This creates the `ios/` directory with a full Xcode project. It only needs to be run once.

---

## Step 4: Generate App Icons and Splash Screen

The `resources/` folder already contains:
- `resources/icon.png` — 1024x1024 app icon
- `resources/splash.png` — 2732x2732 dark splash screen

Run this command to automatically generate all required iOS icon sizes and splash variants:

```bash
npx @capacitor/assets generate --ios
```

---

## Step 5: Sync the Web Build to iOS

```bash
npx cap sync ios
```

Run this every time you want to update the app with a new web build.

---

## Step 6: Open in Xcode

```bash
npx cap open ios
```

This opens the Xcode project. Wait for Xcode to finish indexing before proceeding.

---

## Step 7: Configure Signing in Xcode

1. In the Project Navigator (left sidebar), click **App** at the top
2. Click the **App** target (under Targets)
3. Go to the **Signing & Capabilities** tab
4. Check **Automatically manage signing**
5. Under **Team**, select your Apple Developer account
6. Set **Bundle Identifier** to `com.theupperroom.app`
   - If that ID is taken on your account, use something like `com.yourname.theupperroom`

---

## Step 8: Create the App in App Store Connect

1. Go to [appstoreconnect.apple.com](https://appstoreconnect.apple.com)
2. Click **Apps** then the **+** button
3. Choose **New App**
4. Fill in:
   - **Platform**: iOS
   - **Name**: The Upper Room
   - **Primary Language**: English
   - **Bundle ID**: Select the one you registered (com.theupperroom.app)
   - **SKU**: upperroom-ios-1 (any unique string)
5. Click **Create**

---

## Step 9: Register the App ID (if needed)

If you see an error about the bundle ID not existing:

1. Go to [developer.apple.com](https://developer.apple.com) > Certificates, IDs & Profiles
2. Click **Identifiers** then **+**
3. Select **App IDs**, then **App**
4. Description: The Upper Room
5. Bundle ID (Explicit): `com.theupperroom.app`
6. Click **Continue** then **Register**

Then return to Xcode and re-select the bundle identifier.

---

## Step 10: Build and Archive

1. In Xcode, select **Any iOS Device (arm64)** as the build target (top left dropdown — not a simulator)
2. Go to **Product** menu > **Archive**
3. Wait for the build to complete (a few minutes)
4. The Organizer window opens automatically when done

---

## Step 11: Upload to App Store Connect

1. In the Organizer, select your archive
2. Click **Distribute App**
3. Select **TestFlight & App Store**
4. Click **Next** through the defaults (Automatic signing is fine)
5. Click **Upload**
6. Wait for the upload to complete (1-5 minutes)

---

## Step 12: Invite Testers in TestFlight

1. Back in App Store Connect, go to your app
2. Click the **TestFlight** tab
3. Your build will appear under **iOS Builds** — it takes 5-15 minutes to process
4. Once processed, click **+** next to **Internal Testers** to add yourself
5. For friends: click **External Groups**, create a group, add their Apple IDs
6. Apple will send them an email invitation
7. Testers install the **TestFlight** app from the App Store, then accept the invite

---

## Updating the App

When you deploy a new version to Replit, testers get the latest automatically since the iOS app loads from your live URL. No new TestFlight build needed for content changes.

If you change native configuration (Capacitor plugins, app icons, permissions), rebuild:

```bash
npm run build
npx cap sync ios
```
Then re-archive and upload in Xcode.

---

## Troubleshooting

**"No provisioning profiles found"** — Make sure you are signed into Xcode with your Apple Developer account (Xcode > Settings > Accounts).

**Build fails with signing errors** — In Signing & Capabilities, try toggling off and back on "Automatically manage signing."

**App shows blank screen** — Verify the `server.url` in `capacitor.config.ts` is your actual deployed URL and the deployment is live.

**Auth sign-in not working** — The sign-in redirects to Replit's auth page in the in-app browser. This works as long as your deployed URL is correct.
