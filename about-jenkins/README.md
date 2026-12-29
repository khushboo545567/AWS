# Jenkins Notes

## 1. What is Jenkins?

Jenkins is an open-source automation server written in Java. It is mainly used for **CI/CD**: automatically building, testing and deploying code.

- **Continuous Integration (CI):** Code changes are merged often, and each change is built and tested automatically.
- **Continuous Delivery:** Every change that passes is kept ready to release, with a manual approval before production.
- **Continuous Deployment:** Every change that passes is released to production automatically.

**Typical flow:**

```text
Developer pushes code → GitHub → Jenkins → Build → Test → Deploy
```

**Why use it?**

- Automates repetitive build and deployment tasks
- Catches errors early
- Has plugins for Git, Docker, AWS, Node.js and more
- Free and self-hosted

## 2. Installation (Ubuntu)

### Prerequisites

- Ubuntu server or VM with `sudo` access
- Java 21 or 25
- Port `8080` open (on AWS EC2, add it to the security group and limit the source to your IP)

### Step 1: Install Java

```bash
sudo apt update
sudo apt install -y fontconfig openjdk-21-jre
java -version
```

### Step 2: Add the Jenkins repository (LTS)

```bash
sudo mkdir -p /etc/apt/keyrings
sudo wget -O /etc/apt/keyrings/jenkins-keyring.asc \
  https://pkg.jenkins.io/debian-stable/jenkins.io-2026.key

echo "deb [signed-by=/etc/apt/keyrings/jenkins-keyring.asc]" \
  https://pkg.jenkins.io/debian-stable binary/ | sudo tee \
  /etc/apt/sources.list.d/jenkins.list > /dev/null
```

### Step 3: Install Jenkins

```bash
sudo apt update
sudo apt install -y jenkins
```

### Step 4: Start Jenkins

```bash
sudo systemctl enable --now jenkins
sudo systemctl status jenkins
```

### Step 5: Unlock Jenkins

1. Open `http://<your-server-ip>:8080` in a browser.
2. Get the initial admin password:

```bash
sudo cat /var/lib/jenkins/secrets/initialAdminPassword
```

3. Paste the password and click **Continue**.
4. Select **Install suggested plugins**.
5. Create the first admin user.
6. Confirm the Jenkins URL and click **Start using Jenkins**.

## 3. First Job: Freestyle Project

A **Freestyle project** is the simplest job type in Jenkins. It is configured through the web UI and suits basic tasks.

### Create the job

1. On the dashboard, click **New Item**.
2. Enter the name `my-first-job`.
3. Select **Freestyle project** and click **OK**.
4. Add a description, for example `My first Jenkins job`.
5. Under **Build Steps**, click **Add build step** → **Execute shell**.
6. Add these commands:

```bash
echo "Hello from Jenkins!"
echo "Job: $JOB_NAME"
echo "Build number: $BUILD_NUMBER"
echo "Workspace: $WORKSPACE"
date
```

7. Click **Save**.

### Run the job

1. Click **Build Now**.
2. Open the build number (for example `#1`) in the build history.
3. Click **Console Output**.

### Expected output (shortened)

```text
Hello from Jenkins!
Job: my-first-job
Build number: 1
Workspace: /var/lib/jenkins/workspace/my-first-job
...
Finished: SUCCESS
```

## 4. Parameterized Jobs

A **parameterized job** takes input values each time it runs, so one job can handle different cases.

**Why use it?**

- Reuse one job instead of creating copies
- Choose the environment (`dev`, `test`, `prod`) or Git branch at run time
- Change behaviour without editing the job configuration

**Common parameter types:**

| Type | Use |
|------|-----|
| String | Free text, such as a name or branch |
| Choice | Pick one value from a list |
| Boolean | A true/false checkbox |
| Password | Hidden input, masked in the UI |

### Create a parameterized job

1. Click **New Item**, enter `parameter-job`, select **Freestyle project** and click **OK**.
2. Check **This project is parameterized**.
3. Click **Add Parameter** → **String Parameter**:
   - Name: `USERNAME`
   - Default value: `Khushboo`
4. Click **Add Parameter** → **Choice Parameter**:
   - Name: `ENVIRONMENT`
   - Choices (one per line): `dev`, `test`, `prod`
5. Under **Build Steps**, add **Execute shell**:

```bash
echo "Hello $USERNAME"
echo "Selected environment: $ENVIRONMENT"
```

