<a href="https://snehow.github.io/fieldwise/"><picture>
<source media="(prefers-color-scheme: light)" srcset="docs/england-day.svg">
<img src="docs/england-night.svg" alt="Fieldwise. Which hospital to visit next, and what to say. A map of England with a route past four trusts, each with a sign saying what to do there.">
</picture></a>

Fieldwise is a map for sales teams who visit customers in person. It shows who's already a customer, who isn't, and what to do next at each place.

I built it for a team that sells software to NHS hospitals in the UK. There are about 200 to choose from, and the things that help you choose, like who's a customer and who's about to merge, were spread across spreadsheets. On the map, you click a hospital and get one suggestion, like "first contact", "win back" or "wait", with the reason next to it.

**[Open the map](https://snehow.github.io/fieldwise/)** and click around. The hospitals, customers and mergers in it are made up.

<a href="https://snehow.github.io/fieldwise/"><picture>
<source media="(prefers-reduced-motion: reduce)" srcset="docs/demo.png">
<img src="docs/demo.gif" alt="Clicking three trusts on the map. The side panel says what to do at each one.">
</picture></a>

## How it decides

There are [ten rules](docs/rules.md), checked in order, and the first one that fits gives the answer. An expired licence comes first, because there's a date to talk about and someone there who already knows us. Mergers come next, because the two hospitals have to agree on one way for staff to sign in. If a merger is on hold, the answer is to wait.

The first version only covered mergers, which left most of the map with nothing to say. It still doesn't know about open deals, so check whether a colleague is already in touch.

## Technical notes

Fieldwise is written in React and TypeScript with Leaflet, and builds to a single HTML file that works offline. The county and NHS area outlines are inside that file, so it needs no map service or API key. The trade-off is that there are no town names.

`npm run check-data` lists any spreadsheet row it had to drop, and why. There are 29 tests, with at least one for each rule.

```
git clone https://github.com/snehow/fieldwise.git
cd fieldwise
npm install
npm run dev
```

To use your own spreadsheets, see [the data format](docs/your-own-data.md). The code is explained in [how it's built](docs/how-its-built.md).

<br>

<a href="https://github.com/snehow" title="Or.. Sneh-AI :p"><picture>
<source media="(prefers-color-scheme: light)" srcset="docs/sign-day.svg">
<img width="190" src="docs/sign-night.svg" alt="Made by Sneha (and some AI)">
</picture></a>
