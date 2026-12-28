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
