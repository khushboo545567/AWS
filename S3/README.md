# E-commerce Product Management with AWS S3 and CloudFront CDN

A full-stack project showing secure, scalable image uploads using **presigned URLs** and **CDN delivery**.

> **Stack:** Next.js, TypeScript, Tailwind CSS, Node.js, Express, MongoDB, AWS S3, AWS IAM, AWS CloudFront

---

## Overview

I built an e-commerce product management application where an admin can create products with a name, description, price, SKU, stock, category, tags and multiple product images.

The main goal was to learn how production systems handle file uploads. Instead of storing images in the database or passing them through the server, the application uploads images **directly from the browser to Amazon S3** and serves them to customers through **Amazon CloudFront (CDN)**. The database stores only the image URL.

### Key highlights

- Direct browser-to-S3 uploads using **presigned URLs** (AWS credentials never reach the browser)
- Two upload strategies implemented and compared: **upload on submit** and **upload on select**
- **Private S3 bucket**, with images delivered only through CloudFront (no public bucket access)
- Dedicated **IAM user** with least-privilege permissions acting on behalf of the server
- Per-image upload status, retry on failure and submit protection while uploads are running
- Server-side validation of allowed image types

### Screenshots

![Create product page](docs/images/uploading-img.jpeg)
![Product list](docs/images/productlist-displayimg.jpeg)

---

## Tech Stack

| Layer          | Technology                                            | Purpose                                          |
| -------------- | ----------------------------------------------------- | ------------------------------------------------ |
| Frontend       | Next.js (App Router), React, TypeScript               | Product creation form and product listing        |
| Styling        | Tailwind CSS                                          | Responsive dark-theme UI                         |
| Backend        | Node.js, Express                                      | REST API and presigned URL generation            |
| Database       | MongoDB with Mongoose                                 | Product data and image URLs                      |
| Storage        | AWS S3 (`ap-southeast-2`)                             | Image file storage                               |
| Access control | AWS IAM                                               | Dedicated user and access key used by the server |
| Delivery       | AWS CloudFront                                        | CDN for fast, secure image delivery              |
| AWS SDK        | `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` | Presigned URL generation                         |
| Utilities      | `uuid`                                                | Unique, collision-free file names                |

---

## System Architecture

![Architecture diagram](docs/images/architecture.png)

**Why this design**

- **Security:** AWS access keys stay on the server. The browser only receives a short-lived, single-purpose upload link.
- **Performance:** large image files never pass through the API server.
- **Cost and scale:** the database stores short strings, not image data, and CloudFront caches images at edge locations worldwide.

---

## Image Upload: How It Works

### Step 1: Create the S3 bucket

I created an S3 bucket in `ap-southeast-2` and kept **Block all public access ON**. The bucket is private, so nobody can read files directly from S3.

![S3 bucket permissions](docs/images/s3permission.jpeg)

Because the browser uploads to S3 from a different domain, the bucket also needs its own **CORS rule** (this is separate from the `cors()` middleware in Express):

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedOrigins": ["http://localhost:3000"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

When the frontend is deployed, its domain is added to `AllowedOrigins`.

### Step 2: Create an IAM user for the server

