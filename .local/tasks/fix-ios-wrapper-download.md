# Fix iOS wrapper download for clean Xcode build

## What & Why
When the user downloads the iOS wrapper from Replit, the downloaded folder is missing key files needed to build in Xcode — specifically the Podfile and the App.xcworkspace. Without these, Xcode either shows a "Missing package product CapApp-SPM" error or "No Podfile found" when running pod install. The Replit project has the correct CocoaPods setup already, but the download is not including all the necessary files.

## Done looks like
- User downloads the wrapper, runs `pod install` inside `ios/App/`, opens `App.xcworkspace` in Xcode, and builds successfully with no missing package errors
- The downloaded wrapper includes the Podfile and all files needed for a fresh Xcode build
- No manual steps required beyond `pod install` + open workspace + build

## Out of scope
- Android changes
- Any changes to app functionality or UI

## Tasks
1. **Verify and fix the downloadable wrapper contents** — Ensure the `ios/App/Podfile` is present and correct in the repo so it is included in every download. Remove any SPM (CapApp-SPM) references from the Xcode project file that conflict with the CocoaPods setup, since the project uses CocoaPods not SPM.

2. **Verify xcworkspace is generated and committed** — Ensure `ios/App/App.xcworkspace` is committed to the repo so it is included in the download. This is the file the user must open in Xcode (not the .xcodeproj).

3. **Add a clear build instruction note** — Update the README in the wrapper to include the exact steps: (1) run `pod install` in `ios/App/`, (2) open `App.xcworkspace`, (3) set signing team, (4) archive and upload to TestFlight.

## Relevant files
- `ios/App/Podfile`
- `ios/App/Podfile.lock`
- `ios/App/App.xcodeproj/project.pbxproj`
- `ios/App/App/ViewController.swift`
- `README.md`
