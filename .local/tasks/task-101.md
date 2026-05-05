---
title: Add Facebook SDK for iOS install attribution
---
# Add Facebook SDK for iOS Install Attribution

## What & Why
Set up the Meta (Facebook) SDK and SKAdNetwork entries in the iOS project so
that Facebook/Instagram ad campaigns can attribute app installs. Without this,
money spent on app-install ads has no measurable conversion tracking.

Facebook App ID: 1461542389038577
App Display Name: Upper Room Learning
Bundle ID: com.theupperroom.app

## Done looks like
- Info.plist contains FacebookAppID, FacebookDisplayName, LSApplicationQueriesSchemes,
  and Meta's SKAdNetwork IDs
- Podfile includes FBSDKCoreKit (Facebook SDK)
- AppDelegate.swift initializes the Facebook SDK on launch
- README.md updated to mention that `pod install` must be re-run after this change
- No changes to the web app

## Out of scope
- Google Play / Android setup (future)
- Custom event tracking beyond the automatic app-open event
- Any changes to server/routes or frontend

## Tasks

1. **Update Info.plist** — Add `FacebookAppID` (1461542389038577),
   `FacebookDisplayName`, `LSApplicationQueriesSchemes` (fbapi, fb-messenger-api,
   fbauth2, fb-messenger-share-api, fbshareextension), and the full set of
   Meta SKAdNetwork IDs under `SKAdNetworkItems`.

2. **Update Podfile** — Add `pod 'FBSDKCoreKit'` inside the `target 'App'` block.

3. **Update AppDelegate.swift** — Import FBSDKCoreKit and call
   `ApplicationDelegate.shared.application(_:didFinishLaunchingWithOptions:)`
   inside `application(_:didFinishLaunchingWithOptions:)`, and similarly handle
   `application(_:open:options:)`.

4. **Update ios/App/README.md** — Note that pod install must be re-run after
   pulling this change before opening Xcode.

## Relevant files
- `ios/App/App/Info.plist`
- `ios/App/Podfile`
- `ios/App/App/AppDelegate.swift`
- `ios/App/README.md`