The server needs permission to talk to S3, but I did not use my root account. I created a dedicated **IAM user** with a policy that allows only `s3:PutObject` on the `products/` folder of this bucket:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::<your-bucket-name>/products/*"
    }
  ]
}
```

![IAM user](docs/images/iam-user.png)
![IAM user policy](docs/images/iam-user-policy.png)

I then generated an **access key** for this user and stored it in the backend `.env` file (never committed to Git):

```env
S3_ACCESS_KEY_ID=<access-key-id>
S3_SECRET_ACCESS_KEY=<secret-access-key>
S3_BUCKET_NAME=<your-bucket-name>
```

The backend creates an `S3Client` with these credentials. In effect, the IAM user acts as an S3 **client on behalf of the server**: the server signs upload links using this identity, so the link can only do what this user is allowed to do (upload to `products/*`).

### Step 3: Presigned URL flow

1. The frontend sends the file's MIME type to `POST /get-presigned-url`.
2. The backend validates the type against an allow-list (`image/png`, `image/jpeg`, `image/webp`).
3. The backend generates a unique key such as `products/<uuid>.jpg` and signs a temporary `PUT` link (valid for 5 minutes) using the IAM user's credentials.
4. The backend returns the presigned URL, the key and the final image URL.
5. The browser uploads the file straight to S3 with `PUT`.
6. The frontend sends the product data, including the image URL and key, to `POST /api/products/create-products`.

The final image URL is known **before** the upload, because URLs follow a fixed pattern (`<domain>/<key>`) and the key is generated by the backend. S3 itself only replies `200 OK` after a `PUT`.

**Uploaded images stored in S3:**

![Images stored in the S3 bucket](docs/images/s3-objects.jpeg)

### Step 4: Two upload strategies compared

I implemented both approaches to understand the trade-offs.

**Approach A: upload when the form is submitted**

```
Select image -> local preview only
Submit form  -> upload all images to S3 -> create product
```

**Approach B: upload when the image is selected**

```
Select image -> upload to S3 immediately (background)
Submit form  -> create product with the URLs already available
```

| Criteria           | Approach A (on submit)                 | Approach B (on select)                                   |
| ------------------ | -------------------------------------- | -------------------------------------------------------- |
| Submit speed       | Slower, uploads happen after the click | Fast, images are already uploaded                        |
| User experience    | User waits at the end                  | Upload runs while the user fills the form                |
| Error handling     | One failure fails the whole submit     | Failed image shows its own retry button                  |
| Orphan files in S3 | None                                   | Possible if the user removes an image or leaves the page |
| Code complexity    | Simple                                 | Needs per-image state (uploading, done, error)           |

**Decision:** I moved to **Approach B** for the better user experience and because it is the common production pattern. Approach A is kept in the code as a commented reference. The orphan file trade-off will be handled with a delete endpoint using the stored S3 key.

---

## Image Delivery with CloudFront CDN

My first version made the S3 bucket public so images could be displayed. That works, but it exposes the bucket and the image URLs returned `403` until a public read policy was added. I replaced it with a CDN-based setup:

|                    | Public bucket (first version) | CloudFront with private bucket (final)           |
| ------------------ | ----------------------------- | ------------------------------------------------ |
| Bucket access      | Public read policy            | **Private**, Block Public Access ON              |
| Who can read files | Anyone with the S3 URL        | Only CloudFront, via Origin Access Control (OAC) |
| Speed              | Served from one region        | Cached at edge locations                         |
| Security           | Bucket exposed                | Bucket never exposed                             |
| URL stored in DB   | S3 URL                        | CloudFront URL                                   |

### Setup

1. **Create a CloudFront distribution** with the S3 bucket as the origin.
2. **Enable Origin Access Control (OAC)** so CloudFront signs its requests to S3.
3. **Update the bucket policy** (CloudFront shows a ready-made policy after the distribution is created) so only this distribution can read objects:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowCloudFrontRead",
      "Effect": "Allow",
      "Principal": { "Service": "cloudfront.amazonaws.com" },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::<your-bucket-name>/*",
      "Condition": {
        "StringEquals": {
          "AWS:SourceArn": "arn:aws:cloudfront::<account-id>:distribution/<distribution-id>"
        }
      }
    }
  ]
}
```

4. **Return the CDN URL from the backend.** The `fileUrl` is built from the CloudFront domain instead of the S3 domain, and that is what gets stored in MongoDB:

```env
CLOUDFRONT_DOMAIN=<xxxx.cloudfront.net>
```

```js
fileUrl: `https://${process.env.CLOUDFRONT_DOMAIN}/${key}`;
```

Uploads still go directly to S3 through presigned URLs. Only reads go through CloudFront.

---

## API Reference

| Method | Endpoint                        | Description                                                  |
| ------ | ------------------------------- | ------------------------------------------------------------ |
| POST   | `/get-presigned-url`            | Returns a presigned upload URL, the S3 key and the image URL |
| POST   | `/api/products/create-products` | Creates a product                                            |
| GET    | `/api/products/get-products`    | Returns all products, newest first                           |

**Presigned URL request and response**

```json
// Request
{ "fileName": "shoe.jpg", "mimeType": "image/jpeg" }

// Response
{
  "url": "https://<bucket>.s3.ap-southeast-2.amazonaws.com/products/<uuid>.jpg?X-Amz-Signature=...",
  "key": "products/<uuid>.jpg",
  "fileUrl": "https://<cloudfront-domain>/products/<uuid>.jpg"
}
```

---

## Security Considerations

- AWS credentials live in environment variables on the server only, and `.env` is never committed.
- A **dedicated IAM user** with least privilege (`s3:PutObject` on `products/*` only) is used instead of root credentials.
- Presigned URLs expire after 5 minutes and are valid for one object path and one content type.
- The server decides the file extension and rejects anything other than PNG, JPG and WEBP.
- File names are generated with UUIDs, so users cannot overwrite existing files.
- The S3 bucket is private, and CloudFront is the only reader.
- S3 CORS allows only the application's origin.

---

## Challenges and How I Solved Them

| Problem                                 | Cause                                                                     | Solution                                                                    |
| --------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| CORS error when uploading               | S3 needs its own CORS rule, separate from the Express `cors()` middleware | Added a CORS configuration on the bucket allowing `PUT` from the app origin |
| `403 SignatureDoesNotMatch`             | `Content-Type` on the upload differed from the signed one                 | Signed the content type and sent the same header from the browser           |
| Image URL returned `403`                | Block Public Access was off but no read policy existed                    | Moved to a private bucket with CloudFront and OAC                           |
| Wrong file keys (`photo.png.image/png`) | MIME type was used directly as the extension                              | Mapped MIME types to extensions on the server                               |
| Orphan files from upload-on-select      | Files stay in S3 when an image is removed                                 | Stored the S3 key so the file can be deleted later                          |

---

## What I Learned

- How presigned URLs let the browser upload to S3 without exposing credentials
- How IAM users and least-privilege policies let a server act safely on behalf of an application
- Why S3 CORS is separate from API CORS
- Trade-offs between upload-on-select and upload-on-submit, and handling per-item upload state in React
- How CloudFront with Origin Access Control keeps a bucket private while serving files globally
- Why databases should store file references instead of file data

---

> [!NOTE]
> **About the AWS screenshots:** The screenshots in this repository show real AWS console pages, including access keys and resource IDs, which I left unblurred on purpose to show the actual setup. All the AWS resources shown here (S3 bucket, IAM user and access keys, CloudFront distribution) were **deleted after the project was completed**, so these credentials are no longer valid and cannot be used.
