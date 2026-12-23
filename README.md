# steadyset.github.io

The web page behind workout links from [SteadySet](https://github.com/keeganirish/SteadySet), a free
strength tracker for iPhone. Someone without the app sees the shared workout here.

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
