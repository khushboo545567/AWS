# Shelf: Next.js App Deployed with AWS Amplify

A small reading-log web app built with **Next.js** and deployed to the internet using **AWS Amplify Hosting**. Books appear as spines on a shelf, and you can filter by status, add books, change their status, and remove them.

## Tech Stack

- Next.js (App Router) and React
- Plain CSS
- AWS Amplify Hosting (CI/CD, HTTPS, global CDN)

## Run Locally

```bash
cd aws-amplify
npm install
npm run dev
```

Open http://localhost:3000.

## Repository Structure

This repository holds several AWS labs, so the app lives in its own folder:

```
AWS/
└── aws-amplify/        <- this project
    ├── app/
    │   ├── globals.css
    │   ├── layout.js
    │   └── page.js
    ├── .gitignore
    ├── next.config.mjs
    └── package.json
```

## How I Deployed the Frontend with AWS Amplify

1. **Push the code to GitHub.** Commit the project and push it to the `main` branch.
   ```bash
   git add .
   git commit -m "Add bookshelf app"
   git push origin main
   ```
2. **Open AWS Amplify.** Sign in to the AWS Console, search for **AWS Amplify**, and click **Create new app**.
3. **Connect GitHub.** Choose **GitHub** as the source and authorize the AWS Amplify GitHub app. I selected **Only select repositories** and gave access to just this repository.
4. **Select the repository and branch.** Choose the `AWS` repository and the `main` branch.
5. **Set the root directory.** Because the app is in a subfolder of a larger repository (a monorepo setup), I set the **Root directory** to `aws-amplify`. Without this, the build fails because Amplify cannot find `package.json`.
6. **Choose the framework.** Select **Next.js** (Amplify may detect it automatically after the root directory is set).
7. **Skip optional settings.** I left database and authentication unchecked and did not change the build settings or environment variables.
8. **Create and deploy.** Amplify runs four stages: **Provision, Build, Deploy, Verify**. The first build takes a few minutes.
9. **Open the live URL.** When all stages show a green check, open the `amplifyapp.com` URL shown on the app page.
10. **Redeploy automatically.** Every `git push` to `main` triggers a new build and deployment.

### Problems I Ran Into

| Problem | What it meant | What to check |
|---|---|---|
| Build fails with "package.json not found" | Amplify was building from the repo root | Set the root directory to `aws-amplify` |
| "Maximum number of apps" error on a new account | An AWS account-level restriction, not a code problem | Delete leftover or failed apps, check Billing for plan restrictions, or contact AWS Support |
| `npm ci` fails | Missing lock file | Commit `package-lock.json` |

## Not Done Yet: Add a Custom Domain

The app currently uses the default `amplifyapp.com` address. I did not set up a custom domain, but this is how it can be done. Amplify provides free HTTPS certificates for custom domains.

### Option A: Domain registered or hosted in Amazon Route 53

1. Buy a domain in **Route 53 > Registered domains > Register domains**, or use one you already own there.
2. In Amplify, open your app and go to **Hosting > Custom domains > Add domain**.
3. Pick your domain from the list. Amplify finds it in Route 53.
4. Choose which address points to which branch (for example, the root domain `example.com` and `www.example.com` both pointing to `main`).
5. Click **Add domain**. Amplify creates the SSL certificate and the DNS records in Route 53 for you.
6. Wait for the status to change to **Available**. This can take from a few minutes up to about 24 hours.

### Option B: Domain bought from another provider (GoDaddy, Namecheap, Cloudflare, Google Domains, etc.)

1. In Amplify, go to **Hosting > Custom domains > Add domain** and enter your domain name.
2. Choose the subdomains and branches (for example, `www` pointing to `main`).
3. Amplify shows the DNS records you need to create. Usually there are two kinds:
   - A **CNAME record for certificate validation** (proves you own the domain).
   - A **CNAME record for each subdomain** pointing to the Amplify CloudFront address.
4. Log in to your domain provider's DNS settings and add those records exactly as shown.
5. For the root domain (`example.com` without `www`), many providers do not allow a CNAME. Use an **ALIAS/ANAME** record if your provider supports it, or redirect the root domain to `www`.
6. Wait for DNS propagation (minutes to a few hours). Amplify verifies the records and changes the status to **Available**.

**Alternative:** move your domain's nameservers to Route 53 by creating a hosted zone there, then follow Option A.

## Not Done Yet: Building a Full-Stack App with Amplify

This project is frontend only, and the books reset when the page refreshes. Amplify can also create the backend, so the same app could become full-stack:

- **Authentication:** user sign-up and login with Amazon Cognito, so each person has their own shelf.
- **Data:** a database and API (DynamoDB behind AppSync) to save books permanently.
- **Storage:** file uploads to Amazon S3, for example book cover images.
- **Functions:** serverless backend logic with AWS Lambda.

At a high level, you define the backend in code inside the project (an `amplify/` folder with files for `auth`, `data`, and `storage`), start a cloud sandbox with `npx ampx sandbox` while developing, and push to Git to deploy the frontend and backend together. The frontend then connects to the backend using the Amplify JavaScript libraries.

## Cleanup

To avoid unexpected charges, delete the app from the Amplify console when you are done practicing: **App settings > General settings > Delete app**.

## Useful Links

- [AWS Amplify Documentation](https://docs.amplify.aws/)
- [Amplify Hosting: Custom Domains](https://docs.aws.amazon.com/amplify/latest/userguide/custom-domains.html)

