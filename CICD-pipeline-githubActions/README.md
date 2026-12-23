# CodeTrack CI/CD: Automated Deployment to AWS EC2 with GitHub Actions

**Live:** https://codetrack.duckdns.org (ec2 instance is deleted now)

<br>

![CodeTrack running live on https://codetrack.duckdns.org](docs/images/appl..jpeg)

## Credit

The application (a college coding-contest platform) was built by **Praveen Kumar**: [github.com/PRAVEENYADAV2/code_track](https://github.com/PRAVEENYADAV2/code_track). He made it to run a coding competition at our college.

This repository is my deployment of that project. I did not change the contest logic. My work is the infrastructure and automation around it: EC2, Docker, the GitHub Actions pipeline, DNS and HTTPS.

## What the App Is

CodeTrack is a LeetCode-style contest platform. Contestants sign in with access codes and solve problems in Python, JavaScript, C++ or Java. A sandboxed subprocess judge runs their code. An organizer panel controls the contest, and an anti-plagiarism check compares submissions. It has zero npm dependencies; it needs Node.js, Python 3, `g++` and a JDK at runtime.

---

## Steps i did

1. **EC2 instance.** I launched an Ubuntu EC2 instance on AWS.
2. **Elastic IP.** I attached an Elastic IP so the server's address is permanent. A normal public IP changes when the instance restarts, which would break DNS, SSH secrets and certificates.
3. **Added security group** I added inbound rules to the EC2 instance to allow traffic on ports 80 (HTTP) and 443 (HTTPS) from anywhere (0.0.0.0/0)
4. **Docker.** I containerized the app so it runs identically everywhere and so contestant code runs in an isolated, locked-down container.
5. **CI/CD with GitHub Actions.** I wrote a workflow that tests every push and deploys it over SSH.
6. **HTTPS and a clean URL.** I replaced `http://<ip>:3000` with `https://codetrack.duckdns.org`, using a free DuckDNS domain and Caddy as a reverse proxy, which hides both the IP and the port.

### EC2 and networking

EC2 instance running

Elastic IP associated with the instance

Security group inbound rules for ports 22, 80 and 443

Security group inbound rules for ports 22, 80 and 443

<br>

![EC2 instance running](docs/images/ec2.jpeg)

<br>

## Architecture

![architecut](docs/images/architecture.png)

<br>

## File Structure

```
deploy-codetrack-aws/
├── .github/
│   └── workflows/
│       └── deploy.yml        # CI/CD pipeline (GitHub Actions)
├── public/                   # Frontend: contestant page and admin panel
│   ├── index.html, app.js, styles.css
│   └── admin.html, admin.js, admin.css
├── scripts/
│   └── install-jdk.sh        # Optional: fetch a JDK for local runs
├── test/
│   ├── judge.test.js         # Judge tests (run by CI)
│   └── contest.test.js       # Contest-logic tests (run by CI)
├── server.js                 # HTTP server and API
├── contest.js                # Contest state, scoring, plagiarism check
├── judge.js                  # Sandboxed code runner (Python/JS/C++/Java)
├── problems.js               # Problem definitions and test cases
├── Q1, Q2, Q3                # Problem reference files
├── package.json              # Scripts (start, test)
├── Dockerfile                # How the app image is built
├── .dockerignore             # Files kept out of the image
├── docker-compose.yml        # App + Caddy services, volumes, limits
├── Caddyfile                 # Domain and reverse-proxy rule
└── .gitignore
```

Files I added for deployment: `.github/workflows/deploy.yml`, `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `Caddyfile`. Everything else is from the original project.

## How the CI/CD Works

CI/CD is two ideas in one pipeline:

- **Continuous Integration (CI):** every push is automatically tested, so a broken change is caught before it reaches the server.
- **Continuous Deployment (CD):** a change that passes the tests is automatically deployed, with no manual steps.

### The workflow, line by line (`.github/workflows/deploy.yml`)

```yaml
name: CI/CD
```

The name shown in the **Actions** tab.

```yaml
on:
  push:
    branches: [main]
```

The trigger. The pipeline starts on every push to the `main` branch.

```yaml
jobs:
  test:
    runs-on: ubuntu-latest
```

Job 1, `test`. GitHub starts a fresh Ubuntu virtual machine (a "runner") for it.

```yaml
steps:
  - uses: actions/checkout@v4
```

Downloads the repository code onto the runner.

```yaml
- uses: actions/setup-node@v4
  with:
    node-version: 22
```

Installs Node.js 22, the same major version as the Docker image.

```yaml
- run: npm test
```

Runs the judge and contest test suites. If any test fails, the job fails and the pipeline stops here; nothing is deployed.

```yaml
deploy:
  needs: test
  runs-on: ubuntu-latest
  permissions:
    contents: read
```

Job 2, `deploy`. `needs: test` means it only runs after `test` succeeds. `permissions: contents: read` gives the job the minimum access it needs (least privilege).

```yaml
steps:
  - name: Deploy over SSH
    env:
      KEY: ${{ secrets.EC2_SSH_KEY }}
      HOSTS: ${{ secrets.EC2_KNOWN_HOSTS }}
      HOST: ${{ secrets.EC2_HOST }}
      TOKEN: ${{ github.token }}
```

Loads the three repository secrets and GitHub's built-in token into environment variables. Secrets are encrypted by GitHub and masked as `***` in logs.

```bash
install -m 700 -d ~/.ssh
echo "$KEY" > ~/.ssh/id_ed25519
chmod 600 ~/.ssh/id_ed25519
echo "$HOSTS" > ~/.ssh/known_hosts
```

Creates the `~/.ssh` folder (owner-only access), writes the private key into it with strict permissions (SSH refuses keys that other users can read), and writes the server's host key so the runner can verify it is talking to the real EC2 machine.

```bash
ssh ubuntu@"$HOST" "cd ~/code_track && git pull --ff-only https://x-access-token:$TOKEN@github.com/${{ github.repository }}.git main && sudo docker compose up -d --build"
```

The deployment itself. It logs into EC2 as `ubuntu` and runs three things in order, stopping if any fails (`&&`):

1. `cd ~/code_track` goes to the project folder on the server.
2. `git pull --ff-only ... main` fetches the latest code. `--ff-only` refuses to merge, so the server can never end up in a half-merged state.
3. `sudo docker compose up -d --build` rebuilds the image and restarts only the containers that changed, in the background (`-d`).

### Repository secrets

Set in **Settings → Secrets and variables → Actions**:

| Secret            | What it holds                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------ |
| `EC2_HOST`        | The Elastic IP of the server (no `http://`, no spaces)                                                 |
| `EC2_SSH_KEY`     | The full contents of the instance's `.pem` private key                                                 |
| `EC2_KNOWN_HOSTS` | One line: `<ip> ssh-ed25519 AAAA...`, generated on the server from `/etc/ssh/ssh_host_ed25519_key.pub` |

<br>

![GitHub repository secrets](docs/images/secrect-key.jpeg)

### One-time server setup

```bash
sudo apt-get update
sudo apt-get install -y git docker.io docker-compose-v2
sudo systemctl enable --now docker
git clone https://github.com/khushboo545567/deploy-codetrack-aws.git ~/code_track
cd ~/code_track && sudo docker compose up -d --build
```

The folder must be named `code_track`, because the workflow does `cd ~/code_track`. After this, the pipeline handles every update.

<br>

![docker compose ps showing the app and Caddy containers running](docs/images/docker.jpeg)

<br>

### Seeing it work

1. Edit any text in `public/index.html` and push to `main`.
2. Open the **Actions** tab: `test` goes green, then `deploy`.
3. After a minute or two, refresh https://codetrack.duckdns.org and the change is live.

<br>

![GitHub Actions run with test and deploy jobs passing](docs/images/deploy-tes.jpeg)

<br>

![Deploy job log](docs/images/deploy-deploy.jpeg)

## The Dockerfile, line by line

```dockerfile
FROM node:22-bookworm-slim
```

Base image: Node.js 22 on Debian 12 ("bookworm"), slim variant. Smaller than the full image, with Node already installed.

```dockerfile
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 g++ default-jdk-headless \
 && rm -rf /var/lib/apt/lists/*
```

Installs the compilers and runtimes the judge needs: Python 3, `g++` for C++ and a headless JDK for Java. `--no-install-recommends` skips optional packages, and deleting the apt package lists afterwards keeps the image small. All of this is one `RUN` so it creates one layer.

```dockerfile
WORKDIR /app
```

Sets `/app` as the working directory for every instruction after it, and creates it.

```dockerfile
COPY package.json *.js ./
COPY public ./public
```

Copies the app into the image: `package.json` and all root `.js` files (server, judge, contest, problems), then the `public` frontend folder. Tests and the problem reference files are not needed at runtime, so they are left out.

```dockerfile
RUN mkdir -p /app/data && chown node:node /app/data
```

Creates the data folder where the contest saves its state and gives ownership to the non-root `node` user, so the app can write there after we drop root privileges.

```dockerfile
ENV HOST=0.0.0.0 PORT=3000 CODETRACK_DATA_DIR=/app/data
```

Sets environment variables. `HOST=0.0.0.0` makes the server listen on all interfaces; the app's default is `127.0.0.1`, which would be unreachable from outside the container. `PORT=3000` is the listening port. `CODETRACK_DATA_DIR` tells the app where to save state.

```dockerfile
USER node
```

Runs everything after this, including the app, as the unprivileged `node` user instead of root. This matters because the app executes code submitted by contestants.

```dockerfile
EXPOSE 3000
```

Documents that the container listens on port 3000. It does not publish the port; that is done in Compose.

```dockerfile
CMD ["node", "server.js"]
```

The command that starts the app when the container runs.

### `.dockerignore`

```
.git
.tools
node_modules
data
```

Keeps the Git history, the local JDK folder, dependencies and local contest data out of the build, so the image stays small and does not carry local state.

## `docker-compose.yml`, explained

**`codetrack` service (the app)**

| Setting                             | Why                                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------------------- |
| `build: .`                          | Build the image from the Dockerfile in this folder                                    |
| `expose: "3000"`                    | Port 3000 is reachable by other containers only, not from the internet                |
| `restart: unless-stopped`           | Restart on crash or reboot                                                            |
| `init: true`                        | A tiny init process cleans up child processes left by the judge                       |
| `read_only: true`                   | The container's filesystem cannot be modified                                         |
| `tmpfs: /tmp`                       | A small in-memory writable `/tmp` (256 MB) for compiling submissions                  |
| `volumes: codetrack_data:/app/data` | A named volume so contest state is writable and survives redeploys                    |
| `cap_drop: [ALL]`                   | Removes all Linux capabilities                                                        |
| `no-new-privileges`                 | A process cannot gain more privileges                                                 |
| `mem_limit`, `cpus`, `pids_limit`   | 1.5 GB RAM, 1.5 CPUs, 256 processes; a runaway submission cannot take down the server |

**`caddy` service (HTTPS proxy)**

| Setting                               | Why                                                                            |
| ------------------------------------- | ------------------------------------------------------------------------------ |
| `image: caddy:2`                      | Official Caddy web server                                                      |
| `ports: 80, 443`                      | The only ports published to the internet                                       |
| `./Caddyfile:/etc/caddy/Caddyfile:ro` | Mounts the config, read-only                                                   |
| `caddy_data`, `caddy_config`          | Volumes that store certificates, so they are not re-requested on every restart |
| `depends_on: codetrack`               | Start the app before the proxy                                                 |

## HTTPS and a Clean URL

The `Caddyfile`:

```
codetrack.duckdns.org {
    reverse_proxy codetrack:3000
}
```

- Caddy automatically requests and renews a free **Let's Encrypt** certificate for the domain.
- `reverse_proxy codetrack:3000` forwards traffic to the app container by its Compose service name.
- The domain comes from **DuckDNS**, a free subdomain service, pointed at the Elastic IP.

Result: visitors see only `https://codetrack.duckdns.org`: a padlock, no port, no IP address. The security group allows ports 22, 80 and 443 only.

<br>

![DuckDNS domain pointing to the Elastic IP](docs/images/dns.jpeg)

<br>

![Browser showing HTTPS padlock with no port or IP](docs/images/appl..jpeg)

## Problems I Hit and How I Fixed Them

| Problem                                | Cause                                                                                                                                   | Fix                                                                                 |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Workflow wouldn't run; I deleted it    | A YAML indentation error (`deploy:` was indented differently from `test:`). I wrongly blamed missing admin access                       | Fixed the indentation. The repo is mine, so Actions and secrets are fully available |
| `hostname contains invalid characters` | A stray space or newline pasted into the `EC2_HOST` secret                                                                              | Re-typed the secret by hand                                                         |
| `ssh-keyscan` failed on Windows        | The local OpenSSH was too old for the server's key exchange                                                                             | Generated the host-key line on the server itself                                    |
| `502 Bad Gateway` after adding Caddy   | The app container crash-looped with `EROFS: read-only file system`; the app writes state to `/app/data` but the container was read-only | Kept `read_only: true` and mounted a writable named volume at `/app/data`           |

## Run Locally

```bash
npm start      # http://localhost:3000
npm test       # judge + contest test suites
```

Requires Node.js 18+, Python 3, `g++` and a JDK (`npm run setup:jdk` can fetch a JDK).

## Tech Stack

AWS EC2 · Elastic IP · Docker · Docker Compose · GitHub Actions · SSH · Caddy · Let's Encrypt · DuckDNS · Node.js
