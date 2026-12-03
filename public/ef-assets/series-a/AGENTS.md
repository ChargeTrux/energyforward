# Protected catalog presentation

- Keep the pure Investor catalog rules in `js/portal-catalog.js`, tested with the application's tests; show one authorized tour per requested category and give every Data room folder its profile/folder destination so unrelated tours and generic folder links cannot recur.
- Show each tour card with the investor page's own fixed title and short summary per category, never the material's name or description, because the user wants the cards to match the original investor page design; the material only decides which tour plays and who sees it.
- Derive material tabs from the parent bridge's verified section access and listen for bridge readiness; catalog delays must not hide granted navigation, while standalone pages have no material tabs.
