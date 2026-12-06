# Deploying a Full-Stack Todo App on AWS EC2

A full-stack MERN-style Todo app deployed on a single **Amazon EC2 (Ubuntu)** instance, with **PM2** keeping the apps alive and **Nginx** acting as a reverse proxy.

> **Stack:** Next.js, Tailwind CSS, Node.js, Express, MongoDB Atlas, AWS EC2, PM2, Nginx

---

## Overview

I built a simple Todo application (add, list and delete todos) and deployed it on a real Linux server instead of running it only on my laptop.

The main goal was to learn the full deployment path: launching a server, opening the right network ports, getting code onto the server from GitHub, running the backend and frontend as long-lived processes, and putting Nginx in front so the whole app is reachable on one address.

### Key highlights

- Launched and configured an **EC2 Ubuntu instance** in `ap-southeast-2` (Sydney)
- Controlled network access with a **Security Group** (SSH, HTTP, and a temporary rule for testing the API)
- Pulled **only the `EC2` folder** of a multi-project repo using **Git sparse checkout**
- Kept secrets out of Git: the `.env` file is created manually on the server
- Ran the backend and frontend as background services with **PM2**
- Used **Nginx** as a reverse proxy so the browser talks to a single address on port 80
- Connected to **MongoDB Atlas** and allowed the server through Atlas network access
- Terminated all resources afterwards to avoid charges

### Screenshots

![Running app](docs/images/app-running.png)
![EC2 instance](docs/images/ec2-instance.png)

---

## Tech Stack

| Layer          | Technology                      | Purpose                                         |
| -------------- | ------------------------------- | ----------------------------------------------- |
| Frontend       | Next.js (App Router), React     | Todo UI                                         |
| Styling        | Tailwind CSS                    | Dark-theme responsive UI                        |
| Backend        | Node.js, Express                | REST API (`/api/todos`)                         |
| Database       | MongoDB Atlas with Mongoose     | Stores todos                                    |
| Server         | AWS EC2 (Ubuntu)                | Hosts the whole application                     |
| Networking     | AWS Security Group              | Firewall rules for ports 22, 80 and 5000        |
| Process manager| PM2                             | Keeps backend and frontend running, restarts them |
| Reverse proxy  | Nginx                           | Single entry point on port 80                   |
| Source control | Git, GitHub                     | Code transfer to the server                     |

---

## Project Structure

```
AWS/
└── EC2/
    ├── backend/
    │   ├── src/
    │   │   ├── models/
    │   │   ├── routes/
    │   │   └── server.js
    │   └── package.json
    ├── frontend/
    │   └── (Next.js app)
    └── README.md
```

---

## System Architecture

![Architecture diagram](docs/images/architecture.png)

```
Browser
   |
   |  http://<EC2-public-IP>   (port 80)
   v
+---------------- EC2 instance (Ubuntu) ----------------+
|                                                         |
|   Nginx (port 80)                                       |
|     |-- /        -> Next.js frontend  (port 3000, PM2)  |
|     |-- /api/    -> Express backend   (port 5000, PM2)  |
|                          |                              |
+--------------------------|------------------------------+
                           v
                   MongoDB Atlas (cloud database)
```

**Why this design**

- **One address for everything:** the browser only calls port 80. The frontend and API are both reached through Nginx.
- **No CORS or hard-coded IP problems:** the frontend calls a relative URL (`/api/todos`), so nothing breaks if the server IP changes.
- **Smaller attack surface:** ports 3000 and 5000 do not need to be open to the internet once Nginx is working.

---

## Deployment: Step by Step

### Step 1: Launch the EC2 instance

1. Opened **EC2 → Instances → Launch instance** in the `ap-southeast-2` region.
2. Chose **Ubuntu** as the AMI and a free-tier eligible instance type.
3. Created a **key pair** (`.pem` file) to use for SSH login.
4. Used the default `launch-wizard-1` security group and launched the instance.

![Launch instance](docs/images/ec2-launch.png)

### Step 2: Configure the Security Group

The Security Group is the instance's firewall. I added inbound rules for the ports I needed:

| Type       | Port | Source      | Purpose                                      |
| ---------- | ---- | ----------- | -------------------------------------------- |
| SSH        | 22   | My IP       | Log in to the server                         |
| HTTP       | 80   | 0.0.0.0/0   | Public access to the app through Nginx       |
| Custom TCP | 5000 | 0.0.0.0/0   | Temporary, to test the backend directly      |

![Security group inbound rules](docs/images/security-group.png)

Once Nginx was working, port 5000 was no longer needed from the outside.

### Step 3: Connect to the server with SSH

```bash
ssh -i "your-key.pem" ubuntu@<EC2-public-IP>
```

![SSH connection](docs/images/ssh-connect.png)

### Step 4: Install Git, Node.js and npm

```bash
sudo apt update
sudo apt install git -y
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install nodejs -y
node -v
```

### Step 5: Push the project to GitHub and clone only the `EC2` folder

My `AWS` repo will hold many projects (EC2, IAM, and more), so I did not want to download everything onto the server. Git **sparse checkout** fetches only one folder:

```bash
git clone --filter=blob:none --no-checkout https://github.com/khushboo545567/AWS.git
cd AWS
git sparse-checkout init --cone
git sparse-checkout set EC2
git checkout main
```

The app is now at `~/AWS/EC2/backend` and `~/AWS/EC2/frontend`.

![Sparse checkout result](docs/images/sparse-checkout.png)

