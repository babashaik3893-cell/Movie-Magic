"""
Movie Magic – Smart Ticket Booking System (AWS Production Flask Backend)
------------------------------------------------------------------------
Uses EC2 IAM Role credentials automatically via boto3's default credential chain.
NEVER hardcode AWS access keys or secret keys in source code.

Environment Variables:
  AWS_REGION              (default: ap-south-1)
  DYNAMODB_USERS_TABLE    (default: movie_magic_users)
  DYNAMODB_BOOKINGS_TABLE (default: movie_magic_bookings)
  DYNAMODB_SEATS_TABLE    (default: movie_magic_seat_locks)
  SNS_TOPIC_ARN           (optional: ARN of SNS topic for booking confirmations)
  FLASK_SECRET_KEY        (required in production; falls back to random bytes for local tests)
"""

from __future__ import annotations

import datetime as dt
import os
import re
import secrets
from decimal import Decimal
from functools import wraps
from typing import Any

import boto3
from boto3.dynamodb.conditions import Key
from botocore.exceptions import ClientError
from flask import Flask, jsonify, request, send_from_directory, session
from werkzeug.security import check_password_hash, generate_password_hash

AWS_REGION = os.environ.get("AWS_REGION", "ap-south-1")
USERS_TABLE_NAME = os.environ.get("DYNAMODB_USERS_TABLE", "movie_magic_users")
BOOKINGS_TABLE_NAME = os.environ.get("DYNAMODB_BOOKINGS_TABLE", "movie_magic_bookings")
SEATS_TABLE_NAME = os.environ.get("DYNAMODB_SEATS_TABLE", "movie_magic_seat_locks")
SNS_TOPIC_ARN = os.environ.get("SNS_TOPIC_ARN", "")

# Boto3 automatically authenticates using the attached EC2 IAM Role (IMDSv2)
dynamodb = boto3.resource("dynamodb", region_name=AWS_REGION)
dynamodb_client = boto3.client("dynamodb", region_name=AWS_REGION)
sns_client = boto3.client("sns", region_name=AWS_REGION)

users_table = dynamodb.Table(USERS_TABLE_NAME)
bookings_table = dynamodb.Table(BOOKINGS_TABLE_NAME)
seats_table = dynamodb.Table(SEATS_TABLE_NAME)

