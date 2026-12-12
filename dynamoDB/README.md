# Serverless Data Management on AWS: DynamoDB + Lambda (Insert, Retrieve, Delete)

![AWS](https://img.shields.io/badge/AWS-Cloud-orange) ![DynamoDB](https://img.shields.io/badge/Amazon-DynamoDB-blue) ![Lambda](https://img.shields.io/badge/AWS-Lambda-yellow) ![Python](https://img.shields.io/badge/Python-3.12-green)

A hands-on **serverless cloud project** built entirely in the AWS Management Console. It uses **Amazon DynamoDB** as the NoSQL database and **three AWS Lambda functions** to insert, retrieve, and delete records, with no servers to manage.

**Skills demonstrated:** AWS Console, DynamoDB table design, AWS Lambda (Python / boto3), IAM roles and permissions, CloudWatch logging, serverless architecture.

---

## What are DynamoDB and Lambda?

### Amazon DynamoDB

**Amazon DynamoDB** is a fully managed **NoSQL database** service from AWS. Instead of tables with fixed columns like a traditional SQL database, it stores data as **items** (like rows) made of flexible **attributes**, and every item is identified by a **primary key** (here, `db_id`). It is fast (single-digit millisecond responses), scales automatically, and you don't have to install, patch, or manage any database servers.

### AWS Lambda

**AWS Lambda** is a **serverless compute** service. You upload a small piece of code (a _function_), and AWS runs it only when it is triggered, for example by a test event, an API call, or a file upload. You pay only for the time your code runs, and there are no servers to provision or maintain.

### How they work together

Lambda functions hold the logic (insert, read, delete), and DynamoDB stores the data. Each function uses the `boto3` library (the AWS SDK for Python) to talk to the table, and an **IAM role** gives the functions permission to do so.

---

## Project Overview

| Function         | Purpose                                    | DynamoDB operation  |
| ---------------- | ------------------------------------------ | ------------------- |
| `insert-data-db` | Adds a new record to the table             | `put_item`          |
| `get-data-db`    | Retrieves one record by ID, or all records | `get_item` / `scan` |
| `delete-data-db` | Deletes a record by ID                     | `delete_item`       |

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
- [Troubleshooting](#troubleshooting)
- [Cleanup](#cleanup)
- [Project Structure](#project-structure)

---

## Architecture

```
 Test Event  ──►  insert-data-db (Lambda)  ──►  ┐
 Test Event  ──►  get-data-db    (Lambda)  ◄──► ├─ DynamoDB Table (db-demo)
 Test Event  ──►  delete-data-db (Lambda)  ──►  ┘
```

> 📷 **Screenshot placeholder: Architecture diagram (optional)**
>
> ![Architecture](docs/images/db-lambda-archi.png)

---

## Prerequisites

- An active **AWS account**
- Access to the **AWS Management Console**
- Basic familiarity with Python (the Lambda functions use Python and `boto3`, which is pre-installed in Lambda)

**Names used in this project** (you can change them, just keep them consistent):

| Resource        | Name                                                     |
| --------------- | -------------------------------------------------------- |
| DynamoDB table  | `db-demo`                                                |
| Partition key   | `db_id` (String)                                         |
| Insert function | `insert-data-db`                                         |
| Get function    | `get-data-db`                                            |
| Delete function | `delete-data-db`                                         |
| IAM role        | `LambdaDynamoDBRole`                                     |
| Region          | Choose one (e.g. `ap-southeast-2`) and use it everywhere |

---

## Step 1: Create the DynamoDB Table

1. Sign in to the [AWS Console](https://console.aws.amazon.com/) and select your **Region** (top-right).
2. Search for **DynamoDB** and open it.
3. In the left menu, click **Tables → Create table**.
4. Fill in:
   - **Table name:** `db-demo`
   - **Partition key:** `db_id` → type **String**
   - Leave the sort key empty.
5. Under **Table settings**, keep **Default settings** (On-demand capacity is a good, cheap choice for learning).
6. Click **Create table** and wait until the status becomes **Active**.

> 📷 **Screenshot placeholder: Table showing Active status**
>
> ![Table Active](docs/images/db-creation.jpeg)

---

## Step 2: Create an IAM Role for Lambda

Lambda needs permission to read, write, and delete items in DynamoDB. By default, a new Lambda function only gets permission to write logs, so without this step you would get an `AccessDeniedException` when the function tries to use the table.

1. Open the **IAM** service → **Roles → Create role**.
2. **Trusted entity type:** AWS service → **Use case:** Lambda → **Next**.
3. Attach these policies:
   - `AmazonDynamoDBFullAccess` _(fine for learning; use a least-privilege policy in production)_
   - `AWSLambdaBasicExecutionRole` _(lets Lambda write logs to CloudWatch)_
4. **Role name:** `LambdaDynamoDBRole` → **Create role**.
5. Attach the role to each function under **Configuration → Permissions → Edit → Use an existing role**.

> 📷 **Screenshot placeholder: IAM role with attached policies**
>
> `![IAM Role](screenshots/03-iam-role.png)`

> **Note:** Some AWS accounts (for example training or sandbox accounts) already provide a broad role such as `PowerUserRole` (policy `PowerUserAccess`), which also allows DynamoDB access. That is why a function can work without adding permissions yourself. A dedicated role with only the permissions needed is the better practice.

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
      "Resource": "arn:aws:dynamodb:<REGION>:<ACCOUNT_ID>:table/db-demo"
    }
  ]
}
```

---

## Step 3: Create the Insert Lambda Function

1. Open the **Lambda** service → **Create function**.
2. Choose **Author from scratch**:
   - **Function name:** `insert-data-db`
   - **Runtime:** Python (latest available version)
   - **Permissions → Change default execution role → Use an existing role:** `LambdaDynamoDBRole`
3. Click **Create function**.
4. In the **Code** tab, replace the contents of `lambda_function.py` with the code below, then click **Deploy**.

```python
import json
import boto3

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table('db-demo')


def lambda_handler(event, context):
    table.put_item(Item={
        'db_id': event["db_id"],
        'name': event["name"],
        'email': event["email"]
    })

    return {
        'statusCode': 200,
        'body': json.dumps('Data inserted successfully')
    }
```

The values come from the test event, so you can insert different records without editing the code.

> 📷 **Screenshot placeholder: Create function page**
>
> ![Create Insert Function](docs/images/lam1-created.jpeg)

> 📷 **Screenshot placeholder: Insert function code deployed**
>
> ![Insert Function Code](docs/images/lamb1-code.jpeg)

---

## Step 4: Create the Get Lambda Function

Create a second function the same way:

- **Function name:** `get-data-db`
- **Runtime:** Python (latest available version)
- **Execution role:** `LambdaDynamoDBRole`

Paste this code and click **Deploy**:

```python
import json
import boto3
from decimal import Decimal

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table('db-demo')


# DynamoDB returns numbers as Decimal, which json.dumps can't handle by default
def decimal_default(obj):
    if isinstance(obj, Decimal):
        return int(obj) if obj % 1 == 0 else float(obj)
    raise TypeError


def lambda_handler(event, context):
    # If a db_id is given, fetch that one item. Otherwise return all items.
    db_id = event.get("db_id")

    if db_id:
        response = table.get_item(Key={'db_id': db_id})
        item = response.get('Item')

        if not item:
            return {
                'statusCode': 404,
                'body': json.dumps({'message': 'Item not found'})
            }
        result = item
    else:
        response = table.scan()
        result = response.get('Items', [])

    return {
        'statusCode': 200,
        'body': json.dumps(result, default=decimal_default)
    }
```

> 📷 **Screenshot placeholder: Get function code deployed**
>
> ![Get Function Code](docs/images/get-lem-code.jpeg)

---

## Step 5: Create the Delete Lambda Function

Create a third function:

- **Function name:** `delete-data-db`
- **Runtime:** Python (latest available version)
- **Execution role:** `LambdaDynamoDBRole`

Paste this code and click **Deploy**:

```python
import json
import boto3
from botocore.exceptions import ClientError

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table('db-demo')


def lambda_handler(event, context):
    db_id = event.get("db_id")

    if not db_id:
        return {
            'statusCode': 400,
            'body': json.dumps({'message': 'db_id is required'})
        }

    try:
        # The condition makes DynamoDB report an error if the item doesn't exist
        table.delete_item(
            Key={'db_id': db_id},
            ConditionExpression='attribute_exists(db_id)'
        )
    except ClientError as e:
        if e.response['Error']['Code'] == 'ConditionalCheckFailedException':
            return {
                'statusCode': 404,
                'body': json.dumps({'message': 'Item not found'})
            }
        raise

    return {
        'statusCode': 200,
        'body': json.dumps(f'Item with db_id {db_id} deleted successfully')
    }
```

---

## Step 6: Test the Functions

For each function, open it → **Test** tab → **Create new test event**, paste the JSON below, save, and click **Test**.

### Test `insert-data-db`

Test event name: `insertTest`

```json
{
  "db_id": "1",
  "name": "Rahul Sharma",
  "email": "rahul@example.com"
}
```

Expected result: `statusCode: 200` and _"Data inserted successfully"_.

### Test `get-data-db`

Test event name: `getOneTest`

```json
{
  "db_id": "1"
}
```

### Test `delete-data-db`

Test event name: `deleteTest`

```json
{
  "db_id": "1"
}
```

---

## Step 7: Verify Data in DynamoDB

1. Go to **DynamoDB → Tables → `db-demo`**.
2. Click **Explore table items**.
3. After inserting, your record(s) should be listed. After running the delete function, the deleted record should no longer appear.

> 📷 **Screenshot placeholder: Items in DynamoDB table (after insert)**
>
> ![DynamoDB Items](docs/images/inserted-data.jpeg)

---

## Troubleshooting

| Problem                                           | Likely cause / fix                                                                                                             |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `ParamValidationError: Unknown parameter "key"`   | boto3 parameter names are case-sensitive. Use `Key=`, not `key=`.                                                              |
| `KeyError: 'db_id'` (or `name` / `email`)         | The test event is missing a field the insert code reads. Include `db_id`, `name` and `email`.                                  |
| `AccessDeniedException`                           | The Lambda role is missing DynamoDB permissions (including `DeleteItem` for the delete function). Re-check Step 2.             |
| `ResourceNotFoundException`                       | Table name or region doesn't match. Confirm the name in the code is `db-demo` and the Lambda and table are in the same region. |
| Key type validation error                         | `db_id` must match the key type of the table. If the key is a String, pass `"1"`, not `1`.                                     |
| Get or delete returns `404 Item not found`        | No item exists with that `db_id`. Insert one first, or it may already have been deleted.                                       |
| `Object of type Decimal is not JSON serializable` | Use the `decimal_default` helper shown in `get-data-db`.                                                                       |
| Changes not taking effect                         | Click **Deploy** after editing code in the Lambda console.                                                                     |
| No logs                                           | Check **CloudWatch → Log groups → `/aws/lambda/<function-name>`**.                                                             |

---

## Cleanup

To avoid unexpected charges, delete the resources when you're done:

1. **Lambda:** delete `insert-data-db`, `get-data-db`, and `delete-data-db`.
2. **DynamoDB:** delete the `db-demo` table.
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
