# Miles under skin / Kilometry pod kůží

Turn your running routes into a tattoo drawing, preview it on a body in true millimetres and download a 1:1 stencil for your artist. Free.

**[Open the page](https://20githubviki.github.io/running-route-tattoo/)** · **[Otevřít česky](https://20githubviki.github.io/running-route-tattoo/cs/)**

## Is it safe?

Your Strava archive is read inside your browser and is not sent or saved anywhere. A Content-Security-Policy in the page forbids connections to other servers, and the browser enforces it. To check it yourself, load the page, turn off your internet and then upload the ZIP.

- `src/engine.js` reads the ZIP and draws the motifs and the PDF
- `src/body.js` puts the drawing on the body preview
- `src/app.js` connects the controls
- `python3 src/build.py` puts the pages together.

The runner shown on the page is invented. This is an independent project, not affiliated with or endorsed by Strava. Whether to get a tattoo is always up to you and your artist.
