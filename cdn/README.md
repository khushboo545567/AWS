# Static Website Delivery with AWS CloudFront CDN + S3

A hands-on project that hosts a static website on **Amazon S3** and serves it worldwide, fast and securely, through **Amazon CloudFront (CDN)**.

---

## What is a CDN?

A **CDN (Content Delivery Network)** is a network of servers placed in many cities around the world (called **edge locations**). Instead of every visitor fetching your files from one faraway server, the CDN keeps **cached copies** of your content close to each visitor.

**Without a CDN**

```
User in India  ───────────── long distance ─────────────►  Server in USA   (slow)
```

**With a CDN**

```
User in India ──► Edge location in Mumbai (cached copy) ──► (only goes to origin on a cache miss)   (fast)
```

### Key terms

| Term | Meaning |
|------|---------|
| **Origin** | The original source of your content (here: an S3 bucket) |
| **Edge location** | A CDN server close to users that stores cached copies |
| **Cache hit** | The edge already has the file and serves it instantly |
| **Cache miss** | The edge doesn't have it, so it fetches from the origin and then caches it |
| **TTL** | How long a file stays cached before it is refreshed |
| **Invalidation** | Manually telling the CDN to delete cached files so new ones are fetched |
| **Distribution** | The CloudFront configuration that defines your CDN |
| **OAC** | Origin Access Control: lets only CloudFront read your private S3 bucket |

---

## When do we use a CDN?

Use a CDN when you:

- Have users in **different regions/countries** and want low latency
- Serve **static content**: HTML, CSS, JS, images, videos, fonts, downloads
- Want **faster page load times** and better SEO / user experience
- Expect **traffic spikes** and want to reduce load on your origin server
- Want **free/cheap HTTPS** and basic protection against DDoS (AWS Shield Standard is included)
- Want to **lower costs**, since fewer requests hit your origin and data transfer from CloudFront is cheaper than from S3

You might not need a CDN when your app is tiny, has users in only one location, or serves only highly personalised, non-cacheable content.

---

## Architecture

```
                    ┌────────────────────────────┐
                    │          Browser           │
                    └─────────────┬──────────────┘
                                  │  HTTPS
                                  ▼
                    ┌────────────────────────────┐
                    │   CloudFront Edge Location │   ← cached copy (cache hit)
                    └─────────────┬──────────────┘
                                  │  only on cache miss (via OAC)
                                  ▼
                    ┌────────────────────────────┐
                    │   S3 Bucket (PRIVATE)      │   ← origin: index.html, css, js...
                    └────────────────────────────┘
```

**AWS services used:** Amazon S3, Amazon CloudFront, AWS IAM, AWS CLI.

---

## Prerequisites

- An AWS account
- [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html) installed
- An IAM user with permissions for S3 and CloudFront
- A simple static website (at least an `index.html`)

Configure the CLI:

```bash
aws configure
# AWS Access Key ID:     <your-access-key>
# AWS Secret Access Key: <your-secret-key>
# Default region name:   ap-south-1
# Default output format: json
```

Verify:

```bash
aws sts get-caller-identity
```

---

## Project Structure

```
cdn-project/
├── website/
│   ├── index.html
│   ├── style.css
│   └── script.js
├── oac.json
├── distribution-config.json
├── bucket-policy.json
└── README.md
```

---

## Step-by-Step Implementation

> Replace the placeholders everywhere:
> - `my-cdn-demo-bucket-12345` → your **globally unique** bucket name
> - `ap-south-1` → your region
> - `<ACCOUNT_ID>`, `<OAC_ID>`, `<DISTRIBUTION_ID>` → values you get along the way

### Step 1: Create the S3 bucket (the origin)

```bash
aws s3api create-bucket \
  --bucket my-cdn-demo-bucket-12345 \
  --region ap-south-1 \
  --create-bucket-configuration LocationConstraint=ap-south-1
```

