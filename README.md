# steadyset.github.io

The website of [SteadySet](https://github.com/keeganirish/SteadySet), a free strength tracker for
iPhone. GitHub Pages publishes `main` at https://steadyset.github.io.

| Path | Page |
|---|---|
| `/` | Home |
| `/privacy/` | Privacy policy |
| `/safety/` | Health and safety |
| `/support/` | Support |
| `/workout/` | A workout shared from the app |

The screenshots on the home page are captures of the app with sample data. Replace them when those
screens change, and add the App Store link once the app is released.

The app and its App Store listing link to these addresses, so they must not change. Update the
privacy policy, and its date, before releasing an app version that handles data differently.

## Shared workouts

Someone without the app sees a shared workout at `/workout/`.

The workout is stored in the link after `#`. Browsers don't send that part to the server, so the
page reads it in the visitor's browser and the website never receives it. The format is described in
the app's ADR 0010. Links come from strangers: every value is checked, names are shown as plain text,
and the page runs no third-party scripts.

## Test

```sh
STEADYSET_REPO=../SteadySet npm test
```

`STEADYSET_REPO` is a checkout of the app. With it, the tests also check that `workout/library.js`
lists exercises in the app's order. Update that file whenever the app gains an exercise.
