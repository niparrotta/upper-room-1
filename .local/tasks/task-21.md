---
title: Fix iOS status bar strip — correct theme-color meta tag
---
---
title: Fix iOS status bar strip — correct theme-color meta tag
---
## The exact problem

client/index.html line 6:
  <meta name="theme-color" content="#b8860b" />

#b8860b is dark gold/amber. iOS uses this meta tag to set the status bar
background color. It renders as a distinct colored strip at the very top of
the screen (where the time, signal, and battery icons are), visually
different from the app's dark navy background.

Every previous fix targeted CSS layers, background colors, native Capacitor
config — all the wrong layer. This meta tag is what actually controls the iOS
status bar background in both Safari and, in many configurations, the native
WKWebView.

## The exact fix

In client/index.html, change line 6 from:
  <meta name="theme-color" content="#b8860b" />

To:
  <meta name="theme-color" content="#141d2e" />

#141d2e = hsl(220, 35%, 9%) — matches the app background exactly.

## Files changed
- client/index.html (one line only)