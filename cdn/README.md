# Static Website Delivery with AWS CloudFront CDN + S3

A hands-on project that hosts a static website on **Amazon S3** and delivers it worldwide, fast and securely, through **Amazon CloudFront (CDN)**. The whole setup was done from the **AWS Management Console** (no command line).

---

## What is a CDN?

A **CDN (Content Delivery Network)** is a network of servers placed in many cities around the world, called **edge locations**. Instead of every visitor fetching files from one faraway server, the CDN keeps **cached copies** of your content close to each visitor.

**Without a CDN**

```
User in India  ---------- long distance ---------->  Server in USA   (slow)
```

**With a CDN**

```
User in India --> Edge location in Mumbai (cached copy)   (fast)
                        |
                        +--> goes to the origin only when the file is not cached
```

### Key terms

| Term | Meaning |
|------|---------|
| **Origin** | The original source of your content (here: an S3 bucket) |
| **Edge location** | A CDN server close to users that stores cached copies |
| **Cache hit** | The edge already has the file and serves it instantly |
| **Cache miss** | The edge does not have it, so it fetches it from the origin and then caches it |
| **TTL** | How long a file stays cached before it is refreshed |
| **Invalidation** | Telling the CDN to delete cached files so the latest version is fetched |
| **Distribution** | The CloudFront configuration that represents your CDN |
| **OAC** | Origin Access Control: lets only CloudFront read your private S3 bucket |

---

## When do we use a CDN?

Use a CDN when you:

- Have users in **different regions or countries** and want low latency
- Serve **static content** such as HTML, CSS, JavaScript, images, videos, fonts and downloads
- Want **faster page load times** and a better user experience
- Expect **traffic spikes** and want to reduce the load on your origin server
- Want **HTTPS** and basic protection against DDoS attacks (AWS Shield Standard is included)
- Want to **reduce cost**, since fewer requests reach the origin

A CDN is usually not needed for very small apps, users in only one location, or fully personalised content that cannot be cached.

---

## Architecture

```
                 +----------------------------+
                 |          Browser           |
                 +-------------+--------------+
                               |  HTTPS
                               v
                 +----------------------------+
                 |  CloudFront Edge Location  |   <- cached copy (cache hit)
                 +-------------+--------------+
                               |  only on cache miss (via OAC)
                               v
                 +----------------------------+
                 |    S3 Bucket (private)     |   <- origin: index.html, css, js
                 +----------------------------+
```

**AWS services used:** Amazon S3, Amazon CloudFront, AWS IAM (bucket policy).

---

## Prerequisites

- An AWS account
- A simple static website with at least an `index.html` file

---

## Step-by-Step Implementation (AWS Console)

### Step 1: Create an S3 bucket

1. Sign in to the AWS Management Console and open **S3**.
2. Click **Create bucket**.
3. Enter a globally unique **Bucket name** (for example `my-cdn-demo-bucket-12345`).
4. Choose your **AWS Region** (for example Asia Pacific (Mumbai) ap-south-1).
5. Keep **Block all public access** turned **ON**. The bucket stays private and only CloudFront will read from it.
6. Leave the other settings as default and click **Create bucket**.

### Step 2: Upload the website files

1. Open the bucket you just created.
2. Click **Upload**.
3. Click **Add files** (or **Add folder**) and select your `index.html`, CSS, JavaScript and other files.
4. Click **Upload** and wait until the status shows **Succeeded**.

### Step 3: Create the CloudFront distribution

1. Open **CloudFront** in the Console and click **Create distribution**.
2. **Origin domain:** select your S3 bucket from the dropdown.
3. **Origin access:** choose **Origin access control settings (recommended)**, then click **Create new OAC** and keep the default values.
4. **Viewer protocol policy:** select **Redirect HTTP to HTTPS**.
5. **Cache policy:** select **CachingOptimized**.
6. **Web Application Firewall (WAF):** choose **Do not enable security protections** (optional for this project).
7. **Default root object:** enter `index.html`.
8. Click **Create distribution**.

### Step 4: Allow CloudFront to read the bucket (bucket policy)

After the distribution is created, CloudFront shows a banner asking you to update the S3 bucket policy.

1. Click **Copy policy** in that banner.
2. Open the S3 bucket, go to the **Permissions** tab and scroll to **Bucket policy**.
3. Click **Edit**, paste the copied policy and click **Save changes**.

This policy allows only your CloudFront distribution to read the files in the bucket.

### Step 5: Wait for deployment

1. In CloudFront, open **Distributions**.
2. Wait until **Last modified** shows a date instead of **Deploying** (usually 5 to 15 minutes).

### Step 6: Open the website

1. Open your distribution and copy the **Distribution domain name** (it looks like `d1234abcd.cloudfront.net`).
2. Open `https://<distribution-domain-name>` in your browser. The website should load through the CDN.

---

## Testing the CDN (Cache Hit vs Miss)

1. Open your CloudFront URL in the browser.
2. Press **F12** to open Developer Tools and go to the **Network** tab.
3. Refresh the page and click on the `index.html` request.
4. Under **Response Headers**, look for `X-Cache`:
   - `Miss from cloudfront` on the first request, meaning the file came from S3
   - `Hit from cloudfront` on later requests, meaning it came from the edge cache

Also check that the bucket is not publicly accessible: opening the direct S3 object URL should show **Access Denied**, while the CloudFront URL works.

---

## Updating the Website (Cache Invalidation)

1. Go to the S3 bucket and **Upload** the updated files (they replace the old ones).
2. Open **CloudFront**, select your distribution and go to the **Invalidations** tab.
3. Click **Create invalidation**.
4. In **Object paths**, enter `/*` and click **Create invalidation**.
5. Wait until the status changes to **Completed**, then refresh the website.

---

## Cleanup (to avoid charges)

1. **CloudFront:** select the distribution, click **Disable** and wait until it finishes deploying. Then select it again and click **Delete**.
2. **S3:** select the bucket and click **Empty**, then select it again and click **Delete**.
3. **Optional:** in CloudFront, open **Origin access** under Security and delete the OAC you created.

---

## Troubleshooting

| Problem | Likely cause / fix |
|---------|--------------------|
| `403 AccessDenied` from CloudFront | The bucket policy is missing or was not saved. Repeat Step 4 |
| Old content still showing | The cache has not been refreshed. Create an invalidation |
| Root URL does not load the page | Set **Default root object** to `index.html` in the distribution settings |
| `BucketAlreadyExists` error | Bucket names are global, so choose a different name |
| Website not opening right after creation | Wait until the distribution is fully deployed |

---

## Cost Notes

- CloudFront has an always-free tier (check the AWS pricing page for current limits).
- S3 storage for a small website costs only a few cents per month.
- Delete the resources when you no longer need them.

---

## What I Learned

- How a CDN reduces latency by caching content at edge locations
- How to host static content securely on a private S3 bucket
- How to connect CloudFront to S3 using Origin Access Control (OAC)
- How cache hits and misses work and how to verify them in the browser
- How to refresh cached content with an invalidation

---

## Future Improvements

- Add a custom domain with Route 53
- Add a free SSL certificate using AWS Certificate Manager (ACM)
- Add AWS WAF for extra security
- Automate deployments with GitHub Actions
- Define the infrastructure using Terraform or CloudFormation

---

## License

This project is licensed under the MIT License. Feel free to use and modify it.
