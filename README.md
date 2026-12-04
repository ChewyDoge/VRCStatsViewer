<h1 align="center">VRCStatsViewer</h1>

<p align="center">See where all your VRChat hours went: a stats page plus animated lifetime, year and month reviews,<br>
made from the history VRCX and Steam already keep on your PC.</p>

<p align="center">
  <img alt="Windows" src="https://img.shields.io/badge/Windows-10%20%7C%2011-0078D6?style=flat-square">
  <img alt="Free and open source" src="https://img.shields.io/badge/free-open%20source-2ea44f?style=flat-square">
  <img alt="MIT license" src="https://img.shields.io/badge/license-MIT-blue?style=flat-square">
  <img alt="No account needed" src="https://img.shields.io/badge/account-not%20needed-8143e6?style=flat-square">
  <img alt="Stays on your PC" src="https://img.shields.io/badge/data-stays%20on%20your%20PC-ff7b42?style=flat-square">
</p>

<p align="center"><a href="../../releases/latest"><b>⬇&nbsp;&nbsp;Download for Windows</b></a>&nbsp;&nbsp;·&nbsp;&nbsp;free, nothing to install</p>

<p align="center"><img src="docs/screenshots/review.gif" alt="The lifetime review playing: total hours, top worlds, your clock, your people" width="820"></p>

<p align="center"><sub>The player in these screenshots is made up. So are the friends and worlds.</sub></p>

---

## 🦊 What it does

VRChat doesn't keep any history you can look back on. [VRCX](https://vrcx.app) does: it logs every world you join and everyone who was there.
VRCStatsViewer reads that log, plus Steam's playtime, and shows it to you in two ways.

<table>
<tr>
<td width="33%" valign="top"><h3>🎬 Reviews</h3>A slideshow of your lifetime, a year or a single month, with animated charts and a few surprises.</td>
<td width="33%" valign="top"><h3>📊 Stats page</h3>One long page of charts about your hours, worlds, friends and habits. You can narrow it to any dates.</td>
<td width="33%" valign="top"><h3>🔒 Local</h3>It runs on your PC and only reads files that are already there. You don't log in to anything.</td>
</tr>
</table>

Open it and it's ready in a few seconds.

---

## 🎬 Reviews

Hit **Lifetime review**, **Year review** or **Monthly review** and it plays full screen, one slide at a time: your total hours,
your top worlds, what time of day you usually play, the people you spent the most time with, and so on.

When it ends you can choose slides and save them as images.

| | |
| --- | --- |
| ![Total hours](docs/screenshots/review_intro.png) | ![Top worlds](docs/screenshots/review_worlds.png) |
| Total hours, using Steam's counter | Top worlds |
| ![Your clock](docs/screenshots/review_clock.png) | ![Every day of the year](docs/screenshots/year_calendar.png) |
| What time of day you play | Every day of the year, with your longest streak |

## 🎉 Friend name rain

New friends drop onto the screen as nameplates, coloured by trust rank like in VRChat. They bounce off each other, fall over and
pile up, and you can push them around with the mouse. The lifetime review does this with your whole friends list
(it's been tried with 2,000 names).

<p align="center"><img src="docs/screenshots/rain.gif" alt="Friend nameplates falling and piling up, then falling away" width="820"></p>

## 📖 Eras

Your history gets split into chapters at the points where something changed for a while, like who you played with,
where you hung out, or how much you played. Each era has a name (*The Night Owl era*, *The Cozy Mode era*…) and a note
on why it started, e.g. *"you played 14 h a week before and 36 h a week after"*.

The lifetime review lets you go through every era or skip them.

<p align="center"><img src="docs/screenshots/review_era.png" alt="An era slide with its name, numbers, people and why it started" width="820"></p>

## 👥 People

Who you spend the most time with, who you've been seeing more or less of lately, and how your friends group together.
The circles are worked out from mutual friends; hover over someone to see who they know.

<p align="center"><img src="docs/screenshots/circles.gif" alt="Hovering over friends highlights the friends they know" width="820"></p>

| | |
| --- | --- |
| ![Top companions](docs/screenshots/companions.png) | ![Your people this month](docs/screenshots/month_people.png) |
| Top 30 people by time together | Each month's top people, with who's new |

There's also a chart of when your friends are online compared with you, invites and boops, friend list changes,
people you see a lot but haven't added, and a detail page for each friend.

## 📅 Date ranges

Switch between all time, the last 90 days, the last 30 days, or pick dates on the calendar. All the charts update to match.
Days you played have a dot under them.

<p align="center"><img src="docs/screenshots/dates.gif" alt="Picking a date range on the calendar and the page updating" width="820"></p>

## 🔍 Other stuff

| | |
| --- | --- |
| ![When you play](docs/screenshots/heatmap.png) | ![Your VRChat type](docs/screenshots/deep_dive.png) |
| Hours by weekday and time of day | Your "VRChat type", from 20 possible ones |

- Every world you've visited, with visit counts, average stay and when you first and last went
- Most-worn avatars, and how much of that time was in your own uploads
- What played on video players in your instances, including your most-played videos
- Headsets, instance types, and how each game session ended (crashes too)
- Milestones, streaks, your longest day and the biggest crowd you were in
- Export the page as a single HTML file
- Light and dark mode, works on small screens, and you can turn the animations off

---

## 🚀 Getting started

1. Install [VRCX](https://vrcx.app) if you haven't already, and keep it running while you play. It can only show history from when it was running.
2. [Download VRCStatsViewer](../../releases/latest) (`VRCStatsViewer-…-windows.zip`) and unzip it wherever you like.
3. Run `VRCStatsViewer.exe`.

Run it again whenever you want updated numbers. It doesn't need to be open while you play.

> **"Windows protected your PC"?** Windows shows that for apps that aren't code-signed.
> Click **More info**, then **Run anyway**.

Without VRCX it still opens, but VRChat's own logs only go back a couple of days, so there won't be much to see.

## 🔒 Privacy

- Your history stays on your PC and isn't uploaded anywhere.
- It reads VRCX's and Steam's files but never writes to them.
- The only thing it fetches online is YouTube video titles. Run it with `--offline` to turn that off.
- An exported page includes names of your friends, people you've played with and worlds, so be careful who you send it to.

## ❓ FAQ

**Does it cost anything?** No. It's free and open source (MIT).

**Is it safe?** It only reads files on your PC, and the source code is all here.

**Why is my total higher than in VRCX?** The total comes from Steam, which also counts time in menus and loading screens.

**Quest, Mac or Linux?** Windows only. Run it on the PC you play on, where VRCX is installed.

**Found a bug?** [Open an issue](../../issues) and describe what's wrong. Please don't attach an exported page, since it has names in it.

---

<p align="center"><sub>VRCStatsViewer is a fan project and isn't affiliated with VRChat Inc. or VRCX. "VRChat" is a trademark of VRChat Inc.<br>
<a href="LICENSE">MIT License</a> · <a href="CHANGELOG.md">Changelog</a> · <a href="docs/DEVELOPMENT.md">Running from source</a></sub></p>