6. Click **Save**, then **Build with Parameters**.
7. Enter the values, click **Build** and check **Console Output**.

## 5. Shell Scripting in Jenkins

A **shell script** is a file of commands that run in order. In Jenkins, the **Execute shell** build step runs them on the build machine.

**Why use it?** It automates tasks such as installing dependencies, running tests and deploying.

### Example

```bash
#!/bin/bash

NAME="Jenkins"
echo "Hello from $NAME"

# Create a folder and a file
mkdir -p demo
echo "Build number: $BUILD_NUMBER" > demo/info.txt
cat demo/info.txt

# Condition
if [ -f demo/info.txt ]; then
  echo "File created successfully"
else
  echo "File not found"
  exit 1
fi

# Loop
for i in 1 2 3; do
  echo "Step $i"
done
```

> A non-zero exit code, such as `exit 1`, marks the build as **FAILURE**.

## 6. Running a Python Script

### Check that Python is installed on the server

```bash
python3 --version
```

If it is missing:

```bash
sudo apt update
sudo apt install -y python3
```

### Create the job

1. Create a **Freestyle project** named `python-job`.
2. Under **Build Steps**, add **Execute shell**:

```bash
cat > script.py << 'EOF'
print("aklkdl;aj")
EOF

python3 script.py
```

3. Click **Save** → **Build Now**.

This creates `script.py` in the job workspace and runs it.

### Expected output (shortened)

```text
+ python3 script.py
aklkdl;aj
Finished: SUCCESS
```

## 7. Job Scheduling (Build Triggers)

Scheduling runs a job automatically, for tasks such as backups, nightly builds and regular tests.

| Trigger | What it does |
|---------|--------------|
| Build periodically | Builds at fixed times, even if the code has not changed |
| Poll SCM | Checks the repo at fixed times and builds only if there are new commits |
| GitHub hook trigger | GitHub notifies Jenkins on each push |

### Schedule a job

1. Open the job → **Configure**.
2. Under **Build Triggers** (**Triggers** in newer versions), check **Build periodically**.
3. Enter a schedule and click **Save**.

### Cron syntax

```text
MINUTE  HOUR  DAY_OF_MONTH  MONTH  DAY_OF_WEEK
```

| Schedule | Meaning |
|----------|---------|
| `H/5 * * * *` | Every 5 minutes |
| `H * * * *` | Once every hour |
| `H 2 * * *` | Daily between 2:00 and 2:59 AM |
| `30 9 * * 1-5` | Monday to Friday at 9:30 AM |
| `H 0 * * 0` | Every Sunday between 12:00 and 12:59 AM |

`H` spreads jobs out so they do not all start together. Times follow the server's time zone. To set one, add it as the first line:

```text
TZ=Asia/Kolkata
30 9 * * *
```

## 8. Jenkins with GitHub

Jenkins clones the repository into the job workspace and runs the build steps on that code.

### Prerequisites

```bash
sudo apt install -y git
```

Also check that the **Git** and **GitHub** plugins are installed (**Manage Jenkins** → **Plugins**).

### Connect the repository

1. Create a **Freestyle project** named `github-job`.
2. Under **Source Code Management**, select **Git**.
3. Paste the repository URL: `https://github.com/<username>/<repo>.git`
4. For a private repo, click **Add** under **Credentials**, choose **Username with password**, and use a GitHub **personal access token** as the password.
5. Set **Branch Specifier** to `*/main`.
6. Add an **Execute shell** step:

```bash
ls -la
```

7. Click **Save** → **Build Now**. The console output shows the clone and the repo files.

### Build automatically on every push (webhook)

1. In the job, under **Build Triggers**, check **GitHub hook trigger for GITScm polling** and save.
2. In GitHub, open the repo → **Settings** → **Webhooks** → **Add webhook**.
3. Set:
   - **Payload URL:** `http://<your-server-ip>:8080/github-webhook/` (keep the last `/`)
   - **Content type:** `application/json`
   - **Events:** Just the push event
4. Click **Add webhook**, run the job once manually, then push a commit.

> GitHub must be able to reach your server. If port `8080` is limited to your IP, also allow GitHub's webhook IP ranges (listed under `hooks` at `https://api.github.com/meta`). If Jenkins runs on `localhost`, use **Poll SCM** instead.

## 9. Email Notifications

Jenkins can email you when a build fails or succeeds. The **Email Extension** plugin supports both.

### Step 1: Create a Gmail App Password

Turn on 2-Step Verification in your Google account, then create an **App Password**.

