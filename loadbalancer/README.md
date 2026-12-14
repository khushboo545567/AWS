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
10. [Step 7: Create an AMI](#step-7-create-an-ami-from-a-running-server)
11. [Step 8: Create a Launch Template](#step-8-create-a-launch-template)
12. [Step 9: Create the Auto Scaling Group](#step-9-create-the-auto-scaling-group-asg)
13. [Troubleshooting](#troubleshooting)
14. [Cleanup](#cleanup)
15. [Key Learnings](#key-learnings)

---

## 1. What is Elastic Load Balancing (ELB)?

**Elastic Load Balancing (ELB)** is an AWS service that automatically distributes incoming traffic across multiple targets, such as EC2 instances, containers, IP addresses, and Lambda functions, in one or more Availability Zones.

**Why use a load balancer?**

- **High availability:** if one server fails, traffic goes to the healthy ones.
- **Scalability:** add more servers behind the load balancer as traffic grows.
- **Health checks:** traffic is only sent to targets that are healthy.
- **Single entry point:** users access one DNS name instead of many server IPs.

**Core concepts**

| Term             | Meaning                                                                     |
| ---------------- | --------------------------------------------------------------------------- |
| **Listener**     | Checks for incoming connections on a given port and protocol (e.g. HTTP:80) |
| **Target group** | A group of targets (EC2 instances, IPs, Lambda) that receive the traffic    |
| **Health check** | Periodic check to confirm a target is working                               |
| **Rule**         | Defines how the listener routes requests to target groups                   |

---

## 2. Types of Load Balancers

| Type                                | OSI Layer             | Best for                                                         |
| ----------------------------------- | --------------------- | ---------------------------------------------------------------- |
| **Application Load Balancer (ALB)** | Layer 7 (HTTP/HTTPS)  | Web apps, APIs, microservices; path-based and host-based routing |
| **Network Load Balancer (NLB)**     | Layer 4 (TCP/UDP/TLS) | Ultra-low latency, millions of requests/sec, static IPs          |
| **Gateway Load Balancer (GWLB)**    | Layer 3               | Third-party virtual appliances (firewalls, intrusion detection)  |
| **Classic Load Balancer (CLB)**     | Layer 4 and 7         | Legacy option; not recommended for new projects                  |

In this project I used the **Application Load Balancer (ALB)**.

---

## 3. Architecture

![architecture](loadbalancer/docs/images/architecture.png)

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

---

## Step 2: Verify the Web Servers

1. Wait until both instances show **Running** and **2/2 checks passed**.
2. Copy each instance's **Public IPv4 address**.
3. Open `http://<public-ip>` in the browser.

Each server should display a welcome message with a **different hostname**.

<br>

![Server 1 page](loadbalancer/docs/images/img1page.jpeg)

<br>

![Server 2 page](loadbalancer/docs/images/page2.jpeg)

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

<br>

![Create ALB](loadbalancer/docs/images/create-lb.jpeg)

---

## Step 5: Allow Port 80 in the ALB Security Group

The load balancer needs its own security group that accepts web traffic from the internet. Without this rule, opening the ALB's DNS name results in a **timeout**.

**Inbound rule**

| Type | Protocol | Port | Source                    |
| ---- | -------- | ---- | ------------------------- |
| HTTP | TCP      | 80   | 0.0.0.0/0 (Anywhere-IPv4) |

**How to add it**

1. Open the load balancer `server-lb` and go to the **Security** tab.
2. Click the security group ID.
3. Choose **Edit inbound rules → Add rule**.
4. Set **Type = HTTP**, **Port = 80**, **Source = Anywhere-IPv4**.
5. Click **Save rules**.

<br>

![ALB inbound rule](loadbalancer/docs/images/security-group.jpeg)

---

## Step 6: Test the Load Balancer

1. Open the ALB's **DNS name** (found on the load balancer details page), using `http://`:

```
http://server-lb-215747665.ap-southeast-2.elb.amazonaws.com
```

2. Refresh the page several times. The **hostname changes** between the two servers, which shows the load balancer is distributing traffic.

3. Check **Load balancers → server-lb → Resource map**. Both targets should show **Healthy**.

<br>

![Resource map showing healthy targets](loadbalancer/docs/images/healty-ins-fromloadb.jpeg)

<br>

![Browser showing load balanced page](loadbalancer/docs/images/lbpage.jpeg)

---

## Step 7: Create an AMI from a Running Server

To let an Auto Scaling Group launch identical servers, I first saved one of my configured servers as an **Amazon Machine Image (AMI)**.

1. Go to **EC2 → Instances** and select one of the running servers.
2. Click **Actions → Image and templates → Create image**.
3. **Image name:** `myserver1-image`, then click **Create image**.
4. Go to **EC2 → Images → AMIs** and wait until the status is **Available**.

<br>

![AMI available](loadbalancer/docs/images/ami.jpeg)

---

## Step 8: Create a Launch Template

A **launch template** stores the settings the ASG uses every time it launches a new instance.

1. Go to **EC2 → Launch Templates → Create launch template**.
2. Configure:
   - **Name:** `server1-asg-template`
   - **AMI:** My AMIs → `myserver1-image`
   - **Instance type:** `t3.micro`
   - **Security group:** the one that allows **HTTP (80)**
   - **User data:** the same hostname script from Step 1
3. Click **Create launch template**.

<br>

![Launch template](loadbalancer/docs/images/launch-template.jpeg)

---

## Step 9: Create the Auto Scaling Group (ASG)

An **Auto Scaling Group** keeps the right number of servers running and replaces any that fail.

**What an ASG does**

- Keeps a minimum number of healthy instances running at all times
- Launches new instances when traffic increases (scale out) and removes them when it drops (scale in)
- Replaces unhealthy instances automatically
- Registers new instances with the load balancer's target group without manual work

**Steps**

1. Go to **EC2 → Auto Scaling Groups → Create Auto Scaling group**.
2. **Choose launch template:** name the group `web-asg` and select `server1-asg-template`.
3. **Network:** select your VPC and at least **2 subnets in different Availability Zones**.
4. **Load balancing:** choose **Attach to an existing load balancer → target groups** and select `server-lb-tg`. Turn on **Elastic Load Balancing health checks**.
5. **Group size and scaling:**
   - Desired capacity: **2**
   - Minimum: **2**
   - Maximum: **4**
   - Scaling policy: **Target tracking**, Average CPU utilization, target **50%**
6. Click **Create Auto Scaling group**.

<br>

![ASG created](loadbalancer/docs/images/asg-created.jpeg)

**Testing the ASG**

1. Open the Auto Scaling group's **Activity** tab and confirm 2 new instances launched.
2. In **Target Groups → server-lb-tg**, confirm the new instances are **Healthy**.
3. Open the ALB DNS name and refresh. The hostnames of the ASG-launched servers appear.
4. Terminate one ASG instance. The ASG automatically launches a replacement and the ALB keeps serving traffic.

---

## Troubleshooting

| Problem                                  | Cause                                                           | Fix                                                                       |
| ---------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------- |
| ALB DNS name times out                   | ALB security group has no inbound rule for port 80              | Add an HTTP (80) inbound rule from `0.0.0.0/0`                            |
| Page won't load, ALB URL uses `https://` | Only an HTTP:80 listener exists                                 | Use `http://` in the URL                                                  |
| Targets show **Unhealthy**               | Instance security group blocks port 80, or Apache isn't running | Allow HTTP in the instance security group; check the user data script ran |
| ALB unreachable from internet            | Scheme is _Internal_                                            | Recreate the ALB as **Internet-facing**                                   |

---

## Cleanup

To avoid unwanted charges, delete the resources when finished:

1. Delete the **Auto Scaling Group** (`web-asg`). This terminates the instances it launched.
2. Delete the **Load Balancer** (`server-lb`)
3. Delete the **Target Group** (`server-lb-tg`)
4. **Terminate** any remaining EC2 instances
5. Delete the **Launch Template** (`server1-asg-template`)
6. **Deregister the AMI** (`myserver1-image`) and delete its associated **snapshot**
7. Delete the unused security groups

---

## Key Learnings

- ELB distributes traffic across multiple targets for high availability and scalability.
- ALB works at Layer 7 and supports path-based and host-based routing.
- The **ALB security group** and the **instance security group** are separate; both must allow the right traffic.
- Target group health checks make sure only healthy servers receive traffic.
- A timeout on the ALB DNS name usually points to a security group problem.
- An **AMI** captures a configured server so identical copies can be launched.
- A **launch template** defines how the ASG builds each new instance.
- An **Auto Scaling Group** adds, removes, and replaces servers automatically, and registers them with the load balancer.

---

## Tools Used

- AWS EC2
- AWS Elastic Load Balancing (ALB)
- AWS EC2 Auto Scaling (ASG), AMI, and Launch Templates
- Amazon Linux 2023
- Apache HTTP Server (httpd)