> For `us-east-1`, remove the `--create-bucket-configuration` line.

### Step 2: Keep the bucket private (Block Public Access)

The bucket stays **private**. Only CloudFront will be allowed to read it.

```bash
aws s3api put-public-access-block \
  --bucket my-cdn-demo-bucket-12345 \
  --public-access-block-configuration \
  "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true"
```

### Step 3: Upload website files to S3

```bash
aws s3 sync ./website s3://my-cdn-demo-bucket-12345
```

Check that the files are there:

```bash
aws s3 ls s3://my-cdn-demo-bucket-12345
```

### Step 4: Create an Origin Access Control (OAC)

Create `oac.json`:

```json
{
  "Name": "cdn-demo-oac",
  "Description": "OAC for S3 CDN demo",
  "SigningProtocol": "sigv4",
  "SigningBehavior": "always",
  "OriginAccessControlOriginType": "s3"
}
```

Run:

```bash
aws cloudfront create-origin-access-control \
  --origin-access-control-config file://oac.json
```

 Copy the `Id` from the output. This is your `<OAC_ID>`.

### Step 5: Create the CloudFront distribution

Create `distribution-config.json`:

```json
{
  "CallerReference": "cdn-demo-001",
  "Comment": "CDN demo - S3 static website",
  "Enabled": true,
  "DefaultRootObject": "index.html",
  "PriceClass": "PriceClass_All",
  "Origins": {
    "Quantity": 1,
    "Items": [
      {
        "Id": "s3-origin",
        "DomainName": "my-cdn-demo-bucket-12345.s3.ap-south-1.amazonaws.com",
        "OriginAccessControlId": "<OAC_ID>",
        "S3OriginConfig": {
          "OriginAccessIdentity": ""
        }
      }
    ]
  },
  "DefaultCacheBehavior": {
    "TargetOriginId": "s3-origin",
    "ViewerProtocolPolicy": "redirect-to-https",
    "AllowedMethods": {
      "Quantity": 2,
      "Items": ["GET", "HEAD"]
    },
    "Compress": true,
    "CachePolicyId": "658327ea-f89d-4fab-a63d-7e88639e58f6"
  }
}
```

> `658327ea-f89d-4fab-a63d-7e88639e58f6` is AWS's managed **CachingOptimized** cache policy.

Run:

```bash
aws cloudfront create-distribution \
  --distribution-config file://distribution-config.json
```

 From the output, note:
- `Id` → your `<DISTRIBUTION_ID>`
- `DomainName` → e.g. `d1234abcd.cloudfront.net`

### Step 6: Allow only CloudFront to read the bucket (Bucket Policy)