Before pushing from my laptop, I made sure `node_modules/` and `.env` were listed in `.gitignore`:

```
node_modules/
.env
dist/
build/
.next/
```

### Step 6: Set up the backend

```bash
cd ~/AWS/EC2/backend
npm install
nano .env
```

The `.env` file is never committed to Git. I created it directly on the server:

```env
PORT=5000
MONGO_URI=<your-mongodb-atlas-connection-string>
```

### Step 7: Allow the server in MongoDB Atlas

The backend only calls `app.listen()` after it connects to MongoDB. At first the connection hung, because **Atlas blocks unknown IP addresses by default**, so nothing was listening on port 5000.

The fix: **Atlas → Network Access → Add IP Address** and add the EC2 public IP (I used `0.0.0.0/0` only while testing, and removed it afterwards).

![Atlas network access](docs/images/atlas-network-access.png)

After that the logs showed the connection succeeding:

```
MongoDB connected
Server on port 5000
```

Quick check from inside the server:

```bash
curl http://localhost:5000/
```

### Step 8: Keep the backend running with PM2

Running `node src/server.js` stops as soon as the SSH session closes. PM2 runs it in the background and restarts it if it crashes.

```bash
sudo npm install -g pm2
cd ~/AWS/EC2/backend
pm2 start src/server.js --name backend
pm2 save
pm2 startup
pm2 logs backend
```

![PM2 process list](docs/images/pm2-list.png)

### Step 9: Build and run the frontend

Next.js does not produce plain static files. It needs a running Node server (`next start`), so I ran it with PM2 as well.

In the frontend code, the API address is read with a fallback to an empty string, so requests become relative (`/api/todos`) and go through Nginx:

```js
const API = process.env.NEXT_PUBLIC_API_URL || "";
```

Then on the server:

```bash
cd ~/AWS/EC2/frontend
npm install
npm run build
pm2 start npm --name frontend -- start
pm2 save
curl http://localhost:3000
```

> `NEXT_PUBLIC_*` variables are baked in at **build time**, so the frontend must be rebuilt if they change.

### Step 10: Configure Nginx as a reverse proxy

```bash
sudo apt install nginx -y
sudo nano /etc/nginx/sites-available/default
```

```nginx
server {
    listen 80 default_server;
    listen [::]:80 default_server;

    server_name _;

    # Frontend (Next.js)
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Backend API
    location /api/ {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

```bash
sudo nginx -t
sudo systemctl reload nginx
curl http://localhost/api/todos
```

![Nginx config](docs/images/nginx-config.png)

**Important detail:** `proxy_pass http://localhost:5000;` has **no trailing slash**. With a trailing slash, Nginx strips `/api/` before forwarding, and the backend (which expects `/api/todos`) would return 404.

### Step 11: Open the app

Visited `http://<EC2-public-IP>` in the browser and added and deleted todos successfully.

![Final result](docs/images/final-result.png)

---

## API Endpoints

| Method | Endpoint          | Description        |
| ------ | ----------------- | ------------------ |
| GET    | `/api/todos`      | List all todos     |
| POST   | `/api/todos`      | Create a todo      |
| DELETE | `/api/todos/:id`  | Delete a todo      |

---

## Problems I Hit and How I Fixed Them

| Problem                                              | Cause                                                        | Fix                                                                  |
| ---------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------- |
| `cp` not recognized on Windows                       | `cp` is a Linux command, I was in CMD                        | Used `xcopy`, PowerShell `Copy-Item`, or copied in File Explorer     |
| `git add EC2/` failed                                | I was already inside the `EC2` folder                        | Ran `git add .` or ran git from the repo root                        |
| Browser could not reach port 5000                    | Nothing was listening: the app was stuck connecting to Atlas | Added the server IP in Atlas Network Access                          |
| PM2 showed two `server` processes                    | Started the app twice                                        | `pm2 delete all`, then started once with `--name backend`            |
| Stuck at nano's "Write to File" prompt               | Ctrl+O only opens the save prompt                            | Press Enter to confirm, then Ctrl+X                                  |
| `/api` requests returning 404 behind Nginx           | Trailing slash in `proxy_pass`                               | Removed the trailing slash                                           |

---

## Security Notes

- `.env` files are never committed. Secrets are created on the server only.
- The Atlas password was exposed in a screenshot during setup, so it was **reset** afterwards.
- The wide `0.0.0.0/0` rules (Atlas and port 5000) were temporary for testing and were removed.
- SSH (port 22) is restricted to my own IP.

---

## Cleaning Up to Avoid Charges

When I finished, I removed everything so no bills would appear:

1. **Terminated** the EC2 instance (stopping alone still charges for the EBS volume).
2. Checked **Volumes** and deleted any leftover volume.
3. Checked **Elastic IPs** and released any that existed.
4. Deleted the unused security group and key pair.
5. Confirmed the right region (`ap-southeast-2`) and checked **Billing → Bills** the next day.

---

## What I Learned

- How an EC2 instance, a Security Group and SSH fit together
- How to move code to a server with Git without pushing secrets
- Why a Node process needs a process manager like PM2
- What a reverse proxy does and why `proxy_pass` slashes matter
- Why cloud databases such as Atlas need an IP allow-list
- How to shut down cloud resources properly to avoid costs

---

## Run Locally

```bash
# Backend
cd backend
npm install
# create .env with PORT and MONGO_URI
node src/server.js

# Frontend
cd frontend
npm install
npm run dev
```