### Step 2: Configure SMTP

1. Install **Email Extension** from **Manage Jenkins** → **Plugins**, if missing.
2. Go to **Manage Jenkins** → **System** → **Extended E-mail Notification**.
3. Set:
   - **SMTP server:** `smtp.gmail.com`
   - **SMTP port:** `465`
   - Under **Advanced**, check **Use SSL**
   - **Credentials:** your Gmail address and App Password
4. Under **Jenkins Location**, set **System Admin e-mail address** to the same Gmail address.
5. Click **Save**.

### Step 3: Add the notification to a job

1. Open the job → **Configure**.
2. Under **Post-build Actions**, add **Editable Email Notification**.
3. Set **Project Recipient List** to your email.
4. Set **Default Subject**:

```text
$PROJECT_NAME - Build #$BUILD_NUMBER - $BUILD_STATUS
```

5. Set **Default Content**:

```text
Job: $PROJECT_NAME
Status: $BUILD_STATUS
Logs: ${BUILD_URL}console
```

6. Click **Advanced Settings**. Under **Triggers**, keep or add **Failure - Any** and add **Success**, each sending to the **Recipient List**.
7. Click **Save** → **Build Now** and check your inbox.


## 10. Transfer Multiple Files to a Remote Server

Jenkins can copy build files to another server over SSH and run commands there.

### Step 1: Create an SSH key (on the Jenkins server)

```bash
sudo -u jenkins mkdir -p /var/lib/jenkins/.ssh
sudo -u jenkins ssh-keygen -t rsa -b 4096 -m PEM -f /var/lib/jenkins/.ssh/id_rsa -N ""
sudo cat /var/lib/jenkins/.ssh/id_rsa.pub
```

### Step 2: Add the public key (on the remote server)

```bash
mkdir -p ~/.ssh ~/app
nano ~/.ssh/authorized_keys   # paste the public key on a new line
chmod 700 ~/.ssh
chmod 600 ~/.ssh/authorized_keys
```

Allow port `22` on the remote server from the Jenkins server's IP.

### Step 3: Configure Jenkins

1. Install **Publish Over SSH** from **Manage Jenkins** → **Plugins**.
2. Go to **Manage Jenkins** → **System** → **Publish over SSH**.
3. Set **Path to key** to `/var/lib/jenkins/.ssh/id_rsa`.
4. Under **SSH Servers**, click **Add**:
   - **Name:** `remote-server`
   - **Hostname:** remote server IP
   - **Username:** for example `ubuntu`
   - **Remote Directory:** `/home/ubuntu`
5. Click **Test Configuration**. It should show **Success**. Save.

### Step 4: Create the job

1. Create a **Freestyle project** named `file-transfer-job`.
2. Add an **Execute shell** step to create sample files:

```bash
mkdir -p dist
echo "File one" > dist/file1.txt
echo "File two" > dist/file2.txt
echo 'print("aklkdl;aj")' > dist/script.py
```

3. Add the build step **Send files or execute commands over SSH** and set:
   - **SSH Server:** `remote-server`
   - **Source files:** `dist/**`
   - **Remove prefix:** `dist`
   - **Remote directory:** `app`
   - **Exec command:**

```bash
ls -l /home/ubuntu/app
python3 /home/ubuntu/app/script.py
```

4. Click **Save** → **Build Now**.

### Source file patterns

| Pattern | Files sent |
|---------|------------|
| `dist/**` | Everything inside `dist` |
| `*.py` | All Python files in the workspace root |
| `**/*.log` | All log files in any folder |
| `a.txt, b.txt` | Only these two files |

### Alternative: `scp` in Execute shell (no plugin)

```bash
scp -o StrictHostKeyChecking=accept-new dist/* ubuntu@<remote-ip>:/home/ubuntu/app/
```

## 11. Jenkins with Ansible

**Ansible** is an automation tool that configures servers over SSH. It needs no agent on the target server. Jenkins decides **when** to run, and Ansible defines **what** to do on the server.

### Step 1: Install Ansible (on the Jenkins server)

```bash
sudo apt update
sudo apt install -y ansible
ansible --version
```

The remote server needs Python 3, the SSH key setup from section 10, and a user with passwordless `sudo`.

### Step 2: Create the job

1. Create a **Freestyle project** named `ansible-job`.
2. Add an **Execute shell** step:

