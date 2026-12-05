# My Digital Pet

Each game page fills the device's visible browser screen and adapts to desktop browsers, tablets, and phones, including small landscape screens. Buttons use consistent spacing and navigation controls stay clear of page content. If a page has more content than fits, it scrolls inside the game instead of changing the browser window size.

## Publish on GitHub Pages

1. Create a GitHub repository and add this project to it. Anyone who should be able to visit the website must have access to the published Pages site. On GitHub Free, use a public repository for a public Pages site.
2. Push the project to the repository's `main` or `master` branch.
3. In the repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
4. Open the **Actions** tab and wait for **Deploy website to GitHub Pages** to finish.
5. Find the public website URL in **Settings → Pages**.

The workflow publishes only the website files (`index.html`, `styles.css`, `script.js`, and `images/`). It does not publish the Electron app or `node_modules`.

The site includes a sitemap and search metadata to help search engines find it. Search listing and ranking are controlled by the search engines and may take time; publication does not guarantee a particular search result.

## Run locally

- `npm start` starts the local website server.
- `npm run desktop` opens the optional Electron desktop app.
