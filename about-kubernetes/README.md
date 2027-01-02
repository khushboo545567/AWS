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

---

## Kubernetes Architecture

When you deploy Kubernetes, you get a **cluster**. It has two main parts:

- **Control Plane (Master):** manages the cluster
- **Worker Nodes:** run the applications inside Pods

```mermaid
flowchart TB
    U[kubectl] --> API
    subgraph CP[Control Plane]
        API[API Server]
        SCH[Scheduler] <--> API
        CM[Controller Manager] <--> API
        API <--> ETCD[(etcd)]
    end
    subgraph W[Worker Node - one of many]
        KL[kubelet]
        KP[kube-proxy]
        CR[Container Runtime]
        P[Pods]
        KL --> CR --> P
        KP -. network rules .-> P
    end
    KL <--> API
    KP --> API
```

### Control Plane Components

| Component | What it does |
|---|---|
| **API Server** | Front door of the cluster; `kubectl` and all components communicate through it |
| **Scheduler** | Assigns a node to each newly created Pod |
| **etcd** | Key-value store holding all cluster data |
| **Controller Manager** | Keeps the actual state of the cluster matching the desired state |

### Worker Node Components

| Component | What it does |
|---|---|
| **kubelet** | Agent on each node; makes sure containers are running in Pods |
| **kube-proxy** | Maintains network rules for communication with Pods through Services |
| **Container Runtime** | Runs the containers, e.g. containerd or CRI-O |
| **Pod** | Smallest deployable unit; containers run inside it |

### What Happens When You Create a Deployment

1. `kubectl` sends the request to the **API Server**.
2. The API Server validates it and stores it in **etcd**.
3. The **Controller Manager** creates a ReplicaSet, which creates the Pods.
4. The **Scheduler** assigns each Pod to a node.
5. The **kubelet** on that node asks the **container runtime** to start the containers.
6. The kubelet reports the Pod status back to the API Server.

## Installation on Linux (Minikube)

### Prerequisites

- 2 CPUs or more, 2 GB free memory, 20 GB free disk space
- Internet connection
- Docker installed

### 1. Allow your user to run Docker

```bash
sudo usermod -aG docker $USER
newgrp docker
```

> Members of the `docker` group effectively have root access.

### 2. Install kubectl

```bash
curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
sudo install -o root -g root -m 0755 kubectl /usr/local/bin/kubectl
kubectl version --client
```

### 3. Install Minikube

```bash
curl -LO https://github.com/kubernetes/minikube/releases/latest/download/minikube-linux-amd64
sudo install minikube-linux-amd64 /usr/local/bin/minikube
minikube version
```

### 4. Start the cluster

```bash
minikube start --driver=docker
```

### 5. Verify

```bash
minikube status
kubectl get nodes
kubectl get pods -A
```

The node should show `Ready`.

### Stop or delete the cluster

```bash
minikube stop
minikube delete
```

## 📦 Pods

A **Pod** is the smallest deployable unit in Kubernetes. It holds one or more containers that share:

- The same IP address and ports
- Storage volumes (when mounted)
- The same node

Most Pods run a single container. Extra **sidecar** containers are added for helper tasks such as logging or proxying.

### 📝 Pod Manifest (`pod.yaml`)

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: nginx-pod
  labels:
    app: nginx
spec:
  containers:
    - name: nginx
      image: nginx:latest
      ports:
        - containerPort: 80
```

| Field | Meaning |
|---|---|
| `apiVersion` | API version of the resource |
| `kind` | Type of resource |
| `metadata` | Name and labels |
| `spec` | Desired state, including the containers |

### 💻 Commands

```bash
kubectl apply -f pod.yaml                  # create the Pod
kubectl get pods                           # list Pods
kubectl get pods -o wide                   # show IP and node
kubectl describe pod nginx-pod             # details and events
kubectl logs nginx-pod                     # view logs
kubectl exec -it nginx-pod -- sh           # open a shell inside
kubectl port-forward pod/nginx-pod 8080:80 # visit http://localhost:8080
kubectl delete pod nginx-pod               # delete the Pod
```

### 🔄 Pod Lifecycle

| Phase | Meaning |
|---|---|
| **Pending** | Accepted, but containers are not all ready to run (e.g. scheduling or image pull) |
| **Running** | Bound to a node and at least one container is running or starting |
| **Succeeded** | All containers exited successfully |
| **Failed** | All containers have stopped and at least one failed |
| **Unknown** | Pod state cannot be determined |

> `CrashLoopBackOff` is not a phase. It means a container keeps crashing and Kubernetes is waiting before restarting it.

### ⚠️ Important

A Pod you create directly is **not recreated** if it is deleted or its node fails. In real projects, use a **Deployment** to manage Pods.
