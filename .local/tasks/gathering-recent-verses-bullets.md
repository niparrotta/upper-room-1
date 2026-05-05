# Show Last 5 Searched Verses as Bullets

## What & Why
In the Gathering tab's Follow Along search panel, track the individual verse references a user navigates to during a session and display the last 5 as bullet points. This gives users a quick glance at what they've been looking up without needing to scroll through the full "Verses from Today" saved list.

## Done looks like
- The search panel's "Recent" area shows up to 5 bullet items listing the specific verse references looked at most recently (e.g., "• John 3:16", "• Psalm 23:1")
- The list updates in real time as the user navigates to new verses
- The existing recent-chapter pills are either replaced by or clearly separated from this new bullet list (replace if the pills become redundant)
- History persists in localStorage so it survives a page refresh within the same session

## Out of scope
- Showing searched verses outside the Gathering tab (e.g., Sunday Room)
- Persisting verse search history across different gathering sessions
- Making the bullet items tappable / navigating back to that verse

## Steps
1. **Track verse-level history** — Add a new localStorage key (`gathering_recent_verses`) and a `recentVerses` state that records the last 5 verse references looked at (book name, chapter, verse number). Update this whenever a user lands on a specific verse in the verse-list step — hook into the same points where `recordRecentChapter` is called, but only when a target verse is present, and also when a user taps a verse row in the verse list.

2. **Render bullet list in the search panel** — In the book-grid step UI (where the recent-chapter pills currently appear), add a section below or in place of the pills that renders the last 5 verse references as a simple bullet list using the translated book name and reference (e.g., "• Juan 3:16"). Keep the existing chapter pills if they are still useful, or remove them if the verse bullets make them redundant — use best judgment based on the UI density.

## Relevant files
- `client/src/pages/Gatherings.tsx:1554-1565,1858-1886`
