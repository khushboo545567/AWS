# Serverless Data Management on AWS: DynamoDB + Lambda (Insert, Retrieve, Delete)

![AWS](https://img.shields.io/badge/AWS-Cloud-orange) ![DynamoDB](https://img.shields.io/badge/Amazon-DynamoDB-blue) ![Lambda](https://img.shields.io/badge/AWS-Lambda-yellow) ![Python](https://img.shields.io/badge/Python-3.12-green)

A hands-on **serverless cloud project** built entirely on AWS. It uses **Amazon DynamoDB** as the NoSQL database and **three AWS Lambda functions** to insert, retrieve, and delete records, with no servers to manage.

**Skills demonstrated:** AWS Console, DynamoDB table design, AWS Lambda (Python / boto3), IAM roles and permissions, CloudWatch logging, AWS CLI, serverless architecture.

---

## What are DynamoDB and Lambda?

### Amazon DynamoDB
**Amazon DynamoDB** is a fully managed **NoSQL database** service from AWS. Instead of tables with fixed columns like a traditional SQL database, it stores data as **items** (like rows) made of flexible **attributes**, and every item is identified by a **primary key** (here, `userId`). It is fast (single-digit millisecond responses), scales automatically, and you don't have to install, patch, or manage any database servers.

### AWS Lambda
**AWS Lambda** is a **serverless compute** service. You upload a small piece of code (a *function*), and AWS runs it only when it is triggered, for example by a test event, an API call, or a file upload. You pay only for the time your code runs, and there are no servers to provision or maintain.

### How they work together
Lambda functions hold the logic (insert, read, delete), and DynamoDB stores the data. Each function uses the `boto3` library (the AWS SDK for Python) to talk to the table, and an **IAM role** gives the functions permission to do so.

---

## Project Overview

| Function | Purpose | DynamoDB operation |
|---|---|---|
| `InsertDataFunction` | Adds a new record to the table | `put_item` |
| `GetDataFunction` | Retrieves one record by ID, or all records | `get_item` / `scan` |
| `DeleteDataFunction` | Deletes a record by ID | `delete_item` |

## Table of Contents

- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Step 1: Create the DynamoDB Table](#step-1-create-the-dynamodb-table)
- [Step 2: Create an IAM Role for Lambda](#step-2-create-an-iam-role-for-lambda)
- [Step 3: Create the Insert Lambda Function](#step-3-create-the-insert-lambda-function)
- [Step 4: Create the Get Lambda Function](#step-4-create-the-get-lambda-function)
- [Step 5: Create the Delete Lambda Function](#step-5-create-the-delete-lambda-function)
- [Step 6: Test the Functions](#step-6-test-the-functions)
- [Step 7: Verify Data in DynamoDB](#step-7-verify-data-in-dynamodb)
- [Optional: AWS CLI Commands](#optional-aws-cli-commands)
- [Troubleshooting](#troubleshooting)
- [Cleanup](#cleanup)
- [Project Structure](#project-structure)

---

## Architecture

```
 Test Event / API  ──►  InsertDataFunction (Lambda)  ──►  ┐
 Test Event / API  ──►  GetDataFunction    (Lambda)  ◄──► ├─ DynamoDB Table (UserData)
 Test Event / API  ──►  DeleteDataFunction (Lambda)  ──►  ┘
```

> 📷 **Screenshot placeholder: Architecture diagram (optional)**
>
> `![Architecture](screenshots/00-architecture.png)`

---

## Prerequisites

- An active **AWS account**
- Access to the **AWS Management Console**
- Basic familiarity with Python (the Lambda functions use **Python 3.12** and `boto3`, which is pre-installed in Lambda)
- *(Optional)* [AWS CLI](https://aws.amazon.com/cli/) installed and configured with `aws configure`

**Names used in this project** (you can change them, just keep them consistent):

| Resource | Name |
|---|---|
| DynamoDB table | `UserData` |
| Partition key | `userId` (String) |
| Insert function | `InsertDataFunction` |
| Get function | `GetDataFunction` |
| Delete function | `DeleteDataFunction` |
| IAM role | `LambdaDynamoDBRole` |
| Region | Choose one (e.g. `ap-south-1`) and use it everywhere |

---

## Step 1: Create the DynamoDB Table

1. Sign in to the [AWS Console](https://console.aws.amazon.com/) and select your **Region** (top-right).
2. Search for **DynamoDB** and open it.
3. In the left menu, click **Tables → Create table**.
4. Fill in:
   - **Table name:** `UserData`
   - **Partition key:** `userId` → type **String**
   - Leave the sort key empty.
5. Under **Table settings**, keep **Default settings** (On-demand capacity is a good, cheap choice for learning).
6. Click **Create table** and wait until the status becomes **Active**.

> 📷 **Screenshot placeholder: Create table form**
>
> `![Create DynamoDB Table](screenshots/01-create-table.png)`

> 📷 **Screenshot placeholder: Table showing Active status**
>
> `![Table Active](screenshots/02-table-active.png)`

---

## Step 2: Create an IAM Role for Lambda

Lambda needs permission to read, write, and delete items in DynamoDB.

1. Open the **IAM** service → **Roles → Create role**.
2. **Trusted entity type:** AWS service → **Use case:** Lambda → **Next**.
3. Attach these policies:
   - `AmazonDynamoDBFullAccess` *(fine for learning; use a least-privilege policy in production)*
   - `AWSLambdaBasicExecutionRole` *(lets Lambda write logs to CloudWatch)*
4. **Role name:** `LambdaDynamoDBRole` → **Create role**.

> 📷 **Screenshot placeholder: IAM role with attached policies**
>
> `![IAM Role](screenshots/03-iam-role.png)`

**Least-privilege alternative (recommended for real projects):** instead of `AmazonDynamoDBFullAccess`, attach an inline policy like this (replace the region and account ID):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "dynamodb:PutItem",
        "dynamodb:GetItem",
        "dynamodb:Scan",
        "dynamodb:DeleteItem"
      ],
      "Resource": "arn:aws:dynamodb:<REGION>:<ACCOUNT_ID>:table/UserData"
    }
  ]
}
```

---

## Step 3: Create the Insert Lambda Function

1. Open the **Lambda** service → **Create function**.
2. Choose **Author from scratch**:
   - **Function name:** `InsertDataFunction`
   - **Runtime:** Python 3.12
   - **Permissions → Change default execution role → Use an existing role:** `LambdaDynamoDBRole`
3. Click **Create function**.
4. In the **Code** tab, replace the contents of `lambda_function.py` with the code below, then click **Deploy**.

```python
import json
import boto3

dynamodb = boto3.resource("dynamodb")
table = dynamodb.Table("UserData")  # change if your table name is different


def lambda_handler(event, context):
    try:
        # Works with both a direct test event and API Gateway (body as string)
        data = json.loads(event["body"]) if "body" in event else event

        if "userId" not in data:
            return {
                "statusCode": 400,
                "body": json.dumps({"message": "userId is required"})
            }

        table.put_item(Item=data)

        return {
            "statusCode": 200,
            "body": json.dumps({"message": "Data inserted successfully", "item": data})
        }

    except Exception as e:
        return {
            "statusCode": 500,
            "body": json.dumps({"error": str(e)})
        }
```

> 📷 **Screenshot placeholder: Create function page**
>
> `![Create Insert Function](screenshots/04-create-insert-function.png)`

> 📷 **Screenshot placeholder: Insert function code deployed**
>
> `![Insert Function Code](screenshots/05-insert-function-code.png)`

---

## Step 4: Create the Get Lambda Function

Repeat the same steps as above with these changes:

- **Function name:** `GetDataFunction`
- **Runtime:** Python 3.12
- **Execution role:** `LambdaDynamoDBRole`

Paste this code and click **Deploy**:

```python
import json
import boto3
from decimal import Decimal

dynamodb = boto3.resource("dynamodb")
table = dynamodb.Table("UserData")  # change if your table name is different


# DynamoDB returns numbers as Decimal, which json can't serialize by default
def decimal_default(obj):
    if isinstance(obj, Decimal):
        return int(obj) if obj % 1 == 0 else float(obj)
    raise TypeError


def lambda_handler(event, context):
    try:
        # If a userId is given, fetch that one item. Otherwise return all items.
        user_id = event.get("userId")

        if user_id:
            response = table.get_item(Key={"userId": user_id})
            result = response.get("Item", {})
        else:
            response = table.scan()
            result = response.get("Items", [])

        return {
            "statusCode": 200,
            "body": json.dumps(result, default=decimal_default)
        }

    except Exception as e:
        return {
            "statusCode": 500,
            "body": json.dumps({"error": str(e)})
        }
```

> 📷 **Screenshot placeholder: Get function code deployed**
>
> `![Get Function Code](screenshots/06-get-function-code.png)`

---

## Step 5: Create the Delete Lambda Function

Create a third function in the same way:

- **Function name:** `DeleteDataFunction`
- **Runtime:** Python 3.12
- **Execution role:** `LambdaDynamoDBRole`

Paste this code and click **Deploy**:

```python
import json
import boto3
from botocore.exceptions import ClientError

dynamodb = boto3.resource("dynamodb")
table = dynamodb.Table("UserData")  # change if your table name is different


def lambda_handler(event, context):
    try:
        # Works with both a direct test event and API Gateway (body as string)
        data = json.loads(event["body"]) if "body" in event else event
        user_id = data.get("userId")

        if not user_id:
            return {
                "statusCode": 400,
                "body": json.dumps({"message": "userId is required"})
            }

        # The condition makes DynamoDB report an error if the item doesn't exist
        table.delete_item(
            Key={"userId": user_id},
            ConditionExpression="attribute_exists(userId)"
        )

        return {
            "statusCode": 200,
            "body": json.dumps({"message": f"Item with userId {user_id} deleted successfully"})
        }

    except ClientError as e:
        if e.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return {
                "statusCode": 404,
                "body": json.dumps({"message": "Item not found"})
            }
        return {
            "statusCode": 500,
            "body": json.dumps({"error": str(e)})
        }

    except Exception as e:
        return {
            "statusCode": 500,
            "body": json.dumps({"error": str(e)})
        }
```

> 📷 **Screenshot placeholder: Delete function code deployed**
>
> `![Delete Function Code](screenshots/07-delete-function-code.png)`

> 📷 **Screenshot placeholder: All three functions listed in the Lambda console**
>
> `![Lambda Functions List](screenshots/08-lambda-functions-list.png)`

---

## Step 6: Test the Functions

### Test `InsertDataFunction`

1. Open `InsertDataFunction` → **Test** tab.
2. **Create new test event**, name it `insertTest`, and use:

```json
{
  "userId": "101",
  "name": "Rahul Sharma",
  "email": "rahul@example.com",
  "age": 25
}
```

3. Click **Test**. You should see `statusCode: 200` and *"Data inserted successfully"*.

> 📷 **Screenshot placeholder: Insert test result (success)**
>
> `![Insert Test Result](screenshots/09-insert-test-result.png)`

### Test `GetDataFunction`

1. Open `GetDataFunction` → **Test** tab.
2. Create a test event named `getOneTest`:

```json
{
  "userId": "101"
}
```

3. Click **Test**. You should get back the item you just inserted.
4. To fetch **all** records, create another test event named `getAllTest` with an empty body:

```json
{}
```

> 📷 **Screenshot placeholder: Get test result**
>
> `![Get Test Result](screenshots/10-get-test-result.png)`

### Test `DeleteDataFunction`

1. Open `DeleteDataFunction` → **Test** tab.
2. Create a test event named `deleteTest`:

```json
{
  "userId": "101"
}
```

3. Click **Test**. You should see `statusCode: 200` and *"deleted successfully"*.
4. Run it a second time: you should now get `statusCode: 404` and *"Item not found"*, which confirms the item is gone.

> 📷 **Screenshot placeholder: Delete test result**
>
> `![Delete Test Result](screenshots/11-delete-test-result.png)`

---

## Step 7: Verify Data in DynamoDB

1. Go to **DynamoDB → Tables → `UserData`**.
2. Click **Explore table items**.
3. After inserting, your record(s) should be listed. After running the delete function, the deleted record should no longer appear.

> 📷 **Screenshot placeholder: Items in DynamoDB table (after insert)**
>
> `![DynamoDB Items](screenshots/12-dynamodb-items.png)`

> 📷 **Screenshot placeholder: Items in DynamoDB table (after delete)**
>
> `![DynamoDB Items After Delete](screenshots/13-dynamodb-after-delete.png)`

---

## Optional: AWS CLI Commands

The whole project can be done from the console, but these commands are handy for testing. Make sure you've run `aws configure` first.

**Create the table:**

```bash
aws dynamodb create-table \
  --table-name UserData \
  --attribute-definitions AttributeName=userId,AttributeType=S \
  --key-schema AttributeName=userId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --region ap-south-1
```

**Invoke the insert function:**

```bash
aws lambda invoke \
  --function-name InsertDataFunction \
  --cli-binary-format raw-in-base64-out \
  --payload '{"userId":"102","name":"Priya","email":"priya@example.com","age":28}' \
  --region ap-south-1 \
  response.json

cat response.json
```

**Invoke the get function:**

```bash
aws lambda invoke \
  --function-name GetDataFunction \
  --cli-binary-format raw-in-base64-out \
  --payload '{"userId":"102"}' \
  --region ap-south-1 \
  response.json

cat response.json
```

**Invoke the delete function:**

```bash
aws lambda invoke \
  --function-name DeleteDataFunction \
  --cli-binary-format raw-in-base64-out \
  --payload '{"userId":"102"}' \
  --region ap-south-1 \
  response.json

cat response.json
```

**Scan the table directly:**

```bash
aws dynamodb scan --table-name UserData --region ap-south-1
```

---

## Troubleshooting

| Problem | Likely cause / fix |
|---|---|
| `AccessDeniedException` | The Lambda role is missing DynamoDB permissions (including `DeleteItem` for the delete function). Re-check Step 2. |
| `ResourceNotFoundException` | Table name or region doesn't match. Confirm the name in the code is `UserData` and the Lambda and table are in the same region. |
| `Missing the key userId` / validation error | The item must include the partition key `userId` exactly as spelled (case-sensitive) and as a **string**. |
| Delete returns `404 Item not found` | No item exists with that `userId`. It may already have been deleted. |
| `Object of type Decimal is not JSON serializable` | Use the `decimal_default` helper shown in `GetDataFunction`. |
| Changes not taking effect | Click **Deploy** after editing code in the Lambda console. |
| No logs | Check **CloudWatch → Log groups → `/aws/lambda/<function-name>`**. |

---

## Cleanup

To avoid unexpected charges, delete the resources when you're done:

1. **Lambda:** delete `InsertDataFunction`, `GetDataFunction`, and `DeleteDataFunction`.
2. **DynamoDB:** delete the `UserData` table.
3. **IAM:** delete the `LambdaDynamoDBRole` role.
4. **CloudWatch:** delete the related log groups (optional).

---

## Project Structure

```
.
├── README.md
├── lambda/
│   ├── insert_data.py
│   ├── get_data.py
│   └── delete_data.py
└── screenshots/
    ├── 00-architecture.png
    ├── 01-create-table.png
    ├── 02-table-active.png
    ├── 03-iam-role.png
    ├── 04-create-insert-function.png
    ├── 05-insert-function-code.png
    ├── 06-get-function-code.png
    ├── 07-delete-function-code.png
    ├── 08-lambda-functions-list.png
    ├── 09-insert-test-result.png
    ├── 10-get-test-result.png
    ├── 11-delete-test-result.png
    ├── 12-dynamodb-items.png
    └── 13-dynamodb-after-delete.png
```
