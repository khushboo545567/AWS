# Deploying a Full-Stack Todo App on AWS EC2

A full-stack Todo app (Next.js + Express + MongoDB Atlas) deployed on a single **Amazon EC2 (Ubuntu)** instance with a fixed **Elastic IP**, **PM2** to keep the apps running, and **Nginx** as a reverse proxy.

> **Stack:** Next.js, Tailwind CSS, Node.js, Express, MongoDB Atlas, AWS EC2, Elastic IP, PM2, Nginx

---

## Overview

I built a simple Todo application (add, list and delete todos) and deployed it on a real Linux server instead of running it only on my laptop.

The goal was to learn the full deployment path: launching a server, opening the right ports, getting code onto it from GitHub, running the backend and frontend as long-lived processes, and putting Nginx in front of them.

### Key highlights

- Launched and configured an **EC2 Ubuntu instance** in `ap-southeast-2` (Sydney)
- Attached an **Elastic IP** so the public address does not change when the instance restarts
- Controlled network access with a **Security Group** (ports 22, 3000, 5000 and 80)
- Kept secrets out of Git: the `.env` file is created manually on the server
- Ran the backend (port 5000) and frontend (port 3000) as background services with **PM2**
- Used **Nginx** as a reverse proxy so everything is reachable on port 80
- Terminated all resources afterwards, and released the Elastic IP, to avoid charges

### Screenshots

Running application
<br>
![Running app](docs/images/app-live.jpeg)

<br>
creating EC2 instance
<br>
![Creating EC2 instance](docs/images/launch-instance.jpeg)

<br>
EC2 instance launched
<br>
![EC2 instance launched](docs/images/launched.jpeg)

---

## Tech Stack

| Layer           | Technology                  | Purpose                                           |
| --------------- | --------------------------- | ------------------------------------------------- |
| Frontend        | Next.js (App Router), React | Todo UI (runs on port 3000)                       |
| UI              |
| Backend         | Node.js, Express            | REST API `/api/todos` (runs on port 5000)         |
| Database        | MongoDB Atlas, Mongoose     | Stores todos                                      |
| Server          | AWS EC2 (Ubuntu)            | Hosts the whole application                       |
| Static address  | AWS Elastic IP              | Fixed public IP                                   |
| Firewall        | AWS Security Group          | Inbound rules for ports 22, 80, 3000, 5000        |
| Process manager | PM2                         | Keeps backend and frontend running, auto-restarts |
| Reverse proxy   | Nginx                       | Single entry point on port 80                     |
| Source control  | Git, GitHub                 | Code transfer to the server                       |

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

<br>
<br>
Architecture diagram

<br>

![Architecture diagram](docs/images/architecture.png)

---

## Deployment: Step by Step

### Step 1: Launch the EC2 instance

1. Opened **EC2 → Instances → Launch instance** in `ap-southeast-2`.
2. Chose **Ubuntu Server** as the AMI and a free-tier eligible instance type.
3. Created a **key pair** (`.pem` file) for SSH login.
4. Used the `launch-wizard-1` security group and launched the instance.

<br>

![Launch instance](docs/images/launched.jpeg)

### Step 2: Configure the Security Group

The Security Group is the instance's firewall. Inbound rules I added:

| Type       | Port | Purpose                                        |
| ---------- | ---- | ---------------------------------------------- |
| SSH        | 22   | Log in to the server                           |
| Custom TCP | 3000 | Next.js frontend (direct access while testing) |
| Custom TCP | 5000 | Express backend (direct access while testing)  |
| HTTP       | 80   | Public access through Nginx                    |

<br>

![Security group inbound rules](docs/images/security-inbound-rules.jpeg)

### Step 3: Allocate and attach an Elastic IP

A normal public IP changes every time the instance is stopped and started, which breaks any URL or setting that points to it. An **Elastic IP** is a fixed address.

1. **EC2 → Network & Security → Elastic IPs → Allocate Elastic IP address**.
2. Selected it, then **Actions → Associate Elastic IP address**, and chose my instance.

<br>

![Elastic IP](docs/images/elasticip.jpeg)

From here on, I used the Elastic IP everywhere (SSH, browser, MongoDB Atlas allow-list).

### Step 4: Connect with SSH

```bash
chmod 400 your-key.pem        # Linux/Mac only; not needed on Windows
ssh -i "your-key.pem" ubuntu@<ELASTIC_IP>
```

<br>

