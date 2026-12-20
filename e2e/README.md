# End-to-end checks

Run against a local dev server. Playwright is not a project dependency (it would change the lockfile), so install it once outside the repo:

    npm i -g playwright && npx playwright install chromium
    npx vite --port 5188 --host 127.0.0.1 &
    npm run e2e

`rx-flow.mjs` walks a TEST patient through: new prescription, medicine by keyboard, save and re-apply a set, review, authorise, PDF download, amend, patient history. It runs at phone, iPad and desktop widths, fails on any page error and on horizontal overflow of the main routes.