```bash
# Inventory: the servers Ansible manages
cat > inventory.ini << 'EOF'
[web]
<remote-ip> ansible_user=ubuntu ansible_ssh_common_args='-o StrictHostKeyChecking=accept-new'
EOF

# Playbook: the tasks to run
cat > playbook.yml << 'EOF'
---
- name: Set up web server
  hosts: web
  become: true
  tasks:
    - name: Install Nginx
      apt:
        name: nginx
        state: present
        update_cache: true

    - name: Start and enable Nginx
      service:
        name: nginx
        state: started
        enabled: true
EOF

ansible -i inventory.ini web -m ping
ansible-playbook -i inventory.ini playbook.yml
```

3. Replace `<remote-ip>`, click **Save** → **Build Now**.
4. Open `http://<remote-ip>` to see the Nginx page (port `80` must be open).

In real projects, keep `inventory.ini` and `playbook.yml` in the GitHub repo and run only the `ansible-playbook` command.

## 12. User Management

User management controls who can log in and what each person can do.

### Create a user

1. Go to **Manage Jenkins** → **Users** → **Create User**.
2. Enter the username, password, full name and email.
3. Click **Create User**.

Under **Manage Jenkins** → **Security**, keep **Allow users to sign up** unchecked.

### Role-based access

1. Install the **Role-based Authorization Strategy** plugin.
2. Go to **Manage Jenkins** → **Security** → **Authorization**, select **Role-Based Strategy** and save.
3. Open **Manage Jenkins** → **Manage and Assign Roles** → **Manage Roles**.
4. Create these roles:

| Role type | Role | Permissions |
|-----------|------|-------------|
| Global | `admin` | Overall/Administer |
| Global | `viewer` | Overall/Read |
| Item | `developer` (pattern `dev-.*`) | Job/Read, Job/Build, Job/Workspace |

5. Open **Assign Roles**, add the user, and give them `viewer` (global) and `developer` (item).
6. Log in as that user to verify. They should see only jobs starting with `dev-`.

> Give each user only the permissions they need.


## 13. Environment Variables

Environment variables are key-value pairs available to a build. They avoid hard-coding values in scripts.

**Syntax:** `$VARIABLE_NAME` or `${VARIABLE_NAME}`

### Built-in variables

| Variable | Value |
|----------|-------|
| `JOB_NAME` | Name of the job |
| `BUILD_NUMBER` | Current build number |
| `BUILD_URL` | Link to the build |
| `WORKSPACE` | Path of the job workspace |
| `JENKINS_URL` | Jenkins server URL |
| `NODE_NAME` | Machine running the build |
| `GIT_BRANCH` | Branch being built (Git jobs) |
| `GIT_COMMIT` | Commit hash being built (Git jobs) |

```bash
echo "Job: $JOB_NAME"
echo "Build: $BUILD_NUMBER"
echo "Workspace: $WORKSPACE"
```

To see all variables:

```bash
printenv | sort
```

### Global variables (all jobs)

1. Go to **Manage Jenkins** → **System** → **Global properties**.
2. Check **Environment variables** and click **Add**.
3. Set **Name** to `APP_ENV` and **Value** to `production`.
4. Click **Save**, then use it in any job:

```bash
echo "Environment: $APP_ENV"
```

### Local variables (one step)

```bash
APP_NAME="my-app"
export APP_PORT=3000
echo "$APP_NAME runs on port $APP_PORT"
```

These last only for that shell step.

### Secret variables

Never write passwords or tokens directly in a script.

1. Go to **Manage Jenkins** → **Credentials** → **System** → **Global credentials** → **Add Credentials**.
2. Choose **Secret text**, paste the value and set the ID to `api-token`.
3. In the job, under **Build Environment** (**Environment** in newer versions), check **Use secret text(s) or file(s)**.
4. Add a **Secret text** binding with variable `API_TOKEN` and credential `api-token`.
5. Use it in the shell step:

```bash
echo "Token is $API_TOKEN"
```

The console shows `Token is ****`. Masking is not complete protection, so do not print secrets in real jobs.


## 14. Jenkins Pipeline

A **pipeline** defines the whole CI/CD process as code, divided into stages.

```text
pipeline → agent → stages → stage → steps
```

### Two ways to define a pipeline

| Option | Where the code lives | Use |
|--------|----------------------|-----|
| Pipeline script | Written in the Jenkins UI | Learning and testing |
| Pipeline script from SCM | `Jenkinsfile` in the Git repo | Real projects (versioned with the code) |

### Pipeline script

