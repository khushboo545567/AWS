**Deployed a full-stack Node.js application on serverless AWS ECS Fargate, with container images stored in Amazon ECR and logging integrated through CloudWatch, using the required IAM roles and configuration.**

A beginner-friendly, hands-on project where I containerized a full-stack Todo app with **Docker**, stored the images in **Amazon ECR**, and ran them on **Amazon ECS (Fargate)**, with logs in **CloudWatch**.

> **Note:** Values like `<ACCOUNT_ID>`, `<REGION>`, `<EC2_PUBLIC_IP>` and `<BACKEND_ECS_IP>` are placeholders. Replace them with your own. Never commit passwords or connection strings to GitHub.

---

## Table of contents

1. [Why this project?](#1-why-this-project)
2. [Key concepts](#2-key-concepts)
3. [Architecture](#3-architecture)
4. [Project structure](#4-project-structure)
5. [Prerequisites](#5-prerequisites)
6. [Step 1: Dockerize the apps](#step-1-dockerize-the-apps)
7. [Step 2: Launch and prepare the EC2 build server](#step-2-launch-and-prepare-the-ec2-build-server)
8. [Step 3: Build and test the images on EC2](#step-3-build-and-test-the-images-on-ec2)
9. [Step 4: IAM role and AWS CLI](#step-4-iam-role-and-aws-cli)
10. [Step 5: Create ECR repositories and push the images](#step-5-create-ecr-repositories-and-push-the-images)
11. [Step 6: Create the ECS cluster](#step-6-create-the-ecs-cluster)
12. [Step 7: Deploy the backend on ECS](#step-7-deploy-the-backend-on-ecs)
13. [Step 8: Rebuild and deploy the frontend on ECS](#step-8-rebuild-and-deploy-the-frontend-on-ecs)
14. [Step 9: Monitor with CloudWatch](#step-9-monitor-with-cloudwatch)
15. [Troubleshooting](#troubleshooting)
16. [Cleanup (avoid AWS charges)](#cleanup-avoid-aws-charges)
17. [What I learned](#what-i-learned)
18. [Next steps](#next-steps)

---

## 1. Why this project?

Running `npm start` on your laptop is easy. Running an app **reliably in the cloud** is harder:

- "It works on my machine" problems: different Node versions, missing packages, different operating systems.
- Servers that you must set up, patch and restart yourself.
- No standard way to ship the exact same app from your laptop to production.

**Containers** solve the first problem by packaging the app together with everything it needs. **AWS ECR and ECS** solve the second: ECR stores your container images, and ECS runs them for you without you managing servers.

The goal of this project is to learn that whole path by doing it by hand:

```
Code on GitHub -> Docker image -> ECR (storage) -> ECS (running) -> CloudWatch (logs)
```

This is the foundation of most real-world container deployments on AWS.

---

## 2. Key concepts

### Docker

A tool that packages an app and everything it needs (runtime, libraries, config) into an **image**. A running copy of an image is a **container**.

- **Dockerfile:** the recipe that describes how to build the image.
- **Image:** the packaged, read-only app.
- **Container:** a running instance of an image.
- **Dockerizing an app:** writing a Dockerfile and building an image from it.

### Amazon ECR (Elastic Container Registry)

A private storage place on AWS for Docker images. Think of it as **"Docker Hub, but inside your AWS account."**

- **Purpose:** keep your built images safe and version-tagged, so other AWS services (like ECS) can pull them.
- **Repository:** one place that holds the versions of one image (e.g. `todo-backend`).
- **Tag:** a label for an image version (e.g. `latest`).

### Amazon ECS (Elastic Container Service)

AWS's service for **running and managing containers**. You tell it which image to run and how much CPU and memory it gets, and ECS starts and tracks the containers.

| ECS term            | Meaning                                                                                                        |
| ------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Cluster**         | A logical group where your containers run                                                                      |
| **Task definition** | The recipe for a task: which image, ports, CPU/memory, environment variables, logging                          |
| **Task**            | One running copy of a task definition                                                                          |
| **Service**         | Keeps a chosen number of tasks running and restarts them if they fail (I ran standalone tasks in this project) |

### Fargate vs EC2 launch type

| Launch type | Who manages the servers                                                        |
| ----------- | ------------------------------------------------------------------------------ |
| **EC2**     | You manage the servers the containers run on                                   |
| **Fargate** | AWS manages the servers; you only provide the container (used in this project) |

> In this project **EC2 is used only as a build machine** (to run `docker build` and `docker push`). The app itself runs on **ECS Fargate**.

### IAM (Identity and Access Management)

Controls who can do what in AWS. Two roles were needed:

| Role                   | Used by                       | Purpose                                                            |
| ---------------------- | ----------------------------- | ------------------------------------------------------------------ |
| `ec2-ecr-push-role`    | The EC2 build server          | Allows pushing images to ECR                                       |
| `ecsTaskExecutionRole` | ECS (the task execution role) | Allows ECS to pull the image from ECR and write logs to CloudWatch |

No **task role** was needed, because the backend only talks to MongoDB Atlas (outside AWS) and never calls AWS services.

### Amazon CloudWatch

AWS's monitoring service. Here it stores the **logs** printed by the containers and basic **metrics** (CPU/memory).

---

## 3. Architecture

<br>

![Architecture diagram](docs/images/architecture.png)

---

## 4. Project structure

```
ECS-ECR/
|-- backend/                 # Express + Mongoose API (port 5000)
|   |-- Dockerfile
|   |-- .dockerignore
|   |-- package.json
|   '-- src/
|       |-- server.js
|       |-- models/todo.js
|       '-- routes/todoRoutes.js
'-- frontend/                # Next.js app (port 3000)
    |-- Dockerfile
    |-- .dockerignore
    |-- package.json
    '-- app/
```

- The backend needs the environment variable `MONGO_URI`.
- The frontend reads `NEXT_PUBLIC_API_URL` to find the backend. This value is **baked in at build time**.

---

## 5. Prerequisites

- An AWS account (use the region of your choice; I used `ap-southeast-2`)
- A GitHub account with the code pushed
- A MongoDB database and its connection string (I used a free MongoDB Atlas cluster; its Network Access must allow the app, see Troubleshooting)
- Basic terminal knowledge

---

## Step 1: Dockerize the apps

Each app gets its own `Dockerfile` and `.dockerignore` in its own folder. The `.dockerignore` file must be named **with the leading dot**.

### `backend/Dockerfile`

```dockerfile
# Start from a small official Node image
FROM node:20-alpine

# Folder inside the container where the app lives
WORKDIR /app

# Copy package files first so Docker can cache npm install
COPY package*.json ./

# Install only production dependencies
RUN npm install --omit=dev

# Copy the rest of the backend code
COPY . .

# Document the port the app listens on
EXPOSE 5000

# Command that runs when the container starts
CMD ["npm", "start"]
```

### `backend/.dockerignore`

```
node_modules
.env
npm-debug.log
```

### `frontend/Dockerfile`

```dockerfile
FROM node:20-alpine
WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

# NEXT_PUBLIC_ variables are baked in at build time
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

RUN npm run build

EXPOSE 3000
CMD ["npm", "start"]
```

### `frontend/.dockerignore`

```
node_modules
.next
.env
```

Why `.dockerignore`? It keeps `node_modules` and, most importantly, **secrets in `.env`** out of the image.

Commit and push everything to GitHub so the EC2 machine can clone it:

```bash
git add .
git commit -m "add dockerfiles"
git push
```

---

## Step 2: Launch and prepare the EC2 build server

### In the AWS console

1. **EC2 -> Launch instance**
   - OS: **Ubuntu**
   - Instance type: a small one (a `t2.micro` can run out of memory during the Next.js build; use `t3.small` if it fails)
   - Create or choose a **key pair** (needed for SSH)
2. **Security group (inbound rules):** allow
   - SSH, port **22**
   - Custom TCP, port **5000** (to test the backend)
   - Custom TCP, port **3000** (to test the frontend)
3. Note the instance **public IP** (`<EC2_PUBLIC_IP>`). It is different from the private `172.31.x.x` address shown in the terminal prompt.

### In the terminal (connected to EC2 over SSH)

```bash
# Update packages
sudo apt update

# Check Git (usually preinstalled)
git --version
# If missing: sudo apt install git -y

# Install Docker
sudo apt install docker.io -y
sudo systemctl start docker
sudo systemctl enable docker

# Allow your user to run docker without sudo
sudo usermod -aG docker $USER
```

**Log out and log in again** so the group change applies, then check:

```bash
docker --version
docker ps
```

> **You do not need to install Node on EC2.** Node lives inside the Docker image.

Clone the repo:

```bash
git clone https://github.com/<your-username>/AWS.git
cd ~/AWS/ECS-ECR/backend
ls -a        # you should see Dockerfile and .dockerignore
```

Useful navigation commands: `pwd` (where am I), `ls` (list files), `cd ..` (up one folder), `cd ~/AWS` (go to the repo from anywhere).

<br>

![EC2 build server running](docs/images/ec2.jpeg)

---

## Step 3: Build and test the images on EC2

### Backend

```bash
cd ~/AWS/ECS-ECR/backend
docker build -t todo-backend .
docker run -d -p 5000:5000 -e MONGO_URI="<your-mongo-uri>" todo-backend
```

Check it:

```bash
docker ps
docker logs <container-id>     # look for: MongoDB connected / Server on port 5000
curl localhost:5000            # prints: Todo API running
```

Or open `http://<EC2_PUBLIC_IP>:5000` in the browser.

### Frontend

The backend URL is baked into the frontend image, so pass it with `--build-arg`. The whole command must be **on one line**, with no `<>` brackets and a `.` at the end:

```bash
cd ~/AWS/ECS-ECR/frontend
docker build -t todo-frontend --build-arg NEXT_PUBLIC_API_URL=http://<EC2_PUBLIC_IP>:5000 .
docker run -d -p 3000:3000 todo-frontend
```

Open `http://<EC2_PUBLIC_IP>:3000` and add a todo to confirm the frontend talks to the backend.

Once both work, stop the test containers on EC2 so they do not confuse later tests:

```bash
docker ps
docker stop <container-id>
```

---

## Step 4: IAM role and AWS CLI

### Create the role for EC2 (console)

1. **IAM -> Roles -> Create role**
2. Trusted entity: **AWS service -> EC2**
3. Attach the policy **AmazonEC2ContainerRegistryPowerUser**
4. Name it `ec2-ecr-push-role`
5. **EC2 -> your instance -> Actions -> Security -> Modify IAM role** -> choose `ec2-ecr-push-role` -> **Update IAM role**

This lets the EC2 push to ECR without storing any access keys on the machine.

### Install the AWS CLI on EC2

```bash
sudo apt install unzip -y
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o awscliv2.zip
unzip awscliv2.zip
sudo ./aws/install
aws --version
```

Check that the role works (wait 10 to 20 seconds after attaching it):

```bash
aws sts get-caller-identity     # should show your 12-digit Account ID
```

<br>

![IAM role attached to the EC2 instance](docs/images/iamrole.jpeg)

---

## Step 5: Create ECR repositories and push the images

### Create two private repositories (console)

**ECR -> Repositories -> Create repository** (visibility: Private):

| Repository      | Holds              |
| --------------- | ------------------ |
| `todo-backend`  | The backend image  |
| `todo-frontend` | The frontend image |

Each service gets its own repo so you can manage permissions and versions separately. (ECR repos cannot be renamed. If you picked a wrong name, delete the repo and create it again.)

Your image URIs will look like:

```
<ACCOUNT_ID>.dkr.ecr.<REGION>.amazonaws.com/todo-backend:latest
<ACCOUNT_ID>.dkr.ecr.<REGION>.amazonaws.com/todo-frontend:latest
```

### Log in, tag and push (on EC2)

```bash
# Log Docker in to ECR (expect: Login Succeeded)
aws ecr get-login-password --region <REGION> | docker login --username AWS --password-stdin <ACCOUNT_ID>.dkr.ecr.<REGION>.amazonaws.com

# Backend
docker tag todo-backend:latest <ACCOUNT_ID>.dkr.ecr.<REGION>.amazonaws.com/todo-backend:latest
docker push <ACCOUNT_ID>.dkr.ecr.<REGION>.amazonaws.com/todo-backend:latest

# Frontend (you will rebuild this one later with the ECS backend IP, see Step 8)
docker tag todo-frontend:latest <ACCOUNT_ID>.dkr.ecr.<REGION>.amazonaws.com/todo-frontend:latest
docker push <ACCOUNT_ID>.dkr.ecr.<REGION>.amazonaws.com/todo-frontend:latest
```

Open each repository in the ECR console and check that an image tagged `latest` is there.

> **Tag** = give a local image its ECR address as its name. **Push** = upload it.

<br>

![ECR repositories](docs/images/ecr-repo.jpeg)

<br>

![Image pushed to ECR with the latest tag](docs/images/push-to-ecr.jpeg)

---

## Step 6: Create the ECS cluster

**ECS -> Clusters -> Create cluster**

- Name: `todo-cluster`
- Infrastructure: **AWS Fargate (serverless)**
- Monitoring -> Container Insights: **Turned off** (it adds extra metrics and costs; it is not needed for basic logs, which come from the task definition)
- Leave the ECS Exec settings at their defaults, then click **Create**.

<br>

![ECS cluster created](docs/images/ecs-cluster.jpeg)

---

## Step 7: Deploy the backend on ECS

### 7.1 Create the task definition

**ECS -> Task definitions -> Create new task definition**

| Setting              | Value                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Family name          | `todo-backend-task`                                                                                                                  |
| Launch type          | AWS Fargate                                                                                                                          |
| CPU / Memory         | 0.25 vCPU / 0.5 GB                                                                                                                   |
| Task role            | _(leave empty)_                                                                                                                      |
| Task execution role  | `ecsTaskExecutionRole` (create it if missing; it carries the **AmazonECSTaskExecutionRolePolicy**. Choose **No additional policy**.) |
| Container name       | `backend`                                                                                                                            |
| Image URI            | `<ACCOUNT_ID>.dkr.ecr.<REGION>.amazonaws.com/todo-backend:latest`                                                                    |
| Container port       | `5000` (TCP, HTTP)                                                                                                                   |
| Environment variable | `MONGO_URI` = your Atlas connection string                                                                                           |
| Log collection       | On (awslogs, which sends logs to CloudWatch)                                                                                         |

Click **Create**.

> Putting `MONGO_URI` directly in the task definition is fine for learning. In real projects, use **AWS Secrets Manager** or **SSM Parameter Store**.

<br>

![Backend task definition](docs/images/backend-taskdef.jpeg)

### 7.2 Run the task

In `todo-cluster`, use **Run new task** (or create a service):

- Task definition: `todo-backend-task` (latest revision)
- Networking: default VPC and subnets
- **Public IP: ON** (without it, the task cannot pull the image from ECR)
- Security group: a group that allows inbound **TCP 5000** from `0.0.0.0/0`

Wait until the task status is **RUNNING**.

![Backend task in RUNNING state](screenshots/12-backend-task-running.png)

### 7.3 Open port 5000 in the security group

My first test **timed out**. The task definition only says the container listens on 5000; the **security group** decides who can reach it.

1. ECS -> Cluster -> Tasks -> click the task -> **Networking** tab -> click the **Security group** link
2. **Inbound rules -> Edit inbound rules -> Add rule**
   - Type: Custom TCP, Port range: `5000`, Source: `0.0.0.0/0`
3. **Save rules**

### 7.4 Test

Copy the task's **Public IP** (`<BACKEND_ECS_IP>`) and open `http://<BACKEND_ECS_IP>:5000`. It should show `Todo API running`.

---

## Step 8: Rebuild and deploy the frontend on ECS

The frontend image still points at the old EC2 backend IP. Rebuild it with the **new ECS backend IP**, then push it again (on EC2):

```bash
cd ~/AWS/ECS-ECR/frontend
docker build -t todo-frontend --build-arg NEXT_PUBLIC_API_URL=http://<BACKEND_ECS_IP>:5000 .
docker tag todo-frontend:latest <ACCOUNT_ID>.dkr.ecr.<REGION>.amazonaws.com/todo-frontend:latest
docker push <ACCOUNT_ID>.dkr.ecr.<REGION>.amazonaws.com/todo-frontend:latest
```

(If the push says `no basic auth credentials`, run the ECR login command from Step 5 again.)

Create the frontend task definition:

| Setting               | Value                                                                |
| --------------------- | -------------------------------------------------------------------- |
| Family name           | `todo-frontend-task`                                                 |
| Launch type / size    | Fargate, 0.25 vCPU / 0.5 GB (raise to 0.5 vCPU / 1 GB if it crashes) |
| Task execution role   | `ecsTaskExecutionRole`                                               |
| Container name        | `frontend`                                                           |
| Image URI             | `<ACCOUNT_ID>.dkr.ecr.<REGION>.amazonaws.com/todo-frontend:latest`   |
| Container port        | `3000`                                                               |
| Environment variables | none (the backend URL is already inside the image)                   |
| Log collection        | On                                                                   |

Run it the same way as the backend, with **Public IP ON**, and open **port 3000** in its security group (Custom TCP, `3000`, `0.0.0.0/0`).

Open `http://<FRONTEND_ECS_IP>:3000`, add a todo, and check that it works end to end.

> **Known limitation:** Fargate tasks get a **new public IP every time they restart**. If the backend restarts, the frontend breaks until you rebuild it with the new IP. The proper fix is an **Application Load Balancer** (see Next steps).

![Frontend task definition](docs/images/frontend-taskdef.jpeg)

![Backend and frontend tasks running on ECS](docs/images/tasks-run.jpeg)

![Frontend app running on ECS](docs/images/frontend-ecs.jpeg)

---

## Step 9: Monitor with CloudWatch

### Read logs

**Option A (easiest):** ECS -> Cluster -> Tasks -> click a task -> **Logs** tab.

**Option B:** CloudWatch -> **Logs -> Log Management**. Open the log groups (names like `/ecs/todo-backend-task` and `/ecs/todo-frontend-task`), then open a log stream.

In the backend log, look for:

```
MongoDB connected
Server on port 5000
```

If you see `DB connection error`, the problem is MongoDB (usually Atlas Network Access), not ECS.

### View metrics

CloudWatch -> **Metrics -> All metrics -> ECS -> ClusterName, ServiceName** shows `CPUUtilization` and `MemoryUtilization` (service metrics are available when tasks run as a service).

<br>

![Frontend CloudWatch log groups](docs/images/fr-log-cloudwa.jpeg)

---

## Troubleshooting

| Problem                                                      | Likely cause and fix                                                                           |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `docker build ... --build-arg` says "flag needs an argument" | The command was split across lines. Run it as **one line**.                                    |
| `-bash: 16.x.x.x: No such file or directory`                 | You typed `<` `>` around the IP. Remove the brackets.                                          |
| `docker build` has no `.` at the end                         | The `.` means "use this folder". Add it.                                                       |
| `.dockerignore` is ignored                                   | The file must be named `.dockerignore` (with the dot). Rename: `mv dockerignore .dockerignore` |
| `cd AWS: No such file or directory`                          | Use `cd ~/AWS` (the repo is in your home folder).                                              |
| `Unable to locate credentials`                               | The IAM role is not attached to the EC2 instance.                                              |
| `no basic auth credentials`                                  | The ECR login expired. Run the login command again.                                            |
| `repository does not exist`                                  | Wrong repo name or region.                                                                     |
| Browser **timeout** on port 5000 or 3000                     | The security group does not allow that port (Step 7.3).                                        |
| **Connection refused**                                       | The container is not listening. Check the task logs.                                           |
| Task stops right away                                        | Open the task -> read the **Stopped reason** and the **Logs** tab.                             |
| `DB connection error` in logs                                | Atlas Network Access is blocking the task's IP.                                                |
| Task cannot pull the image                                   | Public IP is OFF, or the task execution role is missing.                                       |
| Frontend loads but todos do not                              | The image has the wrong backend IP baked in. Rebuild, push, and start a **new** task.          |
| Next.js build fails or runs out of memory on EC2             | Use a bigger instance (such as `t3.small`) or add swap.                                        |
| Cannot delete the ECS cluster                                | Stop all running tasks first.                                                                  |

---

## Cleanup (avoid AWS charges)

Do these in order, in the same region as the project:

1. **ECS**
   - Stop all running tasks (select them -> **Stop**), and delete any services.
   - When the cluster shows 0 tasks, **Actions -> Delete cluster** and type `delete todo-cluster`.
   - Deregister the task definitions `todo-backend-task` and `todo-frontend-task`.
2. **EC2:** terminate the build instance (or stop it if you will come back).
3. **ECR:** delete the `todo-backend` and `todo-frontend` repositories.
4. **CloudWatch:** Logs -> Log Management -> delete the `/ecs/...` log groups.
5. **Security groups and IAM (optional, free):** delete the security groups you created, plus `ec2-ecr-push-role` and `ecsTaskExecutionRole` if nothing uses them.
6. **MongoDB Atlas:** delete the `0.0.0.0/0` Network Access rule, and delete the cluster if you do not need it.
7. **Billing:** check **Billing and Cost Management** after a day, and look for leftover Elastic IPs.

---

## What I learned

- What Docker images and containers are, and how to write a Dockerfile (dockerizing an app).
- Why `.dockerignore` matters, and how to keep secrets out of images.
- What ECR is for (private image storage) and how to tag and push images to it.
- What ECS is for, and the difference between a cluster, a task definition, a task and a service.
- The difference between Fargate and the EC2 launch type, and why EC2 was only the build machine here.
- Why two IAM roles are needed (one for EC2 to push, one for ECS to pull and log), and why no task role was needed.
- How security groups decide who can reach a container, and why a timeout usually means a blocked port.
- Why build-time variables (`NEXT_PUBLIC_*`) require rebuilding the image when the backend URL changes.
- How to read container logs in CloudWatch.

---

## Next steps

- **Application Load Balancer** for a stable address (fixes the changing-IP problem).
- Run the apps as ECS **services** so they restart automatically.
- Store `MONGO_URI` in **AWS Secrets Manager** instead of the task definition.
- **CI/CD** with GitHub Actions so that a `git push` builds, pushes to ECR and deploys to ECS automatically.
- Add a Docker health check and an application-level health endpoint.
