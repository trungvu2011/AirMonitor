import asyncio
from app.database.mongo_client import db
from app.routers.auth import get_password_hash
from datetime import datetime

async def seed_users():
    await db.connect_db()
    
    username = "admin"
    password = "admin123"
    
    existing_user = await db.get_user_by_username(username)
    if existing_user:
        print(f"User '{username}' already exists.")
    else:
        user_data = {
            "username": username,
            "hashed_password": get_password_hash(password),
            "disabled": False,
            "created_at": datetime.utcnow()
        }
        await db.create_user(user_data)
        print(f"User '{username}' created successfully.")
    
    await db.close_db()

if __name__ == "__main__":
    asyncio.run(seed_users())
