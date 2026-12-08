# AWS RDS (MySQL) Practice: Student Management System

A small React + Node.js app built to learn **Amazon RDS**. This README focuses on how I created the RDS database, how I connected it to an EC2 server, and which security group rules were needed.

The app itself lets you register students, add courses, and record marks. The backend runs on EC2 and stores all data in RDS MySQL.

## Tech Stack

| Layer    | Technology                   |
| -------- | ---------------------------- |
| Frontend | React (Vite), Tailwind CSS   |
| Backend  | Node.js, Express, mysql2     |
| Database | **Amazon RDS for MySQL**     |
| Server   | AWS EC2 (Ubuntu), PM2, Nginx |

## Architecture

<br>

![Architecture](docs/images/architecture.jpeg)

The RDS database is a separate managed service. It does not run on the EC2. The backend reaches it over the network, and the RDS security group decides who is allowed in.

---

## Part 1: Creating the RDS Database

1. Open **AWS Console → RDS → Create database**.
2. Choose **Full configuration** (or Express) → engine **MySQL**.
3. Template: **Free tier**.
4. DB instance identifier: `studentdb`.
5. Set the **Master username** (`admin`) and a **Master password**. AWS never shows the password again, so save it.
6. Instance class: `db.t3.micro`.
7. Connectivity:
   - Public access: **Yes** (for practice, so I could connect from my laptop)
   - VPC security group: created a new one named `mysqlfirewall`
8. Create the database and wait until the status is **Available** (5 to 10 minutes).

<br>

![RDS create](docs/images/db.jpeg)

<br>

### Details needed to connect to the database

| Detail          | Value                                                 | Where to find it                                       |
| --------------- | ----------------------------------------------------- | ------------------------------------------------------ |
| Host (endpoint) | `studentdb.xxxxxxxx.ap-southeast-2.rds.amazonaws.com` | RDS → `studentdb` → Connectivity & security → Endpoint |
| Port            | `3306`                                                | Same page (MySQL default)                              |
| Username        | `admin`                                               | The master username I set during creation              |
| Password        | _(my master password)_                                | Set during creation, never committed to Git            |
| Database name   | `studentdb`                                           | Created by me with `schema.sql` (see Part 3)           |

> RDS creates the MySQL **server** only. The database inside it must be created separately unless you fill in "Initial database name" while creating the instance.

---

## Part 2: Security Groups (who is allowed to reach RDS)

RDS is protected by a security group, which works as a firewall. If a source isn't listed in the inbound rules, the connection **times out**.

### RDS security group: `mysqlfirewall`

| Type         | Port | Source                                     | Why                                                       |
| ------------ | ---- | ------------------------------------------ | --------------------------------------------------------- |
| MySQL/Aurora | 3306 | **My IP**                                  | Connect from my laptop (MySQL Workbench) while setting up |
| MySQL/Aurora | 3306 | **EC2 security group** (`launch-wizard-1`) | Lets the backend on EC2 connect to RDS                    |

The second rule is the important one. The source is the **EC2's security group**, not an IP address, so it keeps working even if the EC2's IP changes. I did not use "Anywhere (0.0.0.0/0)" because that would expose the database to the internet.

<br>

📸 _Screenshot: RDS security group inbound rules_
![RDS inbound rules](docs/images/in-rules.jpeg)

### EC2 security group: `launch-wizard-1`

| Type       | Port | Source   | Why                                           |
| ---------- | ---- | -------- | --------------------------------------------- |
| SSH        | 22   | My IP    | Log in to the server                          |
| HTTP       | 80   | Anywhere | Open the website                              |
| Custom TCP | 5000 | Anywhere | Direct backend testing (can be removed later) |

---

## Part 3: Connecting EC2 to RDS

1. Launched an Ubuntu `t3.micro` EC2 instance in the **same VPC** as RDS.
2. Added the EC2 security group as an allowed source on the RDS security group (Part 2).
3. Installed the MySQL client on the EC2 and tested the connection:

```bash
sudo apt install -y mysql-client-core-8.0
mysql -h <rds-endpoint> -u admin -p
```

4. Created the database and tables by running `backend/schema.sql`:

```bash
mysql -h <rds-endpoint> -u admin -p < backend/schema.sql
```

5. Put the connection details in `backend/.env` on the EC2 (this file is not committed to Git):

```
PORT=5000
DB_HOST=<rds-endpoint>
DB_PORT=3306
DB_USER=admin
DB_PASSWORD=<my-password>
DB_NAME=studentdb
```

6. Started the backend with PM2 and checked the connection:

```bash
pm2 start src/server.js --name backend
curl http://localhost:5000/api/health
```

Expected response: `{"status":"ok","db":"connected"}`

<br>

📸 _Screenshot: MySQL prompt and `SHOW TABLES;` on RDS_
![Show tables](docs/images/dbquery.jpeg)

<br>

📸 _Screenshot: health check showing connected_
![Health check](docs/images/dbhealth.jpeg)

---

## Errors I Hit and What Fixed Them

| Error                          | Meaning                                              | Fix                                                                             |
| ------------------------------ | ---------------------------------------------------- | ------------------------------------------------------------------------------- |
| `connect ETIMEDOUT`            | The RDS firewall blocked the EC2                     | Added the EC2 security group as a source on port 3306 in the RDS security group |
| `Unknown database 'studentdb'` | The network works, but the database didn't exist yet | Ran `schema.sql` to create it                                                   |
| `Access denied for user`       | Wrong username or password                           | Check `DB_USER` and `DB_PASSWORD` in `.env`                                     |

The order of those errors showed me how to debug: a timeout means a **network/security group** problem, "Unknown database" means the **connection works**, and "Access denied" means a **credentials** problem.

---

## Application Deployment (short)

The React app was built with `npm run build` and served by **nginx** on the same EC2, which also forwards `/api` requests to the Node backend running under **PM2**.

## Database Tables

`students`, `courses`, and `marks` (marks links a student to a course). The full SQL is in `backend/schema.sql`.

## Cleanup (to avoid charges)

Delete resources in this order:

1. Terminate the EC2 instance
2. Delete the RDS instance (skip the final snapshot for practice data)
3. Release any Elastic IP
4. Delete the security groups `mysqlfirewall` and `launch-wizard-1`

## What I Learned

- How to create a managed MySQL database on RDS
- What the endpoint, port, username, and database name are, and where each one comes from
- How security groups control access, and how to allow one AWS resource (EC2) to reach another (RDS)
- How to read connection errors to find the real cause
- Keeping credentials in `.env` and out of GitHub
