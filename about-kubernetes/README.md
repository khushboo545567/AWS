# Kubernetes Notes

## Introduction

**Kubernetes** (also called **K8s**) is an open-source container orchestration platform. It automates the deployment, scaling and management of containerized applications.

It was originally developed by Google and is now maintained by the **Cloud Native Computing Foundation (CNCF)**.

> The name comes from the Greek word for *helmsman* or *pilot*. **K8s** stands for "K", 8 letters, then "s".

## Why Kubernetes?

Docker is great for building and running containers. Managing many containers across multiple servers by hand is hard:

- What if a container crashes?
- How do you handle a sudden increase in traffic?
- How do you update the app without downtime?
- How do containers find and talk to each other?

Kubernetes solves these problems.

## Key Features

| Feature | Description |
|---|---|
| **Self-healing** | Restarts failed containers and replaces unhealthy Pods |
| **Auto-scaling** | Adds or removes Pods based on load, once configured |
| **Load balancing** | Distributes traffic across Pods |
| **Rolling updates** | Releases new versions gradually to avoid downtime |
| **Rollbacks** | Returns to a previous version if an update fails |
| **Service discovery** | Gives Pods stable names and addresses through Services |
| **Config and secrets** | Manages configuration separately from container images |

## Docker vs Kubernetes

| Docker | Kubernetes |
|---|---|
| Builds and runs containers | Orchestrates containers |
| Typically works on a single host | Works across a cluster of machines |
| Restarts containers using restart policies | Restarts and reschedules Pods, even onto another node |
| Scaling is mostly manual | Supports automatic scaling |

## How It Works

```mermaid
flowchart LR
    A[Write YAML manifest] --> B[kubectl apply]
    B --> C[Control Plane]
    C --> D[Worker Nodes]
    D --> E[Pods running containers]
```

You declare the **desired state** (for example, "run 3 copies of my app"), and Kubernetes continuously works to keep the actual state matching it.

## Key Terminology

### Cluster Basics

| Term | Meaning |
|---|---|
| **Cluster** | A set of machines that Kubernetes manages as one system |
| **Node** | A physical or virtual machine in the cluster |
| **Control Plane** | Manages the cluster and decides what runs where |
| **Worker Node** | A node that runs application workloads |

### Control Plane Components

| Component | Role |
|---|---|
| **API Server** | Entry point for all requests to the cluster |
| **etcd** | Key-value store holding the cluster state |
| **Scheduler** | Assigns new Pods to nodes |
| **Controller Manager** | Runs controllers that keep the actual state matching the desired state |

### Node Components

| Component | Role |
|---|---|
| **kubelet** | Agent that makes sure containers in Pods are running |
| **kube-proxy** | Handles network rules for Services (some network plugins replace it) |
| **Container Runtime** | Runs the containers, e.g. containerd or CRI-O |

### Workloads

| Term | Meaning |
|---|---|
| **Pod** | Smallest deployable unit; holds one or more containers that share network and storage |
| **ReplicaSet** | Keeps a set number of identical Pods running |
| **Deployment** | Manages ReplicaSets, rolling updates and rollbacks |
| **StatefulSet** | For apps needing stable identity and storage, e.g. databases |
| **DaemonSet** | Runs a Pod on every eligible node, e.g. log collectors |
| **Job** | Runs a task until it completes |
| **CronJob** | Runs Jobs on a schedule |

### Networking

| Term | Meaning |
|---|---|
| **Service** | Stable address for accessing a group of Pods |
| **Ingress** | HTTP/HTTPS routing rules from outside the cluster to Services; needs an Ingress controller |

### Configuration and Storage

| Term | Meaning |
|---|---|
| **ConfigMap** | Stores non-sensitive configuration |
| **Secret** | Stores sensitive data; base64-encoded, **not encrypted by default** |
| **Volume** | Storage accessible to containers in a Pod |
| **PersistentVolume (PV)** | Storage in the cluster that outlives Pods |
| **PersistentVolumeClaim (PVC)** | A request for storage |

### Organization and Tools

| Term | Meaning |
|---|---|
| **Namespace** | Logically separates resources within a cluster |
| **Label** | Key-value tag attached to a resource |
| **Selector** | Finds resources by their labels |
| **Manifest** | YAML or JSON file describing the desired state |
| **kubectl** | Command-line tool for interacting with the cluster |
