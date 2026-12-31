# Kubernetes Notes

## 📌 Introduction

**Kubernetes** (also called **K8s**) is an open-source container orchestration platform. It automates the deployment, scaling and management of containerized applications.

It was originally developed by Google and is now maintained by the **Cloud Native Computing Foundation (CNCF)**.

> The name comes from the Greek word for *helmsman* or *pilot*. **K8s** stands for "K", 8 letters, then "s".

## ❓ Why Kubernetes?

Docker is great for building and running containers. Managing many containers across multiple servers by hand is hard:

- What if a container crashes?
- How do you handle a sudden increase in traffic?
- How do you update the app without downtime?
- How do containers find and talk to each other?

Kubernetes solves these problems.

## ✨ Key Features

| Feature | Description |
|---|---|
| **Self-healing** | Restarts failed containers and replaces unhealthy Pods |
| **Auto-scaling** | Adds or removes Pods based on load, once configured |
| **Load balancing** | Distributes traffic across Pods |
| **Rolling updates** | Releases new versions gradually to avoid downtime |
| **Rollbacks** | Returns to a previous version if an update fails |
| **Service discovery** | Gives Pods stable names and addresses through Services |
| **Config and secrets** | Manages configuration separately from container images |

## ⚖️ Docker vs Kubernetes

| Docker | Kubernetes |
|---|---|
| Builds and runs containers | Orchestrates containers |
| Typically works on a single host | Works across a cluster of machines |
| Restarts containers using restart policies | Restarts and reschedules Pods, even onto another node |
| Scaling is mostly manual | Supports automatic scaling |

## 🔄 How It Works

```mermaid
flowchart LR
    A[Write YAML manifest] --> B[kubectl apply]
    B --> C[Control Plane]
    C --> D[Worker Nodes]
    D --> E[Pods running containers]
```

You declare the **desired state** (for example, "run 3 copies of my app"), and Kubernetes continuously works to keep the actual state matching it.
