# Native iOS Workflow — The Upper Room

## One-time setup (already done — do not repeat)

The `ios/` Xcode project is committed to this repository.
DO NOT run `npx cap add ios` again — it would overwrite the existing project
and wipe all native customizations. It has already been run once.

---

## How to update the app after making code changes in Replit

Run these commands on your Mac after pulling the latest code:

```bash
git pull
npm install          # if package.json changed
npm run build        # builds dist/public (the web layer)
npx cap sync ios     # copies web assets + syncs plugin configs into ios/
```

Then open `ios/App/App.xcworkspace` in Xcode and archive/build as usual.

**`cap sync` is safe** — it only updates:
- `ios/App/App/public/` (web build output)
- `ios/App/App/capacitor.config.json` (generated from capacitor.config.ts)
- `ios/App/App/config.xml` (generated)
- Plugin SPM references in the Xcode project

It does NOT touch:
- `Info.plist`
- `AppDelegate.swift`
- `ContactsPlugin.swift`
- `Assets.xcassets/` (icons, splash)
- `Base.lproj/` (storyboards)
- `App.xcodeproj/project.pbxproj` (project settings)
- Any native fix you make in Xcode

---

## What is tracked in git (survives pulls)

| File | Purpose |
|------|---------|
| `ios/App/App/Info.plist` | Permissions, orientations, bundle metadata |
| `ios/App/App/AppDelegate.swift` | App lifecycle |
| `ios/App/App/ContactsPlugin.swift` | Native contacts bridge (no SPM package needed) |
| `ios/App/App/Assets.xcassets/` | App icon and splash image |
| `ios/App/App/Base.lproj/` | LaunchScreen and Main storyboards |
| `ios/App/App.xcodeproj/project.pbxproj` | Xcode project settings |
| `ios/App/Podfile` | CocoaPods config (used by Capacitor for some plugins) |
| `capacitor.config.ts` | StatusBar, backgroundColor, SplashScreen, infoPlistValues |

---

## One-time Xcode step for the Contacts plugin

`ContactsPlugin.swift` is a local Swift file — no CocoaPods or SPM package.
It must be added to the Xcode target once:

1. Open `ios/App/App.xcworkspace` in Xcode
2. In the Project Navigator, right-click the **App** group (blue folder)
3. Choose **Add Files to "App"...**
4. Navigate to `ios/App/App/ContactsPlugin.swift` and click **Add**
5. Verify **Add to targets: App** is checked
6. Build the project — Capacitor auto-discovers the plugin

This step only needs to be done once. Once the file is in the Xcode project
(`project.pbxproj`), git tracks the reference and future pulls preserve it.

---

## Key native settings (all in `capacitor.config.ts`)

```ts
ios.backgroundColor: '#081225'            // WKWebView native background (dark navy)
plugins.StatusBar.overlaysWebView: true   // Full-screen layout
plugins.StatusBar.style: 'LIGHT'          // White status bar icons
plugins.StatusBar.backgroundColor: '#081225'
plugins.SplashScreen.backgroundColor: '#0f172a'
ios.infoPlistValues.NSContactsUsageDescription: '...'  // Written to Info.plist by cap sync
```

---

## Full-screen safe area fix (web layer — survives all builds)

The white-strip fix lives in three web source files that are deployed to
`https://upperroomlearning.com` and loaded by the iOS wrapper:

- **`client/index.html`** — inline `background-color:#081225` on `<html>`, `<body>`,
  and `#root` applied before any CSS or JS loads
- **`client/src/index.css`** — `html`, `body`, `#root` all set to `background:#081225`
  with `min-height:100dvh`
- **`client/src/App.tsx`** — fixed dark-navy divs covering the top safe-area band
  (`max(env(safe-area-inset-top,52px),52px)`) and the bottom band
  (`max(env(safe-area-inset-bottom,16px),16px)`)

These are part of the React app. They are deployed to the live server and the
iOS WKWebView downloads them automatically — no new native build required for
web-layer fixes.

---

## What NOT to do

- **Never run `npx cap add ios`** — destroys the existing project
- **Never download a fresh wrapper** — use `git pull` + `cap sync` instead
- **Never manually edit files inside `ios/App/App/public/`** — they are
  overwritten by `cap sync`
- **Never manually edit `capacitor.config.json` or `config.xml`** inside
  `ios/App/App/` — they are generated; edit `capacitor.config.ts` instead
