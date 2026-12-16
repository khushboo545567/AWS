# AWS API Gateway Practice

Hands-on practice of **Amazon API Gateway**: a fully managed AWS service that acts as a **front door (reverse proxy)** for your APIs. Clients call API Gateway, and API Gateway forwards the request to a backend (Lambda, an HTTP endpoint, another AWS service, or later EC2).

## Purpose

What the gateway does:

- **Receives** every client request at one public URL, so clients never talk to the backend directly
- **Routes** each request to the right backend based on path and method (`GET /posts`, `POST /orders`)
- **Secures** the API using IAM, Cognito, Lambda authorizers or API keys
- **Controls traffic** with throttling, rate limits and usage plans
- **Transforms** requests and responses when the backend format differs from what the client expects
- **Manages versions** with stages (`dev`, `test`, `prod`), plus caching, logging and monitoring

Purpose of this practice:

- Learn how to create and expose an API without managing any server
- Understand the API types and integration types AWS offers
- Learn the deployment flow: **create API → create method → test → deploy → stage → invoke**
- Build a base for later labs (API Gateway + Lambda, EC2, VPC Link, Load Balancer)

---

## Types of APIs in AWS API Gateway

| Type              | Protocol   | Best for                 | Notes                                                                                             |
| ----------------- | ---------- | ------------------------ | ------------------------------------------------------------------------------------------------- |
| **REST API**      | HTTP/HTTPS | Full-featured APIs       | API keys, usage plans, request validation, caching, WAF, private APIs. Most features, higher cost |
| **HTTP API**      | HTTP/HTTPS | Simple, low-latency APIs | Cheaper (up to ~70%) and faster, JWT auth built in, fewer features                                |
| **WebSocket API** | WebSocket  | Real-time two-way apps   | Chat apps, live dashboards, notifications. Uses `$connect`, `$disconnect`, `$default` routes      |

> This practice uses a **REST API** (named `restapi-gateway`).

---

## Integration types (backend options)

When creating a method, you choose what API Gateway should call:

| Integration type    | What it does                                                                |
| ------------------- | --------------------------------------------------------------------------- |
| **HTTP**            | Forwards the request to any public HTTP endpoint (used in this practice)    |
| **Lambda function** | Triggers an AWS Lambda function (serverless)                                |
| **AWS service**     | Calls another AWS service directly (S3, DynamoDB, SQS, SNS, etc.)           |
| **Mock**            | Returns a fixed response without any backend, useful for testing            |
| **VPC link**        | Reaches private resources in a VPC (EC2, ALB/NLB), planned for a future lab |

**Chosen here:** `HTTP` integration pointing to a public dummy API.

---

## Fields in the "Create method" screen

| Field                           | Meaning                                                                                                                 |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **HTTP method**                 | Method the integration uses to call the backend (`GET`, `POST`, `PUT`, `DELETE`...). Here: `GET`                        |
| **Endpoint URL**                | The backend URL API Gateway forwards to. Here: `https://jsonplaceholder.typicode.com/posts`                             |
| **Content handling**            | How the request/response body is treated. `Passthrough` sends the body as-is without conversion                         |
| **Integration timeout**         | Maximum time API Gateway waits for the backend. Default/max `29000` ms (29 seconds). Can be set from 50 ms to 29,000 ms |
| **Method request settings**     | Auth type (None/IAM/Cognito/Lambda authorizer), API key requirement, request validator                                  |
| **URL query string parameters** | Define query params (e.g. `?id=1`) that clients can send and pass to the backend                                        |
| **HTTP request headers**        | Define headers (e.g. `Authorization`, `Content-Type`) to accept or pass to the backend                                  |
| **Request body**                | Define the body model/schema for `POST`/`PUT` requests                                                                  |

Also on this screen (above the visible part): **HTTP proxy integration**. When enabled, API Gateway passes the full request to the backend and returns the full response without mapping.

---

## Steps performed

### Step 1: Create the API

First, I opened the **API Gateway** service in the AWS Console (region `ap-southeast-2`) and clicked **Create API**. The console shows the API types to choose from.

### Step 2: Choose the API type

I chose **REST API** and clicked **Build**.

**What happens when I choose REST API:**

- It creates an empty API. I then add resources (paths) and methods (`GET`, `POST`...) myself.
- It gives the full feature set: API keys, usage plans, request validation, request/response mapping, caching, WAF and resource policies.
- It needs an explicit **deployment to a stage** before anything is reachable.

**What happens with the other options:**

