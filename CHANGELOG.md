# Changelog

## 1.0.0 (2026-12-03)

First release.

Download `VRCStatsViewer-1.0.0-windows.zip` below, unzip it and run `VRCStatsViewer.exe`.
You'll want [VRCX](https://vrcx.app) installed and running while you play, since that's where most of the history comes from.
If Windows says "Windows protected your PC", click **More info**, then **Run anyway** (the app isn't code-signed).

### Reviews
- Lifetime, year and month reviews that play full screen as slides: total hours, top worlds, time of day, a calendar of every day with your longest streak, world pictures, your top people.
- New friends fall onto the screen as nameplates coloured by trust rank. They pile up and you can push them around. The lifetime review does it with your whole friends list (tried with 2,000).
- Eras: your history split into named chapters, each with a note on why it started. You can go through them or skip them.
- Save the slides you want as images at the end of a review.
- Slides fit small windows as well as big screens.

### Stats page
- Hours per week, when you play, top worlds, instance types, people seen per month, avatars, video players, headsets, and how game sessions ended (crashes included).
- Date ranges: all time, last 90 days, last 30 days, or your own dates from a calendar (days you played are dotted, and there are shortcuts like "last month" and "this year"). The charts follow the range. A few things VRCX only stores as lifetime totals (avatar hours, VRChat type, friends' favourite worlds) are marked "All time".
- People: top 30 by time together, regulars and strangers, friend circles (hover someone to see who they know), friend count over time, when friends are online compared with you, invites and requests, who you've been seeing more or less of, friend list changes, and a page per friend.
- Deep dive: your VRChat type out of 20, month by month numbers, milestones, every world, every game launch, avatars, top videos, and who messages you most.
- Sections can be collapsed, and animations can be turned off.
- Export saves the page as one HTML file.

### Other
- Windows app using Edge WebView2. It reads VRCX's database and Steam's files and doesn't upload anything. If WebView2 is missing it opens in your browser instead.
- The only thing it looks up online is YouTube video titles; `--offline` turns that off. `--cli` runs it from the command line.
