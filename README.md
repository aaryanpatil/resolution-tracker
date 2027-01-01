# Resolution Tracker

A habit tracker that fills your calendar with colour. Every habit gets its own pastel, and each day is a small square that fills up as you tick things off.

**Use it here: https://aaryanpatil.github.io/resolution-tracker/**

It's free and there is nothing to install. You don't need an account unless you want to [sync between devices](#sync-between-devices).

![A month of habits shown as coloured layers in each day](docs/screenshot.png)

**Contents:** [Getting started](#getting-started) · [Repeating habits](#repeating-habits) · [Removing and deleting](#removing-and-deleting-habits) · [Look and colours](#look-and-colours) · [Widget and phone](#widget-and-phone) · [Backups](#backups) · [Sync](#sync-between-devices) · [Disclaimers](#disclaimers) · [Host your own copy](#host-your-own-copy)

## Getting started

1. Open the [tracker](https://aaryanpatil.github.io/resolution-tracker/).
2. Type a habit under **Add a habit** and choose **Add**.
3. Click the habit when you've done it. Its colour appears on today's square.

- **Fill in a past day:** click that day on the calendar, then tick its habits in the list.
- **Change the view:** choose **Week**, **Month** or **Year**. The colour key above the calendar names every habit on show.
- **Rename or reorder:** choose **Edit**. Type over a name to change it, or drag the dots to move a habit. With a keyboard, focus the dots and press the up and down arrows.

## Repeating habits

A new habit repeats every day. To change that, choose **Repeats: Every day** before adding it, or choose **Edit** and then the text under any habit. You can pick:

- every day
- every week, on the weekdays you choose
- every month, on a date you choose (shorter months use their last day)

Habits that aren't due move to a **Not due today** list and don't count against your day. Streaks skip the days off. Changing how often a habit repeats also changes how full its past days look, but your ticks stay as they are.

## Removing and deleting habits

- **Remove** takes a habit off your list but keeps its history. Choose **Edit**, then the **×** beside the habit. Past days still show it, in a deeper shade.
- **Restore** brings it back. Open **Settings** (the gear), then **Removed habits**.
- **Delete** erases a removed habit and all its ticks. Choose the **×** beside its name in the colour key, or **Delete** under **Removed habits**. There is no undo. If you sync, also read [what stays in the gist's history](#disclaimers).

## Look and colours

- The sun and moon switch changes between light and dark mode.
- **Settings > Font** has ten choices.
- **Settings > Colours** spreads colours evenly around the spectrum for however many habits you have. Move **Starting colour** to shift them all.
- **Settings > Add a palette** uses your own colours. Paste hex codes or a [coolors.co](https://coolors.co) link. Colours are used in order, and repeat in lighter and deeper tints if you have more habits than colours.

Colours follow the order of your list, so adding, removing or moving a habit can change them, on past days too.

## Widget and phone

- **Computer:** the pop-out icon opens today's list in a small window. In Chrome and Edge it stays on top of other windows while the tracker tab is open. Other browsers open a normal small window.
- **Phone:** open the tracker and choose **Add to Home Screen** in your browser's share or main menu. It then opens like an app. It can't show a live home screen widget.

After your first visit, the tracker also opens without an internet connection.

## Backups

Your habits are saved in the browser you use, so keep a backup if you don't sync.

- **Settings > Download backup** saves a file.
- **Settings > Load backup** adds a file's habits to what is already there. This is also how to move to another device without a GitHub account.

## Sync between devices

Sync is optional. It keeps your devices matching by storing your habits in a [gist](https://docs.github.com/en/get-started/writing-on-github/editing-and-sharing-content-with-gists/creating-gists), a small file on your own GitHub account. Please read the [disclaimers](#disclaimers) first.

### Set it up

1. Sign in to [GitHub](https://github.com), or create a free account.
2. In the tracker, open **Settings** and choose **Create a token**. GitHub opens with the right option, **gist**, already ticked. Leave everything else unticked.
3. Choose an expiry date, then **Generate token**.
4. Copy the token. GitHub only shows it once.
5. Paste it into the tracker's **GitHub token** box and choose **Connect**.
6. On each of your other devices, open the tracker and connect with a token from the same account. You can use the same one.

You don't need to create the gist. The tracker makes one called **Resolution Tracker data**, and your other devices find it by themselves.

### How it works

- Your changes upload about a second after you make them.
- A page that is open on screen checks for changes from other devices every 15 seconds.
- If two devices changed different things, both changes are kept. If they changed the same thing, the newest change wins.
- Your theme and font are saved separately on each device.

The round arrows at the top show what sync is doing:

| Icon | Meaning |
| --- | --- |
| Arrows | Connected |
| Spinning arrows | Syncing now |
| Red arrows | Something went wrong. **Settings > Sync** says what |
| Arrows with a line through them | Not connected. Habits are saved on this device only |

### When your token expires

You won't lose any habits. Syncing pauses until you connect again:

1. Create a new token in the same way.
2. In the tracker, choose **Settings > Disconnect this device**. Your habits stay.
3. Paste the new token and choose **Connect**. Do the same on your other devices.

### Stop syncing and delete your synced data

1. Choose **Settings > Disconnect this device** on every device. A device that is still connected can create the gist again.
2. Delete **Resolution Tracker data** from [your gists](https://gist.github.com/mine).
3. Delete the token from [your GitHub tokens](https://github.com/settings/tokens).

The habits saved in each browser are still there. To erase those too, clear the browser's data for the site.

## Disclaimers

**Your habits can be lost if you don't sync or back up.** They live in your browser. Clearing its data, or using a private window, erases them. Safari can also delete a site's data after about a week without a visit, unless you have added the tracker to your Home Screen.

**Synced habits are not private.** They go into a *secret* gist. Secret means unlisted: anyone who has its link can read it, and it isn't encrypted. Don't put anything sensitive in a habit's name.

**Gists keep their history.** Each sync saves a new version, and GitHub keeps the old ones. A habit you delete in the tracker can still be seen in the gist's **Revisions** until you delete the gist.

**Treat your token like a password.**

- It can read and change all of your gists, not only this one.
- It is stored unencrypted in your browser and sent only to GitHub. Don't connect on a shared or public computer.
- Never share it or paste it anywhere else. If someone else may have it, [delete it](https://github.com/settings/tokens) straight away.
- Other pages on the same `github.io` address share the browser's storage and could read it. Only connect on an address whose owner you trust.

**Who can see what.** The tracker has no server, analytics or ads, and its author can't see your habits. The site is hosted by GitHub Pages and sync uses GitHub, so [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) applies to both.

**No guarantees.** This is a personal project, provided as is and without warranty. It may change or stop working, so keep a backup of anything you would miss. It is not made or endorsed by GitHub.

## Host your own copy

1. Fork this repository.
2. In your fork, go to **Settings > Pages**. Choose **Deploy from a branch**, then `main` and `/ (root)`, and save.
3. After a minute or so it is live at `https://<username>.github.io/<repository>/`.

Your habits are never stored in the repository.

You can also download the files and open `index.html` directly. A browser treats that as a separate tracker with its own habits, and it doesn't include offline support or installing as an app.

## Code

Plain HTML, CSS and JavaScript, with no build step.

| File | What it does |
| --- | --- |
| `index.html`, `js/app.js` | The tracker |
| `widget.html`, `js/widget.js` | The widget |
| `js/common.js` | Parts shared by both |
| `js/store.js` | Data, repeat rules, merging and sync |
| `js/colors.js` | Spectrum and palettes |
| `styles.css` | Layout, themes and fonts |
| `sw.js` | Offline copy |
| `fonts/` | The fonts, each with its SIL Open Font License |

## Licence

The code is under the [MIT License](LICENSE): you can use, change and share it, as long as you keep the licence notice. The fonts in `fonts/` have their own SIL Open Font Licenses, included beside them.
