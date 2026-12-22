"""
Provisions the three Amazon DynamoDB tables required by Movie Magic.
Run once from an EC2 instance or admin shell with IAM permissions (no hardcoded keys).
"""

import os
import boto3

REGION = os.environ.get("AWS_REGION", "ap-south-1")
dynamodb = boto3.client("dynamodb", region_name=REGION)


def create_table_if_missing(params: dict) -> None:
    name = params["TableName"]
    try:
        dynamodb.describe_table(TableName=name)
        print(f"Table '{name}' already exists.")
    except dynamodb.exceptions.ResourceNotFoundException:
        dynamodb.create_table(**params)
        waiter = dynamodb.get_waiter("table_exists")
        waiter.wait(TableName=name)
        print(f"Created table '{name}' in {REGION}.")


if __name__ == "__main__":
    create_table_if_missing(
        {
            "TableName": os.environ.get("DYNAMODB_USERS_TABLE", "movie_magic_users"),
            "KeySchema": [{"AttributeName": "email", "KeyType": "HASH"}],
            "AttributeDefinitions": [{"AttributeName": "email", "AttributeType": "S"}],
            "BillingMode": "PAY_PER_REQUEST",
        }
    )

    create_table_if_missing(
        {
            "TableName": os.environ.get("DYNAMODB_BOOKINGS_TABLE", "movie_magic_bookings"),
            "KeySchema": [
                {"AttributeName": "userEmail", "KeyType": "HASH"},
                {"AttributeName": "bookingId", "KeyType": "RANGE"},
            ],
            "AttributeDefinitions": [
                {"AttributeName": "userEmail", "AttributeType": "S"},
                {"AttributeName": "bookingId", "AttributeType": "S"},
            ],
            "BillingMode": "PAY_PER_REQUEST",
        }
    )

    create_table_if_missing(
        {
            "TableName": os.environ.get("DYNAMODB_SEATS_TABLE", "movie_magic_seat_locks"),
            "KeySchema": [
                {"AttributeName": "showKey", "KeyType": "HASH"},
                {"AttributeName": "seatId", "KeyType": "RANGE"},
            ],
            "AttributeDefinitions": [
                {"AttributeName": "showKey", "AttributeType": "S"},
                {"AttributeName": "seatId", "AttributeType": "S"},
            ],
            "BillingMode": "PAY_PER_REQUEST",
        }
    )
