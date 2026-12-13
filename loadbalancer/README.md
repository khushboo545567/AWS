# AWS Application Load Balancer (ALB) with 2 EC2 Web Servers

A hands-on project where I deployed two Apache web servers on Amazon EC2 and distributed traffic between them using an **Application Load Balancer**.

**Region:** Asia Pacific (Sydney) `ap-southeast-2`

---

## Table of Contents

1. [What is Elastic Load Balancing (ELB)?](#1-what-is-elastic-load-balancing-elb)
2. [Types of Load Balancers](#2-types-of-load-balancers)
3. [Architecture](#3-architecture)
4. [Step 1: Launch 2 EC2 Instances](#step-1-launch-2-ec2-instances)
5. [Step 2: Verify the Web Servers](#step-2-verify-the-web-servers)
6. [Step 3: Create a Target Group](#step-3-create-a-target-group)
7. [Step 4: Create the Application Load Balancer](#step-4-create-the-application-load-balancer)
8. [Step 5: Allow Port 80 in the ALB Security Group](#step-5-allow-port-80-in-the-alb-security-group)
9. [Step 6: Test the Load Balancer](#step-6-test-the-load-balancer)
10. [Troubleshooting](#troubleshooting)
11. [Cleanup](#cleanup)
12. [Key Learnings](#key-learnings)
13. [Next Step: Auto Scaling Group (ASG)](#next-step-auto-scaling-group-asg)

---

## 1. What is Elastic Load Balancing (ELB)?

**Elastic Load Balancing (ELB)** is an AWS service that automatically distributes incoming traffic across multiple targets, such as EC2 instances, containers, IP addresses, and Lambda functions, in one or more Availability Zones.

**Why use a load balancer?**

- **High availability:** if one server fails, traffic goes to the healthy ones.
- **Scalability:** add more servers behind the load balancer as traffic grows.
- **Health checks:** traffic is only sent to targets that are healthy.
- **Single entry point:** users access one DNS name instead of many server IPs.

**Core concepts**

| Term | Meaning |
|---|---|
| **Listener** | Checks for incoming connections on a given port and protocol (e.g. HTTP:80) |
| **Target group** | A group of targets (EC2 instances, IPs, Lambda) that receive the traffic |
| **Health check** | Periodic check to confirm a target is working |
| **Rule** | Defines how the listener routes requests to target groups |

---

## 2. Types of Load Balancers

| Type | OSI Layer | Best for |
|---|---|---|
| **Application Load Balancer (ALB)** | Layer 7 (HTTP/HTTPS) | Web apps, APIs, microservices; path-based and host-based routing |
| **Network Load Balancer (NLB)** | Layer 4 (TCP/UDP/TLS) | Ultra-low latency, millions of requests/sec, static IPs |
| **Gateway Load Balancer (GWLB)** | Layer 3 | Third-party virtual appliances (firewalls, intrusion detection) |
| **Classic Load Balancer (CLB)** | Layer 4 and 7 | Legacy option; not recommended for new projects |

In this project I used the **Application Load Balancer (ALB)**.

---

## 3. Architecture

```
                    Internet
                       |
                       v
        +-------------------------------+
        |  Application Load Balancer    |
        |  (server-lb)  Listener HTTP:80|
        +-------------------------------+
                       |
                       v
        +-------------------------------+
        |  Target Group (server-lb-tg)  |
        +-------------------------------+
                |              |
                v              v
        +-------------+  +-------------+
        |  EC2 No. 1  |  |  EC2 No. 2  |
        |  Apache :80 |  |  Apache :80 |
        +-------------+  +-------------+
```

---

## Step 1: Launch 2 EC2 Instances

1. Go to **EC2 → Instances → Launch instances**.
2. Configure:
   - **AMI:** Amazon Linux 2023
   - **Instance type:** `t3.micro`
   - **Number of instances:** `2`
3. In **Network settings**, create a security group and allow:
   - **SSH (22)**
   - **HTTP (80)** from the internet
4. Expand **Advanced details**, scroll to **User data**, and paste this script. It installs Apache and creates a page showing each server's hostname:

```bash
#!/bin/bash
yum update -y

# Install and start Apache web server
yum install -y httpd
systemctl start httpd
systemctl enable httpd

# Create a simple page showing the server's hostname
echo "<html><h1>Welcome to Apache Web Server on Amazon Linux - $(hostname)!</h1></html>" > /var/www/html/index.html
```

5. Click **Launch instance**.

> User data runs as root at first boot, so `sudo` is not needed.

**Screenshots**

![User data script](screenshots/01-user-data.png)
![Security group with HTTP allowed](screenshots/02-instance-security-group.png)

---

## Step 2: Verify the Web Servers

1. Wait until both instances show **Running** and **2/2 checks passed**.
2. Copy each instance's **Public IPv4 address**.
3. Open `http://<public-ip>` in the browser.

Each server should display a welcome message with a **different hostname**.

![Server 1 page](screenshots/03-server1.png)
![Server 2 page](screenshots/04-server2.png)

---

## Step 3: Create a Target Group

1. Go to **EC2 → Target Groups → Create target group**.
2. Configure:
   - **Target type:** Instances
   - **Name:** `server-lb-tg`
   - **Protocol / Port:** HTTP / 80
   - **Health check path:** `/`
3. Select both instances and click **Include as pending below**.
4. Click **Create target group**.

![Target group](screenshots/05-target-group.png)

---

## Step 4: Create the Application Load Balancer

1. Go to **EC2 → Load Balancers → Create load balancer → Application Load Balancer**.
2. Configure:
   - **Name:** `server-lb`
   - **Scheme:** Internet-facing
   - **IP address type:** IPv4
   - **Network mapping:** select your VPC and at least **2 Availability Zones**
   - **Security group:** create a new one (see Step 5)
   - **Listener:** HTTP : 80 → forward to `server-lb-tg`
3. Click **Create load balancer** and wait until the state is **Active**.

![Create ALB](screenshots/06-create-alb.png)

---

## Step 5: Allow Port 80 in the ALB Security Group

The load balancer needs its own security group that accepts web traffic from the internet. Without this rule, opening the ALB's DNS name results in a **timeout**.

**Inbound rule**

| Type | Protocol | Port | Source |
|---|---|---|---|
| HTTP | TCP | 80 | 0.0.0.0/0 (Anywhere-IPv4) |

**How to add it**

1. Open the load balancer `server-lb` and go to the **Security** tab.
2. Click the security group ID.
3. Choose **Edit inbound rules → Add rule**.
4. Set **Type = HTTP**, **Port = 80**, **Source = Anywhere-IPv4**.
5. Click **Save rules**.

![ALB inbound rule](screenshots/07-alb-inbound-rule.png)

---

## Step 6: Test the Load Balancer

1. Open the ALB's **DNS name** (found on the load balancer details page), using `http://`:

```
http://server-lb-215747665.ap-southeast-2.elb.amazonaws.com
```

2. Refresh the page several times. The **hostname changes** between the two servers, which shows the load balancer is distributing traffic.

3. Check **Load balancers → server-lb → Resource map**. Both targets should show **Healthy**.

![Resource map showing healthy targets](screenshots/08-resource-map.png)
![Browser showing load balanced page](screenshots/09-alb-output.png)

---

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| ALB DNS name times out | ALB security group has no inbound rule for port 80 | Add an HTTP (80) inbound rule from `0.0.0.0/0` |
| Page won't load, ALB URL uses `https://` | Only an HTTP:80 listener exists | Use `http://` in the URL |
| Targets show **Unhealthy** | Instance security group blocks port 80, or Apache isn't running | Allow HTTP in the instance security group; check the user data script ran |
| ALB unreachable from internet | Scheme is *Internal* | Recreate the ALB as **Internet-facing** |

---

## Cleanup

To avoid unwanted charges, delete the resources when finished:

1. Delete the **Load Balancer** (`server-lb`)
2. Delete the **Target Group** (`server-lb-tg`)
3. **Terminate** both EC2 instances
4. Delete the unused security groups

---

## Key Learnings

- ELB distributes traffic across multiple targets for high availability and scalability.
- ALB works at Layer 7 and supports path-based and host-based routing.
- The **ALB security group** and the **instance security group** are separate; both must allow the right traffic.
- Target group health checks make sure only healthy servers receive traffic.
- A timeout on the ALB DNS name usually points to a security group problem.

---

## Next Step: Auto Scaling Group (ASG)

> Status: **Planned**

Right now the 2 EC2 instances are created and registered manually. The next step is to add an **Auto Scaling Group** so AWS manages the servers automatically.

**What an ASG does**

- Keeps a minimum number of healthy instances running at all times
- Launches new instances when traffic increases (scale out) and removes them when it drops (scale in)
- Replaces unhealthy instances automatically
- Registers new instances with the load balancer's target group without manual work

**Plan**

1. Create a **Launch Template** with the same settings as the current servers (Amazon Linux 2023, `t3.micro`, the same user data script, and the instance security group).
2. Create an **Auto Scaling Group** using that launch template.
3. Select at least 2 subnets in different Availability Zones.
4. Attach the ASG to the existing load balancer target group `server-lb-tg`.
5. Set capacity: **Desired = 2, Min = 2, Max = 4** (example values).
6. Add a **target tracking scaling policy** (e.g. keep average CPU at 50%).
7. Test by terminating one instance and watching the ASG launch a replacement, then confirm the ALB keeps serving traffic.

---

## Tools Used

- AWS EC2
- AWS Elastic Load Balancing (ALB)
- Amazon Linux 2023
- Apache HTTP Server (httpd)