1. Click **New Item**, enter `pipeline-job`, select **Pipeline** and click **OK**.
2. Under **Pipeline** → **Definition**, select **Pipeline script**.
3. Paste the code below, click **Save** → **Build Now**.

```groovy
pipeline {
    agent any
    stages {
        stage('Hello') {
            steps {
                echo 'Hello from Pipeline'
            }
        }
    }
}
```

### Pipeline script from SCM

1. Add a file named `Jenkinsfile` to the root of your repo.
2. In the job, set **Definition** to **Pipeline script from SCM**.
3. Set **SCM** to **Git**, add the repo URL and credentials.
4. Set **Branch** to `*/main` and **Script Path** to `Jenkinsfile`.
5. Click **Save** → **Build Now**.

## 15. Multiple Stages and Steps

```groovy
pipeline {
    agent any
    stages {
        stage('Build') {
            steps {
                echo 'Building...'
                sh 'echo "print(\'aklkdl;aj\')" > script.py'
            }
        }
        stage('Test') {
            steps {
                sh '''
                    python3 --version
                    python3 script.py
                '''
            }
        }
        stage('Deploy') {
            steps {
                echo 'Deploying...'
            }
        }
    }
}
```

Stages run in order. If one fails, the later stages are skipped.

## 16. Retry

`retry` runs a block again if it fails. The number is the total attempts.

```groovy
stage('Download') {
    steps {
        retry(3) {
            sh 'curl -f https://example.com'
        }
    }
}
```

## 17. Timeout

`timeout` aborts a block that runs too long.

```groovy
stage('Long Task') {
    steps {
        timeout(time: 1, unit: 'MINUTES') {
            sh 'sleep 30'
        }
    }
}
```

**Retry with timeout** (each attempt gets 20 seconds):

```groovy
steps {
    retry(3) {
        timeout(time: 20, unit: 'SECONDS') {
            sh 'sleep 5'
        }
    }
}
```

**For the whole pipeline**, add this below `agent`:

```groovy
options {
    timeout(time: 10, unit: 'MINUTES')
}
```

## 18. Credentials

Credentials store passwords, tokens and keys securely.

**Path:** **Manage Jenkins** → **Credentials** → **System** → **Global credentials (unrestricted)** → **Add Credentials**

| Kind | Use |
|------|-----|
| Username with password | GitHub token, Docker Hub |
| Secret text | API keys |
| SSH Username with private key | Remote servers |
| Secret file | `.env` or config files |

Give each credential a clear **ID**, because the pipeline refers to it by that ID.

## 19. Environment Variables in Pipeline

Create `api-token` (Secret text) and `docker-creds` (Username with password) first.

```groovy
pipeline {
    agent any
    environment {
        APP_NAME  = 'my-app'                     // all stages
        API_TOKEN = credentials('api-token')     // secret text
        DOCKER    = credentials('docker-creds')  // gives DOCKER_USR and DOCKER_PSW
    }
    stages {
        stage('Print') {
            environment {
                STAGE_ENV = 'test'               // this stage only
            }
            steps {
                sh 'echo "$APP_NAME - $STAGE_ENV - build $BUILD_NUMBER"'
                sh 'echo "User: $DOCKER_USR"'
            }
        }
    }
}
```

> Use single quotes in `sh` when using secrets, so the shell reads them and Groovy does not.

## 20. Other Important Topics

### Parameters, triggers and post actions

```groovy
pipeline {
    agent any
    parameters {
        choice(name: 'ENVIRONMENT', choices: ['dev', 'test', 'prod'], description: 'Target')
    }
    triggers {
        githubPush()
    }
    stages {
        stage('Deploy') {
            when {
                expression { params.ENVIRONMENT == 'prod' }
            }
            steps {
                echo 'Deploying to production'
            }
        }
    }
    post {
        success { echo 'Build passed' }
        failure {
            emailext to: 'you@example.com',
                     subject: "Failed: ${env.JOB_NAME} #${env.BUILD_NUMBER}",
                     body: "Logs: ${env.BUILD_URL}console"
        }
        always { cleanWs() }
    }
}
```

`cleanWs()` needs the **Workspace Cleanup** plugin. Run the job once so Jenkins registers the parameters and trigger.

### Best practices

- Keep the `Jenkinsfile` in Git
- Back up `/var/lib/jenkins`
- Keep Jenkins and plugins updated
- Use agents for builds instead of the built-in node
- Use **Pipeline Syntax** (link in the job) to generate step code
