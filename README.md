# Lia Darts League

Static site for the apartment complex two person darts league. Signup, league format, roster, schedule, and standings in one place.

**Live site:** https://guidinglight-vets.github.io/darts-league/

## How it works

- `index.html` is the signup + league home page.
- `rules.html` is the full league format and rulebook (printable).
- `data/league.json` is the single source of truth for everything that changes: players, teams, schedule, results, champions. Edit it, push to `main`, and GitHub Pages redeploys automatically (give it a minute or two, plus up to 10 minutes of CDN cache).
- `app.js` renders everything from that JSON and handles the signup form. The form POSTs to a Web3Forms relay (public access key, no email address in the code), which emails each signup to the commissioner.
- Every signup email also includes a `previous_signups` list: the roster as published in `data/league.json` at the moment that person submitted. Keep the roster file current as signup emails arrive and each new email will carry the complete list so far.

## Updating the data

Add a signup (convention: first name plus last initial, since this file is public):

```json
"players": ["Sam R.", "Dana K."]
```

Add teams after the launch night draw:

```json
"teams": [
  { "name": "Bullseye Brigade", "players": ["Sam R.", "Dana K."] }
]
```

Add schedule weeks and results as the season runs:

```json
"schedule": [
  { "week": 1, "date": "Jan 8", "matches": [["Bullseye Brigade", "The 3C Missiles"]] }
],
"results": [
  { "week": 1, "home": "Bullseye Brigade", "away": "The 3C Missiles", "homeLegs": 3, "awayLegs": 1 }
]
```

Standings are computed from `results` automatically (wins, then leg difference, then legs won).

## Local preview

```sh
python -m http.server 8000
```

Then open http://localhost:8000. A plain `file://` open will not load the JSON because of browser fetch rules.
