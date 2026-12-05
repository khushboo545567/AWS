# AWS IAM Hands-On Practice

A practical walkthrough of **AWS Identity and Access Management (IAM)**, documenting what I built and learned while practicing in my own AWS account: creating users, writing policies, creating groups, and assigning permissions.

---

## Table of Contents

1. [What is IAM?](#what-is-iam)
2. [Project Goals](#project-goals)
3. [Architecture Overview](#architecture-overview)
4. [Lab 1: Create an IAM User](#lab-1-create-an-iam-user)
5. [Lab 2: Create a Custom Policy](#lab-2-create-a-custom-policy)
6. [Lab 3: Create Groups and Attach Policies](#lab-3-create-groups-and-attach-policies)
7. [Lab 4: Assign Users to Groups](#lab-4-assign-users-to-groups)
8. [Lab 5: Test the Permissions](#lab-5-test-the-permissions)
10. [Security Best Practices Followed](#security-best-practices-followed)
11. [Key Learnings](#key-learnings)
12. [Cleanup](#cleanup)

---

## What is IAM?

IAM is the AWS service that controls **who** can access your AWS account (authentication) and **what** they are allowed to do (authorization).

| Concept | Description |
|---|---|
| **User** | A person or application with long-term credentials |
| **Group** | A collection of users that share the same permissions |
| **Policy** | A JSON document that defines allowed or denied actions |
| **Role** | A temporary identity that can be assumed by users, services, or other accounts |
| **MFA** | Multi-Factor Authentication, an extra layer of login security |

---

## Project Goals

- Create IAM users with console and programmatic access
- Write and attach AWS managed and custom policies
- Create groups based on job function (Admins, Developers, ReadOnly)
- Assign users to groups instead of attaching policies individually
- Verify permissions by logging in as each user
- Follow the **principle of least privilege**

---

## Architecture Overview

```
                  AWS Account
                       |
        ---------------------------------
        |               |               |
   Group: Admins   Group: Developers  Group: ReadOnly
        |               |               |
  AdministratorAccess  S3 + EC2 Policy  ReadOnlyAccess
        |               |               |
     user-admin      user-dev        user-audit
```

| User | Group | Permissions |
|---|---|---|
| `user-admin` | `Admins` | Full access (AdministratorAccess) |
| `user-dev` | `Developers` | Custom policy: S3 and EC2 access |
| `user-audit` | `ReadOnly` | View-only access to all services |

---

## Lab 1: Create an IAM User

### Steps (Console)

1. Sign in to the AWS Management Console.
2. Go to **IAM > Users > Create user**.
3. Enter the user name: `user-dev`.
4. Check **Provide user access to the AWS Management Console**.
5. Choose **I want to create an IAM user** and set a custom password.
6. Check **Users must create a new password at next sign-in**.
7. Click **Next**, then **Create user**.
8. Download or copy the sign-in URL and credentials.
9. 
---

## Lab 2: Create a Custom Policy

I created a custom policy that gives developers read/write access to a specific S3 bucket and the ability to view and start/stop EC2 instances.

### Steps (Console)

1. Go to **IAM > Policies > Create policy**.
2. Select the **JSON** tab.
3. Paste the policy below.
4. Name it `DeveloperS3EC2Policy` and click **Create policy**.

### Policy JSON

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "S3BucketAccess",
      "Effect": "Allow",
      "Action": [
        "s3:ListBucket",
        "s3:GetObject",
        "s3:PutObject"
      ],
      "Resource": [
        "arn:aws:s3:::my-practice-bucket",
        "arn:aws:s3:::my-practice-bucket/*"
      ]
    },
    {
      "Sid": "EC2LimitedAccess",
      "Effect": "Allow",
      "Action": [
        "ec2:DescribeInstances",
        "ec2:StartInstances",
        "ec2:StopInstances"
      ],
      "Resource": "*"
    }
  ]
}
```

### Policy Structure Explained

| Element | Purpose |
|---|---|
| `Version` | Policy language version (always `2012-10-17`) |
| `Statement` | One or more permission rules |
| `Effect` | `Allow` or `Deny` |
| `Action` | The API calls being allowed or denied |
| `Resource` | The AWS resources the rule applies to |

---

## Lab 3: Create Groups and Attach Policies

### Steps (Console)

1. Go to **IAM > User groups > Create group**.
2. Create the following groups:

| Group | Attached Policy | Type |
|---|---|---|
| `Admins` | `AdministratorAccess` | AWS managed |
| `Developers` | `DeveloperS3EC2Policy` | Customer managed |
| `ReadOnly` | `ReadOnlyAccess` | AWS managed |

3. Under **Attach permissions policies**, search for and select the policy for each group.
4. Click **Create user group**.

---

## Lab 4: Assign Users to Groups

### Steps (Console)

1. Go to **IAM > User groups** and open the group (for example, `Developers`).
2. Open the **Users** tab and click **Add users**.
3. Select `user-dev` and click **Add users**.
4. Repeat for `user-admin` > `Admins` and `user-audit` > `ReadOnly`.

> **Why groups?** Managing permissions per group is easier and less error-prone than attaching policies to individual users. When someone changes roles, I just move them to a different group.

---

## Lab 5: Test the Permissions

I signed in as each user (using a private/incognito window) and verified access.

| User | Action Tested | Expected | Result |
|---|---|---|---|
| `user-dev` | List objects in `my-practice-bucket` | Allowed | ✅ Pass |
| `user-dev` | Stop an EC2 instance | Allowed | ✅ Pass |
| `user-dev` | Create an IAM user | Denied | ✅ Pass (Access Denied) |
| `user-audit` | View S3 buckets and EC2 instances | Allowed | ✅ Pass |
| `user-audit` | Launch an EC2 instance | Denied | ✅ Pass (Access Denied) |
| `user-admin` | Create/delete any resource | Allowed | ✅ Pass |

---

## Security Best Practices Followed

- ✅ **Least privilege:** users only get the permissions they need
- ✅ **Groups over direct attachment:** permissions are managed at the group level
- ✅ **No root account usage:** the root user is only used for initial setup
- ✅ **MFA enabled** on the root and admin accounts
- ✅ **Password reset required** at first login
- ✅ **No access keys committed to Git** (never hard-code credentials)

---

## Key Learnings

- IAM is **global**, not region-specific.
- By default, all access is **implicitly denied** until explicitly allowed.
- An explicit **Deny always overrides Allow**.
- AWS managed policies are convenient, but custom policies allow tighter control.
- Groups cannot be nested, and groups are not identities (they cannot be used as a `Principal` in a policy).
- Testing with real users is the best way to confirm that policies work as intended.

---

## Cleanup

To avoid leaving unused identities in the account:

```bash
aws iam remove-user-from-group --user-name user-dev --group-name Developers
aws iam detach-group-policy --group-name Developers \
  --policy-arn arn:aws:iam::<ACCOUNT_ID>:policy/DeveloperS3EC2Policy
aws iam delete-login-profile --user-name user-dev
aws iam delete-user --user-name user-dev
aws iam delete-group --group-name Developers
aws iam delete-policy \
  --policy-arn arn:aws:iam::<ACCOUNT_ID>:policy/DeveloperS3EC2Policy
```