DIST_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "dist"))
app = Flask(__name__, static_folder=DIST_DIR, static_url_path="")
app.secret_key = os.environ.get("FLASK_SECRET_KEY") or secrets.token_hex(32)
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SECURE=os.environ.get("FLASK_ENV") == "production",
    SESSION_COOKIE_SAMESITE="Lax",
)

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
SEAT_RE = re.compile(r"^[A-J](?:[1-9]|1[0-2])$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

TIER_PRICE_DELTAS = {"silver": 0, "gold": 90, "recliner": 220}
CONVENIENCE_FEE_PER_TICKET = 28
GST_RATE = 0.18
BASE_PRICE = 260


def seat_tier_for_row(seat_id: str) -> str:
    row = seat_id[0]
    if row in ("A", "B", "C"):
        return "silver"
    if row in ("D", "E", "F", "G"):
        return "gold"
    return "recliner"


def sanitize_decimal(obj: Any) -> Any:
    if isinstance(obj, list):
        return [sanitize_decimal(i) for i in obj]
    if isinstance(obj, dict):
        return {k: sanitize_decimal(v) for k, v in obj.items()}
    if isinstance(obj, Decimal):
        return int(obj) if obj % 1 == 0 else float(obj)
    return obj


def require_auth(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if "user_email" not in session:
            return jsonify({"error": "Please sign in to continue."}), 401
        return fn(*args, **kwargs)

    return wrapper


def publish_booking_confirmation(booking: dict[str, Any]) -> str:
    """Send booking confirmation via Amazon SNS using the EC2 IAM Role."""
    if not SNS_TOPIC_ARN:
        return "SNS topic ARN not configured"

    message = (
        f"Movie Magic Booking Confirmed\n"
        f"Booking ID: {booking['bookingId']}\n"
        f"Movie: {booking['movieTitle']} ({booking['format']}, {booking['language']})\n"
        f"Theatre: {booking['theatreName']} - {booking['screen']}\n"
        f"City: {booking['city']}\n"
        f"Show: {booking['showDate']} at {booking['showTime']}\n"
        f"Seats: {', '.join(booking['seats'])} ({booking['ticketCount']} ticket(s))\n"
        f"Total Paid: INR {booking['totalAmount']}\n"
        f"Status: Confirmed\n"
    )
    try:
        sns_client.publish(
            TopicArn=SNS_TOPIC_ARN,
            Subject=f"Movie Magic Ticket Confirmed – {booking['bookingId']}",
            Message=message,
            MessageAttributes={
                "recipient_email": {
                    "DataType": "String",
                    "StringValue": booking["userEmail"],
                }
            },
        )
        return "Sent via Amazon SNS"
    except ClientError as exc:
        app.logger.error("SNS publish failed: %s", exc.response.get("Error", {}).get("Message"))
        return "SNS delivery pending"


@app.get("/api/health")
def health():
    return jsonify({"ok": True, "runtime": "flask-aws-ec2"})


@app.post("/api/auth/register")
def register():
    data = request.get_json(silent=True) or {}
    full_name = str(data.get("fullName", "")).strip()[:80]
    email = str(data.get("email", "")).strip().lower()[:120]
    phone = str(data.get("phone", "")).strip()[:24]
    password = str(data.get("password", ""))
    preferred_city = str(data.get("preferredCity", "Hyderabad")).strip()[:40]

    if len(full_name) < 2 or not EMAIL_RE.match(email) or len(password) < 8:
        return jsonify({"error": "Provide a valid name, email, and 8+ character password."}), 400

    user_item = {
        "email": email,
        "id": f"usr_{secrets.token_hex(8)}",
        "fullName": full_name,
        "phone": phone,
        "preferredCity": preferred_city,
        "passwordHash": generate_password_hash(password, method="scrypt"),
        "createdAt": dt.datetime.now(dt.timezone.utc).isoformat(),
    }

    try:
        users_table.put_item(
            Item=user_item,
            ConditionExpression="attribute_not_exists(email)",
        )
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return jsonify({"error": "An account with this email already exists."}), 409
        app.logger.exception("DynamoDB register error")
        return jsonify({"error": "Registration failed."}), 500

    session["user_email"] = email
    session["user_id"] = user_item["id"]
    session["user_name"] = full_name
    session["user_phone"] = phone

    return jsonify(
        {
            "user": {
                "id": user_item["id"],
                "fullName": full_name,
                "email": email,
                "phone": phone,
                "preferredCity": preferred_city,
                "createdAt": user_item["createdAt"],
            }
        }
    ), 201


@app.post("/api/auth/login")
def login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    if not EMAIL_RE.match(email) or not password:
        return jsonify({"error": "Enter your email and password."}), 400

    resp = users_table.get_item(Key={"email": email})
    user = resp.get("Item")
    if not user or not check_password_hash(user["passwordHash"], password):
        return jsonify({"error": "Invalid email or password."}), 401

    session["user_email"] = user["email"]
    session["user_id"] = user["id"]
    session["user_name"] = user["fullName"]
    session["user_phone"] = user.get("phone", "")

    return jsonify(
        {
            "user": {
                "id": user["id"],
                "fullName": user["fullName"],
                "email": user["email"],
                "phone": user.get("phone", ""),
                "preferredCity": user.get("preferredCity", "Hyderabad"),
                "createdAt": user.get("createdAt", ""),
            }
        }
    )


@app.post("/api/auth/logout")
def logout():
    session.clear()
    return jsonify({"ok": True})


@app.get("/api/showtimes/<showtime_id>/seats")
def get_booked_seats(showtime_id: str):
    show_date = request.args.get("date", "")
    if not DATE_RE.match(show_date):
        return jsonify({"error": "Invalid show date."}), 400

    show_key = f"{showtime_id}#{show_date}"
    resp = seats_table.query(KeyConditionExpression=Key("showKey").eq(show_key))
    booked = sorted(item["seatId"] for item in resp.get("Items", []))
    return jsonify({"showtimeId": showtime_id, "showDate": show_date, "bookedSeats": booked})


@app.post("/api/bookings")
@require_auth
def create_booking():
    """
    Atomically locks requested seats using DynamoDB TransactWriteItems with
    attribute_not_exists conditions to guarantee zero double-bookings across EC2 nodes.
    """
    data = request.get_json(silent=True) or {}
    showtime_id = str(data.get("showtimeId", "")).strip()
    show_date = str(data.get("showDate", "")).strip()
    raw_seats = data.get("seats") or []

    if not showtime_id or not DATE_RE.match(show_date):
        return jsonify({"error": "Invalid showtime or date."}), 400

    seats = sorted({str(s).strip().upper() for s in raw_seats if SEAT_RE.match(str(s).strip().upper())})
    if not seats or len(seats) > 10:
        return jsonify({"error": "Select between 1 and 10 valid seats."}), 400

    # Calculate pricing strictly server-side
    seat_details = [
        {"id": s, "tier": seat_tier_for_row(s), "price": BASE_PRICE + TIER_PRICE_DELTAS[seat_tier_for_row(s)]}
        for s in seats
    ]
    subtotal = sum(item["price"] for item in seat_details)
    convenience_fee = len(seats) * CONVENIENCE_FEE_PER_TICKET
    gst_amount = round(convenience_fee * GST_RATE)
    total_amount = subtotal + convenience_fee + gst_amount

    booking_id = f"MM-{dt.datetime.now().year}-{secrets.token_hex(3).upper()}"
    now_iso = dt.datetime.now(dt.timezone.utc).isoformat()
    show_key = f"{showtime_id}#{show_date}"

    payment_method = str(data.get("paymentMethod", "upi")).strip().lower()
    if payment_method not in ("upi", "card", "netbanking", "wallet", "counter"):
        payment_method = "upi"
    payment_status = "pay_at_counter" if payment_method == "counter" else "paid"
    payment_labels = {
        "upi": "UPI Instant Pay",
        "card": "Debit / Credit Card",
        "netbanking": "Net Banking",
        "wallet": "Digital Wallet",
        "counter": "Pay at Theatre Counter",
    }
    payment_label = payment_labels[payment_method]

    booking_item = {
        "userEmail": session["user_email"],
        "bookingId": booking_id,
        "userId": session["user_id"],
        "userName": session["user_name"],
        "userPhone": session.get("user_phone", ""),
        "movieTitle": str(data.get("movieTitle", "Movie"))[:100],
        "theatreName": str(data.get("theatreName", "Movie Magic Cinema"))[:100],
        "screen": str(data.get("screen", "Screen 1"))[:40],
        "city": str(data.get("city", ""))[:40],
        "format": str(data.get("format", "4K Laser"))[:30],
        "language": str(data.get("language", "English"))[:30],
        "showtimeId": showtime_id,
        "showDate": show_date,
        "showTime": str(data.get("showTime", ""))[:20],
        "seats": seats,
        "seatDetails": seat_details,
        "ticketCount": len(seats),
        "subtotal": subtotal,
        "convenienceFee": convenience_fee,
        "gstAmount": gst_amount,
        "totalAmount": total_amount,
        "paymentMethod": payment_method,
        "paymentLabel": payment_label,
        "paymentStatus": payment_status,
        "status": "confirmed",
        "createdAt": now_iso,
    }

    transact_items = []
    for seat_id in seats:
        transact_items.append(
            {
                "Put": {
                    "TableName": SEATS_TABLE_NAME,
                    "Item": {
                        "showKey": {"S": show_key},
                        "seatId": {"S": seat_id},
                        "bookingId": {"S": booking_id},
                        "userEmail": {"S": session["user_email"]},
                        "lockedAt": {"S": now_iso},
                    },
                    "ConditionExpression": "attribute_not_exists(showKey) AND attribute_not_exists(seatId)",
                }
            }
        )

    transact_items.append(
        {
            "Put": {
                "TableName": BOOKINGS_TABLE_NAME,
                "Item": {
                    "userEmail": {"S": booking_item["userEmail"]},
                    "bookingId": {"S": booking_item["bookingId"]},
                    "userId": {"S": booking_item["userId"]},
                    "userName": {"S": booking_item["userName"]},
                    "movieTitle": {"S": booking_item["movieTitle"]},
                    "theatreName": {"S": booking_item["theatreName"]},
                    "screen": {"S": booking_item["screen"]},
                    "city": {"S": booking_item["city"]},
                    "showtimeId": {"S": booking_item["showtimeId"]},
                    "showDate": {"S": booking_item["showDate"]},
                    "showTime": {"S": booking_item["showTime"]},
                    "seats": {"SS": seats},
                    "ticketCount": {"N": str(len(seats))},
                    "totalAmount": {"N": str(total_amount)},
                    "status": {"S": "confirmed"},
                    "createdAt": {"S": now_iso},
                },
            }
        }
    )

    try:
        dynamodb_client.transact_write_items(TransactItems=transact_items)
    except ClientError as exc:
        if exc.response["Error"]["Code"] == "TransactionCanceledException":
            return jsonify({"error": "One or more selected seats were just booked. Please pick different seats."}), 409
        app.logger.exception("DynamoDB booking transaction failed")
        return jsonify({"error": "Could not complete booking."}), 500

    booking_item["notificationStatus"] = publish_booking_confirmation(booking_item)
    return jsonify({"booking": booking_item}), 201


@app.get("/api/bookings")
@require_auth
def list_bookings():
    resp = bookings_table.query(KeyConditionExpression=Key("userEmail").eq(session["user_email"]))
    items = [sanitize_decimal(item) for item in resp.get("Items", [])]
    items.sort(key=lambda b: b.get("createdAt", ""), reverse=True)
    return jsonify({"bookings": items})


@app.post("/api/bookings/<booking_id>/cancel")
@require_auth
def cancel_booking(booking_id: str):
    resp = bookings_table.get_item(
        Key={"userEmail": session["user_email"], "bookingId": booking_id}
    )
    booking = resp.get("Item")
    if not booking:
        return jsonify({"error": "Booking not found."}), 404
    if booking.get("status") == "cancelled":
        return jsonify({"error": "Booking is already cancelled."}), 400

    show_key = f"{booking['showtimeId']}#{booking['showDate']}"
    transact_items = [
        {
            "Update": {
                "TableName": BOOKINGS_TABLE_NAME,
                "Key": {
                    "userEmail": {"S": session["user_email"]},
                    "bookingId": {"S": booking_id},
                },
                "UpdateExpression": "SET #st = :cancelled, cancelledAt = :now",
                "ExpressionAttributeNames": {"#st": "status"},
                "ExpressionAttributeValues": {
                    ":cancelled": {"S": "cancelled"},
                    ":now": {"S": dt.datetime.now(dt.timezone.utc).isoformat()},
                },
            }
        }
    ]
    for seat_id in booking.get("seats", []):
        transact_items.append(
            {
                "Delete": {
                    "TableName": SEATS_TABLE_NAME,
                    "Key": {
                        "showKey": {"S": show_key},
                        "seatId": {"S": str(seat_id)},
                    },
                }
            }
        )

    dynamodb_client.transact_write_items(TransactItems=transact_items)
    booking["status"] = "cancelled"
    return jsonify({"booking": sanitize_decimal(booking)})


@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_spa(path: str):
    if path and os.path.exists(os.path.join(DIST_DIR, path)):
        return send_from_directory(DIST_DIR, path)
    return send_from_directory(DIST_DIR, "index.html")


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