![SSH connection](docs/images/ssh-connection.jpeg)

### Step 5: Update the server and install Node.js and Git

```bash
sudo apt update
sudo apt upgrade -y

curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install nodejs -y
node -v
npm -v

sudo apt install git -y
```

### Step 6: Clone only the `EC2` folder

My `AWS` repo will hold many projects (EC2, IAM and more), so I used **Git sparse checkout** to download only one folder:

```bash
git clone --filter=blob:none --no-checkout https://github.com/khushboo545567/AWS.git
cd AWS
git sparse-checkout init --cone
git sparse-checkout set EC2
git checkout main
```

The app is now in `~/AWS/EC2/backend` and `~/AWS/EC2/frontend`.

Before pushing from my laptop, `.gitignore` already excluded:

```
node_modules/
.env
dist/
build/
.next/
```

### Step 7: Set up the backend

```bash
cd ~/AWS/EC2/backend
npm install
nano .env
```

The `.env` file is never committed. I created it on the server:

```env
PORT=5000
MONGO_URI=<your-mongodb-atlas-connection-string>
```

### Step 8: Allow the server in MongoDB Atlas

The backend only calls `app.listen()` after it connects to MongoDB. At first the connection hung, because **Atlas blocks unknown IP addresses by default**.

Fix: **Atlas → Network Access → Add IP Address**, and add the Elastic IP (I used `0.0.0.0/0` only while testing).

The logs then showed:

```
MongoDB connected
Server on port 5000
```

### Step 9: Run the backend with PM2

Plain `node` stops when the SSH session closes. PM2 keeps it running and restarts it if it crashes.

```bash
sudo npm install -g pm2
cd ~/AWS/EC2/backend
pm2 start src/server.js --name backend
pm2 save
pm2 startup          # then run the command it prints
pm2 logs backend
```

Check it from the server:

```bash
curl http://localhost:5000/api/todos
```

<br>

![PM2 process list](docs/images/pm2backend.jpeg)

### Step 10: Build and run the frontend (port 3000)

Next.js does not produce plain static files. It needs a running Node server (`next start`, port 3000), so I run it with PM2 too.

```bash
cd ~/AWS/EC2/frontend
npm install
npm run build
pm2 start npm --name frontend -- start
pm2 save
curl http://localhost:3000
```

The frontend reads the API address from an environment variable. These values are baked in at **build time**, so I rebuilt whenever it changed:

```js
const API = process.env.NEXT_PUBLIC_API_URL || "";
```

- **Empty value:** requests go to `/api/todos` on the same address, and Nginx forwards them to the backend.
- **Set to `http://<ELASTIC_IP>:5000`:** the browser calls the backend directly on port 5000.

### Step 11: Install and configure Nginx

```bash
sudo apt install nginx -y
sudo systemctl start nginx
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
sudo systemctl restart nginx
curl http://localhost/api/todos
```

**Two details that matter:**

- A typical MERN guide serves a React `build/` folder directly with `root` and `try_files`. That does **not** work for Next.js, which needs its own server, so Nginx proxies to port 3000 instead.
- `proxy_pass http://localhost:5000;` has **no trailing slash**. With one, Nginx strips `/api/` before forwarding and the backend returns 404.

### Step 12: Open the app

Visited `http://<ELASTIC_IP>` (or `http://<ELASTIC_IP>:3000` for the direct frontend) and added and deleted todos successfully.

<br>

![Final result](docs/images/app-live.jpeg)

---

## API Endpoints

| Method | Endpoint         | Description    |
| ------ | ---------------- | -------------- |
| GET    | `/api/todos`     | List all todos |
| POST   | `/api/todos`     | Create a todo  |
| DELETE | `/api/todos/:id` | Delete a todo  |

---

## Problems I Hit and How I Fixed Them

| Problem                                    | Cause                                                    | Fix                                                       |
| ------------------------------------------ | -------------------------------------------------------- | --------------------------------------------------------- |
| `cp` not recognized on Windows             | `cp` is a Linux command, I was in CMD                    | Used `xcopy`, PowerShell `Copy-Item`, or File Explorer    |
| `git add EC2/` failed                      | I was already inside the `EC2` folder                    | Ran `git add .` or ran git from the repo root             |
| Browser could not reach port 5000          | Nothing was listening: app was stuck connecting to Atlas | Added the server IP in Atlas Network Access               |
| PM2 showed two `server` processes          | Started the app twice                                    | `pm2 delete all`, then started once with `--name backend` |
| Stuck at nano's "Write to File" prompt     | Ctrl+O only opens the save prompt                        | Press Enter to confirm, then Ctrl+X                       |
| `/api` requests returning 404 behind Nginx | Trailing slash in `proxy_pass`                           | Removed the trailing slash                                |
| Public IP changed after restart            | Normal public IPs are not permanent                      | Attached an Elastic IP                                    |

