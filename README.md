# Request Lab

A lightweight browser-based API workbench for building and sending HTTP requests.
It supports GET, POST, PUT, PATCH, DELETE, HEAD, and OPTIONS, query parameters,
request headers and bodies, response status/body/headers, and saved requests.

## Run locally

Open `index.html` in a browser, or serve this directory with any static file
server. No package installation or server-side runtime is required.

## Deploy to GitLab Pages

Push this project to GitLab and ensure Pages is enabled for the project. The
included `.gitlab-ci.yml` copies the static app into `public/`; the Pages job
publishes it from the default branch. GitLab Pages does not run Flask or a
Node.js application server. The app itself is client-side JavaScript, which
Pages can serve as static files.

## Deploy to GitHub Pages

Push this project to GitHub. In the repository settings, open **Pages** and set
the build and deployment source to **GitHub Actions**. The included
`.github/workflows/pages.yml` publishes the static app whenever the default
branch is updated. GitHub Pages serves the app as static files; no application
server or package installation is required.

## Browser and security notes

- Requests are sent directly from your browser to the URL you enter. The target
  API must permit the Pages origin with CORS. This app does not proxy requests.
- Only HTTP and HTTPS URLs are accepted. Browser and network policies still
  apply, and some headers or methods may be restricted by the browser.
- Do not send credentials or sensitive data to services you do not trust.
- Saved request URLs, headers, and bodies are stored in this browser's
  `localStorage`. Avoid saving secrets on shared devices; clear site data to
  remove them.
- No third-party JavaScript libraries or runtime packages are used.
