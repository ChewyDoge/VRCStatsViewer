<h1 align="center">VRCStatsViewer</h1>

<p align="center"><b>Your VRChat life as a stats page and a year-in-review story.</b><br>
Hours, worlds, friends, eras and habits, built from files already on your PC. Nothing is uploaded.</p>

<p align="center"><a href="../../releases/latest"><b>⬇ Download for Windows</b></a></p>

![The stats page](docs/screenshots/overview.png)

<p align="center"><sub>All screenshots use an invented demo player. No real people or worlds are shown.</sub></p>

---

## ✨ Animated reviews

Press **Lifetime review**, **Year review** or **Monthly review** and your history plays back as a full-screen story,
one slide at a time, with counting numbers, racing bars and confetti.

| | |
| --- | --- |
| ![Total hours](docs/screenshots/review_intro.png) | ![Top worlds](docs/screenshots/review_worlds.png) |
| **How long you've really played**, from Steam's own counter | **Your top worlds**, racing to the finish |
| ![Your clock](docs/screenshots/review_clock.png) | ![Every day of the year](docs/screenshots/year_calendar.png) |
| **When you play**, on a 24-hour clock | **Every day of the year**, with your longest streak and biggest day |
| ![People this month](docs/screenshots/month_people.png) | ![An era](docs/screenshots/review_era.png) |
| **Your people** each month, with who's new and who moved up | **Your eras**, and exactly why each one started |

## 📖 Your eras

Your history is split into chapters wherever your life in VRChat changed: new friends, new hangouts, playing more or less,
staying up later. Each era gets a name like *The Night Owl era* or *The Party Animal era*, plus the reasons it began,
for example *"you played 14 h a week before and 36 h a week after"*.

In the lifetime review you can **explore every era** or **skip straight ahead**.

## 👥 The people around you

| | |
| --- | --- |
| ![Top companions](docs/screenshots/companions.png) | ![Friend circles](docs/screenshots/circles.png) |
| **Your top 30 companions**, sized by time spent together | **Your friend circles**: groups of friends who know each other |

You'll also see who you're growing closer to or drifting from, when your friends are online compared with you,
invites and requests, friend-list changes, and a page for every friend.

## 🔍 And much more

| | |
| --- | --- |
| ![When you play](docs/screenshots/heatmap.png) | ![Your VRChat type](docs/screenshots/deep_dive.png) |
| **When you play**, by weekday and hour | **Your VRChat type**: 20 personalities, from Night Owl to Cinema Buff |

- Hours per week, favourite worlds, avatars you wore most, what played on video players
- Instance types (public, friends, invite…), headsets, and how game sessions ended (including crashes)
- Exploring vs returning to favourites, marathon sessions, milestones
- **Export** the whole page as one file to keep or share
- Fold away any section. Reopening it plays its animation again. Animations can be switched off.

---

## 🚀 How to use it

1. **Install [VRCX](https://vrcx.app)** if you don't have it. It's the free VRChat companion app that remembers where you've been and who you were with. Leave it running while you play. The more history it has, the better your stats.
2. **Download** the latest `VRCStatsViewer-…-windows.zip` from [Releases](../../releases/latest) and unzip it anywhere.
3. **Double-click `VRCStatsViewer.exe`.** It reads your history for a few seconds and opens your stats.

Open it again any time for fresh numbers. It doesn't need to run while you play.

> **Windows says "Windows protected your PC"?** That shows up for apps that aren't code-signed.
> Click **More info → Run anyway**.

**No VRCX?** It still works, but VRChat's own logs only remember the last couple of days, so you'll see much less.

## 🔒 Privacy

- Everything stays on your PC. Your history is never uploaded.
- It only **reads** VRCX's and Steam's files and never changes them.
- The one thing it looks up online is the **titles of YouTube videos** you watched.
- An **exported** page contains the names of your friends and worlds, so think before you share it.

## ❓ Questions

**Is it safe to use?** It only reads files on your PC, and the full source code is in this repository.

**Why are my hours higher than VRCX shows?** The big total comes from Steam, which also counts menus and loading screens.

**Does it work on Quest / Mac / Linux?** It's a Windows app. It needs the PC where you play with VRCX installed.

**Something looks wrong?** [Open an issue](../../issues) and describe what you see. Please don't attach exported pages, since they contain names.

---

<sub>VRCStatsViewer is a fan-made tool, not made by or affiliated with VRChat Inc. or VRCX. "VRChat" is a trademark of VRChat Inc.
· [MIT License](LICENSE) · [Running from source and development](docs/DEVELOPMENT.md)</sub>
