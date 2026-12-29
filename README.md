<a href="https://sneharaj13.github.io/fieldwise/"><picture>
<source media="(prefers-color-scheme: light)" srcset="docs/england-day.svg">
<img src="docs/england-night.svg" alt="Fieldwise. Which hospital to visit next, and what to say. A map of England with a route past four trusts, each with a sign saying what to do there.">
</picture></a>

England has about 200 NHS trusts, the organisations that run its hospitals, and our field team visits them in person. Fieldwise is a map that tells the team where to go next and what to talk about when they get there.

The best time to visit is during a merger, when two trusts have to agree on one way for staff to sign in, which is what we sell. But mergers were in one spreadsheet and customers were in another. Fieldwise puts them together and gives every trust one suggestion, with the reason next to it.

**[Open the map](https://sneharaj13.github.io/fieldwise/)**. The trusts, customers and mergers in it are made up.

<a href="https://sneharaj13.github.io/fieldwise/"><picture>
<source media="(prefers-reduced-motion: reduce)" srcset="docs/demo.png">
<img src="docs/demo.gif" alt="Clicking three trusts on the map. The side panel says what to do at each one.">
</picture></a>

## How it decides

There are [ten rules](docs/rules.md), checked in order, and the first one that fits gives the answer. An expired licence comes first, because there's a date to talk about and someone there who already knows us. Mergers come next. If a merger is on hold, the answer is to wait.

The first version only covered mergers, which left most of the map with nothing to say. It still doesn't know about open deals, so check whether a colleague is already in touch.

## Technical notes

Fieldwise is written in React and TypeScript with Leaflet, and builds to a single HTML file that works offline. The county and NHS area outlines are inside that file, so it needs no map service or API key. The trade-off is that there are no town names.

`npm run check-data` lists any spreadsheet row it had to drop, and why. There are 29 tests, with at least one for each rule.

```
git clone https://github.com/sneharaj13/fieldwise.git
cd fieldwise
npm install
npm run dev
```

To use your own spreadsheets, see [the data format](docs/your-own-data.md). The code is explained in [how it's built](docs/how-its-built.md).

<br>

<a href="https://github.com/sneharaj13" title="Or.. Sneh-AI :p"><picture>
<source media="(prefers-color-scheme: light)" srcset="docs/sign-day.svg">
<img width="190" src="docs/sign-night.svg" alt="Made by Sneha (and some AI)">
</picture></a>
