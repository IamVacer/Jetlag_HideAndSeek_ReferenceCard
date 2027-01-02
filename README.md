# Hide + Seek, Singapore

A phone page for playing hide and seek on the MRT beside the card deck: map, question card, clue tracker with shading, round clock, house rules, and links that carry questions and answers between two phones.

Plain HTML, CSS and JavaScript, served by GitHub Pages. No server and no analytics. Everything a player enters stays in their own browser; links carry data after the `#`, which browsers do not send to the web server.

- `geo.js`, `game.js`: the maths and the rules, with no page code. `track.js`: the tracker, round and links. `app.js`: the map. `rules.js`: the long rules, in our own words. `help.js`: the help page, button explanations and tours.
- Check the maths: `node tests/run.js`
- **After changing any file: `node tools/version.js`.** Without it, phones that have opened the page keep the old version.
- `node tools/make-borders.js` rebuilds `data/borders.json` from the planning areas.

Map data: URA and LTA via data.gov.sg, OneMap (Singapore Land Authority), and OpenStreetMap contributors (ODbL).