Create `bucket-policy.json`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowCloudFrontServicePrincipalReadOnly",
      "Effect": "Allow",
      "Principal": {
        "Service": "cloudfront.amazonaws.com"
      },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::my-cdn-demo-bucket-12345/*",
      "Condition": {
        "StringEquals": {
          "AWS:SourceArn": "arn:aws:cloudfront::<ACCOUNT_ID>:distribution/<DISTRIBUTION_ID>"
        }
      }
    }
  ]
}
```

Apply it:

```bash
aws s3api put-bucket-policy \
  --bucket my-cdn-demo-bucket-12345 \
  --policy file://bucket-policy.json
```

### Step 7: Wait for deployment

```bash
aws cloudfront get-distribution \
  --id <DISTRIBUTION_ID> \
  --query "Distribution.Status"
```

Wait until it says `"Deployed"` (usually 5–15 minutes). Or let the CLI wait for you:

```bash
aws cloudfront wait distribution-deployed --id <DISTRIBUTION_ID>
```

### Step 8: Open your website

```
https://<your-distribution-domain>.cloudfront.net
```

---

## Testing the CDN (Cache Hit vs Miss)

```bash
curl -I https://<your-distribution-domain>.cloudfront.net
```

Look at the response headers:

```
X-Cache: Miss from cloudfront     ← first request (fetched from S3)
```

Run the same command again:

```
X-Cache: Hit from cloudfront      ← served from the edge cache
Age: 12                           ← seconds the object has been cached
```

Also confirm the S3 bucket is **not** directly accessible (should return `403 AccessDenied`):

```bash
curl -I https://my-cdn-demo-bucket-12345.s3.ap-south-1.amazonaws.com/index.html
```

---

## Updating the website (Cache Invalidation)

After changing files, upload them again:

```bash
aws s3 sync ./website s3://my-cdn-demo-bucket-12345 --delete
```

CloudFront may still serve the old cached copy, so invalidate it:

```bash
aws cloudfront create-invalidation \
  --distribution-id <DISTRIBUTION_ID> \
  --paths "/*"
```

Check the status:

```bash
aws cloudfront list-invalidations --distribution-id <DISTRIBUTION_ID>
```

> The first 1,000 invalidation paths per month are free. A better long-term practice is to use versioned file names such as `style.v2.css`.

---

## Cleanup (to avoid charges)

**1. Disable the distribution.** Get the config and ETag:

```bash
aws cloudfront get-distribution-config --id <DISTRIBUTION_ID> > dist.json
```

In `dist.json`, set `"Enabled": false`, then keep only the `DistributionConfig` part in a file (e.g. `dist-disabled.json`) and run:

```bash
aws cloudfront update-distribution \
  --id <DISTRIBUTION_ID> \
  --if-match <ETAG> \
  --distribution-config file://dist-disabled.json
```

**2. Wait until deployed, then delete the distribution:**

```bash
aws cloudfront wait distribution-deployed --id <DISTRIBUTION_ID>

aws cloudfront delete-distribution \
  --id <DISTRIBUTION_ID> \
  --if-match <NEW_ETAG>
```

**3. Delete the OAC:**

```bash
aws cloudfront delete-origin-access-control --id <OAC_ID> --if-match <OAC_ETAG>
```

**4. Empty and delete the bucket:**

```bash
aws s3 rm s3://my-cdn-demo-bucket-12345 --recursive
aws s3api delete-bucket --bucket my-cdn-demo-bucket-12345 --region ap-south-1
```

---

## Troubleshooting

| Problem | Likely cause / fix |
|---------|--------------------|
| `403 AccessDenied` from CloudFront | Bucket policy missing or has the wrong distribution ARN / account ID |
| Old content still showing | Cache not refreshed, so run an invalidation |
| Root URL not loading `index.html` | Set `DefaultRootObject` to `index.html` |
| `BucketAlreadyExists` | Bucket names are global, so choose a different name |
| Changes not visible immediately | Wait for the distribution status to be `Deployed` |
| `404` on sub-pages (SPA apps) | Add custom error responses mapping 403/404 to `/index.html` |

---

## Cost Notes

- CloudFront has a **free tier** (1 TB data transfer out and 10M requests per month, always free at the time of writing; check current AWS pricing).
- S3 storage for a small site costs only a few cents per month.
- Always clean up resources you no longer need.

---

## What I Learned

- How a CDN reduces latency by caching content at edge locations
- How to host static content securely on a **private** S3 bucket
- How to connect CloudFront to S3 using **Origin Access Control (OAC)**
- How cache hits and misses work, and how to verify them with `curl`
- How to invalidate the cache after updates
- How to automate everything with the **AWS CLI**

---

## Future Improvements

- [ ] Add a custom domain with **Route 53**
- [ ] Add a free SSL certificate using **AWS Certificate Manager (ACM)**
- [ ] Add **AWS WAF** for extra security
- [ ] Automate deployment with **GitHub Actions** (S3 sync + invalidation)
- [ ] Define the infrastructure using **Terraform / CloudFormation**

---

## License

This project is licensed under the MIT License. Feel free to use and modify it.

---

If you found this helpful, give the repo a star!
