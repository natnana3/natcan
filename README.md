# Pipling

A private cycle and pregnancy tracker that installs on a phone from the browser and works offline. All data stays on the device.

- Run it: `python -m http.server 4173 --bind 127.0.0.1`, then open http://localhost:4173
- Test it: `npm test`
- Screens are in `js/app.js`, artwork in `js/art.js`, week, topic and profile pictures in `img/`, wording in `js/data.js`, dates and forecasts in `js/logic.js`, saved data in `js/store.js`
- After changing any file, raise the version `V` in `sw.js` so installed copies update

Health content is general information and has not been reviewed by a clinician. Forecasts are not contraception.
