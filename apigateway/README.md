# AWS API Gateway Practice

## What is this?

Hands-on practice of **Amazon API Gateway**: a fully managed AWS service that acts as a **front door (reverse proxy)** for your APIs. Clients call API Gateway, and API Gateway forwards the request to a backend (Lambda, an HTTP endpoint, another AWS service, or later EC2).

## Purpose

- Learn how to create and expose an API without managing servers
- Understand integration types (HTTP, Lambda, AWS service)
- Learn the deployment flow: **create API → create method → deploy → stage**
- Build a base for later labs (API Gateway + EC2 / VPC Link / Load Balancer)

---

## Types of APIs in AWS API Gateway

| Type | Protocol | Best for | Notes |
|---|---|---|---|
| **REST API** | HTTP/HTTPS | Full-featured APIs | API keys, usage plans, request validation, caching, WAF, private APIs. Most features, higher cost |
| **HTTP API** | HTTP/HTTPS | Simple, low-latency APIs | Cheaper (up to ~70%) and faster, JWT auth built in, fewer features |
| **WebSocket API** | WebSocket | Real-time two-way apps | Chat apps, live dashboards, notifications. Uses `$connect`, `$disconnect`, `$default` routes |

> This practice uses a **REST API** (named `restapi-gateway`).

📸 **Screenshot: API type selection page**

![API type selection](images/01-api-type-selection.png)

---

## Integration types (backend options)

When creating a method, you choose what API Gateway should call:

| Integration type | What it does |
|---|---|
| **HTTP** | Forwards the request to any public HTTP endpoint (used in this practice) |
| **Lambda function** | Triggers an AWS Lambda function (serverless) |
| **AWS service** | Calls another AWS service directly (S3, DynamoDB, SQS, SNS, etc.) |
| **Mock** | Returns a fixed response without any backend, useful for testing |
| **VPC link** | Reaches private resources in a VPC (EC2, ALB/NLB), planned for a future lab |

**Chosen here:** `HTTP` integration pointing to a public dummy API.

📸 **Screenshot: Create REST API page**

![Create REST API](images/02-create-rest-api.png)

---

## Fields in the "Create method" screen

| Field | Meaning |
|---|---|
| **HTTP method** | Method the integration uses to call the backend (`GET`, `POST`, `PUT`, `DELETE`...). Here: `GET` |
| **Endpoint URL** | The backend URL API Gateway forwards to. Here: `https://jsonplaceholder.typicode.com/posts` |
| **Content handling** | How the request/response body is treated. `Passthrough` sends the body as-is without conversion |
| **Integration timeout** | Maximum time API Gateway waits for the backend. Default/max `29000` ms (29 seconds). Can be set from 50 ms to 29,000 ms |
| **Method request settings** | Auth type (None/IAM/Cognito/Lambda authorizer), API key requirement, request validator |
| **URL query string parameters** | Define query params (e.g. `?id=1`) that clients can send and pass to the backend |
| **HTTP request headers** | Define headers (e.g. `Authorization`, `Content-Type`) to accept or pass to the backend |
| **Request body** | Define the body model/schema for `POST`/`PUT` requests |

Also on this screen (above the visible part): **HTTP proxy integration**. When enabled, API Gateway passes the full request to the backend and returns the full response without mapping.

📸 **Screenshot: Create method (integration settings)**

![Create method](images/03-create-method.png)

---

## Steps performed

1. **Create API**: choose *REST API* → name it `restapi-gateway`
2. **Create method** on the root resource (`/`): `GET` → integration type `HTTP` → Endpoint URL `https://jsonplaceholder.typicode.com/posts`
3. **Test** the method from the console's *Test* tab
4. **Deploy API** → create a new **stage** named `dev-practice`
5. **Call the Invoke URL** from the browser or `curl`

📸 **Screenshot: Method execution / Test tab**

![Method test](images/04-method-test.png)

---

## Deployment and stages

- **Deployment**: a snapshot of your API configuration. Changes are **not live** until you deploy.
- **Stage**: a named environment of a deployment (`dev`, `test`, `prod`). Each stage has its own Invoke URL, logging, throttling, caching and stage variables.
- Whenever you change resources or methods, **redeploy** to a stage to make them live.

📸 **Screenshot: Deploy API dialog (stage creation)**

![Deploy API](images/05-deploy-api.png)

📸 **Screenshot: Stage details with Invoke URL**

![Stage invoke URL](images/06-stage-invoke-url.png)

---

## Testing

**Invoke URL format:**

```
https://<api-id>.execute-api.<region>.amazonaws.com/<stage>
```

**Invoke URL used in this practice:**

```
https://u35z7qkp44.execute-api.ap-southeast-2.amazonaws.com/dev-practice
```

**Test with curl:**

```bash
curl https://u35z7qkp44.execute-api.ap-southeast-2.amazonaws.com/dev-practice
```

**Result:** a JSON array of posts, each with `userId`, `id`, `title` and `body`. This confirms API Gateway forwarded the request to the dummy API and returned its response.

📸 **Screenshot: Browser output of the invoke URL**

![Browser output](images/07-browser-output.png)

---

## Request flow

```
Browser / Client
      │
      ▼
API Gateway (REST API, stage: dev-practice)
      │  HTTP integration (GET)
      ▼
jsonplaceholder.typicode.com/posts
      │
      ▼
JSON response → API Gateway → Client
```

---

## Folder structure

```
.
├── README.md
└── images/
    ├── 01-api-type-selection.png
    ├── 02-create-rest-api.png
    ├── 03-create-method.png
    ├── 04-method-test.png
    ├── 05-deploy-api.png
    ├── 06-stage-invoke-url.png
    └── 07-browser-output.png
```

> Save your screenshots in the `images/` folder with these exact names so the placeholders show up.

---

## Roadmap (future practice)

- [x] REST API with HTTP integration
- [ ] REST API + Lambda integration
- [ ] API Gateway + AWS service integration (DynamoDB / S3)
- [ ] API Gateway + **EC2** (via public endpoint)
- [ ] API Gateway + **VPC Link + NLB/ALB** → private EC2
- [ ] Authentication (API keys, Cognito, Lambda authorizer)
- [ ] Throttling, usage plans, caching, logging
- [ ] WebSocket API

---

## Cleanup

To avoid unexpected charges, delete the API (and any Lambda/EC2/load balancer created in later labs) after practice.
