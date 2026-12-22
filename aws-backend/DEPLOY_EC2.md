# Movie Magic – Public AWS EC2 Deployment Guide

> **Important Status Note:** The deployment scripts in this folder are ready for production deployment, but your site is **not publicly live on AWS EC2 yet** until you complete these steps in your AWS account.

## Architecture Overview
- **Public Entry:** Nginx (ports `80` / `443`) serves the built React frontend (`/dist`) and reverse-proxies `/api/*` to Gunicorn.
- **Backend Server:** Python Flask + Boto3 running under Gunicorn (`systemd` service).
- **Database:** Amazon DynamoDB (`movie_magic_users`, `movie_magic_bookings`, `movie_magic_seat_locks`) using `TransactWriteItems` conditional writes to prevent double bookings across users and servers.
- **Notifications:** Amazon SNS topic publishes booking confirmations to email subscribers.
- **Authentication:** EC2 IAM Role (zero hardcoded AWS access keys or secret keys).

---

## Step 1: Create IAM Role for EC2
1. Open **AWS Console → IAM → Roles → Create role**.
2. Select **AWS service → EC2**.
3. Attach a custom policy using `aws-backend/iam-policy.json` (replace `ACCOUNT_ID` and region if needed).
4. Name the role `MovieMagicEC2Role`.

## Step 2: Create Amazon SNS Topic
1. Open **AWS Console → Amazon SNS → Topics → Create topic** (Standard).
2. Name it `movie-magic-booking-confirmations`.
3. Create an **Email** subscription with your address and confirm the verification email.
4. Copy the Topic ARN (used in `/etc/movie-magic.env` as `SNS_TOPIC_ARN`).

## Step 3: Launch EC2 Instance & Configure Security Group
1. Launch an **Ubuntu 24.04 LTS** instance (`t3.small` or `t2.micro`).
2. Attach the **`MovieMagicEC2Role`** IAM Role under *Advanced details → IAM instance profile*.
3. Configure Security Group inbound rules:
   - **HTTP (TCP 80):** `0.0.0.0/0` (public access)
   - **HTTPS (TCP 443):** `0.0.0.0/0` (public SSL access)
   - **SSH (TCP 22):** *Your IP only*

## Step 4: Install Dependencies & Deploy App
```bash
sudo apt update && sudo apt install -y python3-venv python3-pip nginx nodejs npm git

# Place project in /opt/movie-magic
cd /opt/movie-magic
npm install
npm run build

# Setup Python virtualenv
python3 -m venv venv
source venv/bin/activate
pip install -r aws-backend/requirements.txt

# Provision DynamoDB tables using the EC2 IAM Role
python3 aws-backend/db_setup.py
```

## Step 5: Configure Environment File (No AWS Keys!)
```bash
sudo tee /etc/movie-magic.env > /dev/null <<'EOF'
FLASK_SECRET_KEY=replace-with-openssl-rand-hex-32
SNS_TOPIC_ARN=arn:aws:sns:ap-south-1:ACCOUNT_ID:movie-magic-booking-confirmations
EOF
sudo chmod 600 /etc/movie-magic.env
```

## Step 6: Start Gunicorn & Nginx
```bash
sudo cp aws-backend/moviemagic.service /etc/systemd/system/moviemagic.service
sudo systemctl daemon-reload
sudo systemctl enable --now moviemagic

sudo cp aws-backend/nginx.conf /etc/nginx/sites-available/movie-magic
sudo ln -sf /etc/nginx/sites-available/movie-magic /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

## Step 7: Enable HTTPS (Free Let's Encrypt SSL)
If you point a custom domain (e.g., `tickets.yourdomain.com`) to your EC2 Elastic IP:
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d tickets.yourdomain.com
```

Once complete, anyone from any city can open `https://tickets.yourdomain.com` (or `http://<EC2_PUBLIC_IP>`) on mobile or desktop browsers to register, browse movies, select seats, and book tickets.
