# findings-crm

A small CRM for security research: track findings across bug bounty and audit platforms (status, severity, payout), import them as JSON, and see totals per platform. React + Vite + Tailwind, served by nginx. Data stays in the browser (localStorage); nothing is sent anywhere.

```sh
docker run -d -p 3010:80 ghcr.io/alva-p/findings-crm:main
```

CI comes from [alva-p/pipelines](https://github.com/alva-p/pipelines): `npm ci` + build, CodeQL, gitleaks, then the image is built once, scanned with Trivy and pushed to GHCR. The [homelab](https://github.com/alva-p/homelab) pulls `:main` and rolls back if the new container is unhealthy.
