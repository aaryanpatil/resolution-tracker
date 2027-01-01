# Resolution Tracker

A habit tracker that fills your calendar with colour. Every habit gets its own pastel, and each day is a jar that fills up as you tick things off.

![A month of habits shown as coloured layers in each day](docs/screenshot.png)

- Add, rename, drag to reorder and remove habits at any time. Removed habits stay on past days in a deeper shade.
- Repeat a habit every day, on chosen weekdays, or on a date each month.
- A colour key above the calendar names every habit on show. Removed habits can be deleted for good from there.
- Tick off today, or click any past day to fill it in.
- See a week, a month or the whole year.
- Light and dark mode, and a choice of fonts.
- Colours spread evenly around the spectrum for however many habits you have, or come from your own palette.
- A small widget window for today's habits.
- Works offline. Optional sync between devices through your own GitHub account.

It is plain HTML, CSS and JavaScript with nothing to install or build.

## Use it

Open `index.html` in a browser, or host your own copy on GitHub Pages:

1. Fork this repository, or push it to one of your own.
2. Go to **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.
3. After a minute it is live at `https://<username>.github.io/<repository>/`.

You only need a GitHub account to host your own copy or to sync between devices. Anyone can open a hosted page and use it straight away.

Your habits are never stored in the repository. Everyone who opens the page has their own data, in their own browser.

## Widget

On a computer, the pop-out icon at the top opens today's list in a small window. In Chrome and Edge it stays on top of other windows for as long as the tracker tab is open. You can also open `widget.html` directly and keep it as its own window.

On a phone, open the page and choose **Add to Home Screen** to use it like an app.

## Sync between devices

1. In the tracker, open **Settings** and follow **Create a token**. It only needs the `gist` permission.
2. Paste the token and choose **Connect**.
3. Do the same on each device.

Changes made on different devices are combined, and the newest change to each tick wins. A page that is open on screen checks for changes every 15 seconds.

Things to know:

- The data is kept in a *secret* gist. That means unlisted, not private: anyone with its link can read it.
- The token is stored in your browser and sent only to GitHub. Other sites under the same `<username>.github.io` address could read it, so connect only on an address where you trust every project.
- A token with the `gist` permission can edit all of your gists. You can revoke it in your GitHub settings at any time.

## Your own palette

Open **Settings > Add a palette** and paste hex codes or a [coolors.co](https://coolors.co) link. Colours are used in order. If you have more habits than colours, they repeat in lighter and deeper tints.

## Code

| File | What it does |
| --- | --- |
| `js/store.js` | Data, merging and sync |
| `js/colors.js` | Spectrum and palettes |
| `js/common.js` | Parts shared by the page and the widget |
| `js/app.js`, `js/widget.js` | The two pages |
| `fonts/` | The fonts, each with its SIL Open Font License |
| `sw.js` | Offline copy |