---

## Security Notes

- `.env` files are never committed. Secrets are created on the server only.
- The Atlas password was exposed in a screenshot during setup, so it was **reset** afterwards.
- The wide `0.0.0.0/0` rules (Atlas, and ports 3000/5000) were for testing only.
- SSH (port 22) should be limited to my own IP.

---

## Cleaning Up to Avoid Charges

1. **Terminated** the EC2 instance (stopping alone still charges for the EBS volume).
2. **Released the Elastic IP.** An Elastic IP is charged if it is not attached to a running instance, and AWS now charges for public IPv4 addresses in general.
3. Checked **Volumes** and deleted any leftover volume.
4. Deleted the unused security group and key pair.
5. Confirmed the region (`ap-southeast-2`) and checked **Billing → Bills** the next day.

---

## What I Learned

- How an EC2 instance, a Security Group, an Elastic IP and SSH fit together
- How to move code to a server with Git without pushing secrets
- Why Node apps need a process manager like PM2
- What a reverse proxy does, and why `proxy_pass` slashes matter
- Why Next.js needs a running server, unlike a plain React build
- Why cloud databases such as Atlas need an IP allow-list
- How to shut down cloud resources properly to avoid costs

---

## Command Summary

### 1. Launch EC2 Instance

- Go to AWS Console → EC2 → Launch Instance
- Choose Ubuntu Server
- Select instance type (free-tier eligible)
- Create or select a key pair (.pem)
- Allow ports: 22 (SSH), 80 (HTTP), 3000 (Frontend), 5000 (Backend)

### 2. Attach an Elastic IP

- EC2 → Network & Security → Elastic IPs → Allocate Elastic IP address
- Actions → Associate Elastic IP address → select your instance

### 3. Connect to EC2 via SSH

```bash
chmod 400 your-key.pem        # Linux/Mac only
ssh -i your-key.pem ubuntu@YOUR_ELASTIC_IP
```

### 4. Update Server

```bash
sudo apt update
sudo apt upgrade -y
```

### 5. Install Node.js

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install nodejs -y
node -v
npm -v
```

### 6. Install Git

```bash
sudo apt install git -y
```

### 7. Clone Only the EC2 Folder (Sparse Checkout)

```bash
git clone --filter=blob:none --no-checkout https://github.com/khushboo545567/AWS.git
cd AWS
git sparse-checkout init --cone
git sparse-checkout set EC2
git checkout main
```

### 8. Setup Backend

```bash
cd EC2/backend
npm install
nano .env
```

Add to `.env`:

```env
PORT=5000
MONGO_URI=your_mongodb_connection
```

Then in MongoDB Atlas → Network Access, add your Elastic IP.

### 9. Install PM2 (Process Manager) and Run Backend

```bash
sudo npm install -g pm2
pm2 start src/server.js --name backend
pm2 save
pm2 startup
```

### 10. Setup Frontend

```bash
cd ../frontend
npm install
npm run build
pm2 start npm --name frontend -- start
pm2 save
```

### 11. Install Nginx

```bash
sudo apt install nginx -y
sudo systemctl start nginx
```

### 12. Configure Nginx

```bash
sudo nano /etc/nginx/sites-available/default
```

```nginx
server {
    listen 80 default_server;
    server_name _;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    location /api/ {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

### 13. Test and Restart Nginx

```bash
sudo nginx -t
sudo systemctl restart nginx
curl http://localhost/api/todos
```

### 14. Useful PM2 Commands

```bash
pm2 list
pm2 logs backend
pm2 restart backend
pm2 restart frontend
pm2 delete all
```

### 15. Update the App After Changes

```bash
cd ~/AWS
git pull
cd EC2/frontend && npm run build
pm2 restart all
```

### 16. Clean Up (Avoid Charges)

- EC2 → Instances → Instance state → Terminate instance
- EC2 → Elastic IPs → Release Elastic IP address
- EC2 → Volumes → delete any leftover volume
- Delete the unused security group and key pair