- **HTTP API**: I would define _routes_ and _integrations_ instead of resources and methods. It is simpler, cheaper and faster, has built-in JWT authorizers and can auto-deploy, but it has fewer features (no API keys/usage plans, no caching, no request validation).
- **WebSocket API**: I would get a persistent two-way connection. Instead of paths, it uses routes like `$connect`, `$disconnect` and `$default`, plus a route selection expression to pick a route from the message content. The backend can push messages to connected clients. It is used for chat and live updates, not normal request/response APIs.
- **REST API Private**: same as REST API, but it is reachable only from inside a VPC through an interface VPC endpoint, not from the public internet.

### Step 3: Set the API details

I gave the API the name `restapi-gateway`, a short description, and selected the endpoint type.

**What the endpoint type options mean:**

- **Regional**: the API is served from the chosen region (here `ap-southeast-2`). Good when clients are in or near that region.
- **Edge-optimized**: requests enter through the CloudFront edge network, which helps clients spread across the world.
- **Private**: reachable only from a VPC.

**Other ways to create an API (instead of "New API"):** _Clone_ copies an existing API, _Import_ creates an API from an OpenAPI/Swagger file, and _Example API_ creates a sample pet-store API.

### Step 4: Create the method

On the root resource (`/`) I clicked **Create method** and selected `GET`. Then I selected the integration type.

**What happens when I choose HTTP (used here):**

- API Gateway forwards the request to a public URL. I enter the **Endpoint URL** `https://jsonplaceholder.typicode.com/posts`, the **HTTP method** `GET`, **Content handling** `Passthrough`, and **Integration timeout** `29000` ms.
- No code or server is needed on my side.

**What happens with the other integration types:**

- **Lambda function**: I pick a function and region, and API Gateway invokes it and returns its result. It asks to add permission so API Gateway can invoke the function. This is the standard serverless setup.
- **AWS service**: API Gateway calls an AWS API directly (for example, put an item in DynamoDB or a message in SQS). It needs an IAM execution role with permission for that action.
- **Mock**: no backend is called, and API Gateway returns a response I define. Useful to test before the backend exists.
- **VPC link**: API Gateway reaches a private backend (EC2 or containers behind an NLB/ALB) inside a VPC. This is for the future EC2 lab.

I also checked the other sections on the screen (Method request settings, URL query string parameters, HTTP request headers, Request body) and left them at their defaults for this simple test.

📸 **Screenshot: api created**

![Deploy API](apigateway/docs/images/apicreated.jpeg)

### Step 5: Test the method

I opened the **Test** tab and clicked **Test**. The console showed the response status `200`, the JSON body from the dummy API, the latency and the execution logs. This confirms the integration works **before** deploying.

### Step 6: Deploy the API and create a stage

Next, I clicked **Deploy API**. I selected **New stage** and entered the stage name `dev-practice`.

**What happens when I deploy:**

- API Gateway takes a snapshot of my current configuration (a _deployment_) and attaches it to the stage.
- The stage gets its own public **Invoke URL**.
- Without deploying, the API exists but is not live, and calling it returns an error.

<br>

📸 **Screenshot: Deploy API dialog (stage creation)**

![Deploy API](apigateway/docs/images/deploy.jpeg)

### Step 7: Get the Invoke URL

I opened the **Stages** page, selected `dev-practice`, and copied the **Invoke URL**.

### Step 8: Call the API

I pasted the Invoke URL in the browser. API Gateway forwarded the request to the dummy API and returned its JSON (see the Testing section below).

> **Note:** If I change anything later (method, integration, settings), I must **deploy again** to the stage for the change to go live. If I call a path that does not exist, API Gateway returns `{"message":"Missing Authentication Token"}`.

---

## Deployment and stages

- **Deployment**: a snapshot of your API configuration. Changes are **not live** until you deploy.
- **Stage**: a named environment of a deployment (`dev`, `test`, `prod`). Each stage has its own Invoke URL, logging, throttling, caching and stage variables.
- Whenever you change resources or methods, **redeploy** to a stage to make them live.

---

## Testing

**Invoke URL used in this practice:**

```
https://u35z7qkp44.execute-api.ap-southeast-2.amazonaws.com/dev-practice
```

**Result:** a JSON array of posts, each with `userId`, `id`, `title` and `body`. This confirms API Gateway forwarded the request to the dummy API and returned its response.

<br>

📸 **Screenshot: Browser output of the invoke URL**

![Browser output](apigateway/docs/images/url-browser.jpeg)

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
