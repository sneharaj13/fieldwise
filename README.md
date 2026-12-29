[![Fieldwise. Which hospital next, and what to say when you get there. On a map of England, the hospitals talk back.](docs/banner.svg)](https://sneharaj13.github.io/fieldwise/)

## The problem

Our field team visits NHS trusts, the organisations that run hospitals. There are about 200 in England. One spreadsheet said who was a customer. Another said who was merging. Neither said where to go next.

So I put both on a map. Click a hospital and it tells you what to do there, and why.

## How it decides

![Four hospitals say what's going on. Merging: go and help them plan it. On hold: leave them alone. Licence ran out: win them back. Who are you: say hello.](docs/rules.svg)

There are ten rules, checked in order, and the first one that fits wins. Mergers sit near the top because two trusts joining up have to agree on one system for staff to sign in. If the merger's on hold there's nothing to decide yet, so you'd only be in the way.

All ten are in [docs/rules.md](docs/rules.md).

## Demo

<a href="https://sneharaj13.github.io/fieldwise/"><picture>
<source media="(prefers-reduced-motion: reduce)" srcset="docs/demo.png">
<img src="docs/demo.gif" alt="Clicking three hospitals on the map. The side panel says offer planning help for the first, wait for the second and win back for the third.">
</picture></a>

**[Open the map](https://sneharaj13.github.io/fieldwise/)** and click around. The hospitals, customers and mergers are all made up.

## What it got wrong

The first plan only covered merging trusts. That's about one in eight, so everyone else would have got the same answer. The two spreadsheets disagreed about who was a customer, so now one of them decides. And it was heading for scores, renewal windows and group totals until I cut it back to ten rules.

It still doesn't know about open deals. So it can tell you to go and say hello to someone we're already talking to.

## The tech

- **React, TypeScript and Leaflet**, built into one HTML file that works offline.
- **No map service.** The county and NHS area outlines are in the file. No bill, but no town names either.
- **Messy spreadsheets are fine.** `npm run check-data` lists any row it had to drop, and why.
- **29 tests**, at least one for every rule.

```
git clone https://github.com/sneharaj13/fieldwise.git
cd fieldwise
npm install
npm run dev
```

It's built around the NHS. If you want to point it at something else, start with [the data format](docs/your-own-data.md) and [how it's built](docs/how-its-built.md).

---

[<img src="docs/sign.svg" width="320" alt="Made by Sneha (and some AI)">](https://github.com/sneharaj13 "Or.. Sneh-AI :p")
