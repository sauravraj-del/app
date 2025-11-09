from fastapi import FastAPI, APIRouter, HTTPException, Body
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
from bson import ObjectId
import random
import string

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# ============ MODELS ============

class OTPSend(BaseModel):
    phone: str

class OTPVerify(BaseModel):
    phone: str
    otp: str
    role: str = "consumer"  # consumer or corporate

class User(BaseModel):
    id: str = Field(default_factory=lambda: str(ObjectId()))
    phone: str
    role: str = "consumer"
    name: Optional[str] = None
    email: Optional[str] = None
    addresses: List[Dict[str, Any]] = []
    created_at: datetime = Field(default_factory=datetime.utcnow)

class Product(BaseModel):
    id: str = Field(default_factory=lambda: str(ObjectId()))
    name: str
    description: str
    price: float
    image: str  # base64
    category: str  # 20L, 1L, etc
    in_stock: bool = True
    created_at: datetime = Field(default_factory=datetime.utcnow)

class CartItem(BaseModel):
    product_id: str
    quantity: int
    is_subscription: bool = False
    frequency: Optional[str] = None  # daily, weekly, monthly

class TimeSlot(BaseModel):
    id: str = Field(default_factory=lambda: str(ObjectId()))
    date: str  # YYYY-MM-DD
    slot_id: str  # e.g., s_09_11
    start_time: str
    end_time: str
    capacity: int
    booked: int = 0
    created_at: datetime = Field(default_factory=datetime.utcnow)

class Order(BaseModel):
    id: str = Field(default_factory=lambda: str(ObjectId()))
    user_id: str
    items: List[Dict[str, Any]]
    total: float
    status: str = "scheduled"  # scheduled, out_for_delivery, delivered
    delivery_address: Dict[str, Any]
    time_slot: Optional[Dict[str, Any]] = None
    payment_method: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    delivered_at: Optional[datetime] = None

class Subscription(BaseModel):
    id: str = Field(default_factory=lambda: str(ObjectId()))
    user_id: str
    product_id: str
    frequency: str  # daily, weekly, monthly
    start_date: datetime
    next_delivery_date: datetime
    status: str = "active"  # active, paused, cancelled
    streak_count: int = 0
    created_at: datetime = Field(default_factory=datetime.utcnow)

class WalletTransaction(BaseModel):
    id: str = Field(default_factory=lambda: str(ObjectId()))
    user_id: str
    amount: float
    type: str  # credit, debit
    description: str
    balance_after: float
    created_at: datetime = Field(default_factory=datetime.utcnow)

class Wallet(BaseModel):
    id: str = Field(default_factory=lambda: str(ObjectId()))
    user_id: str
    balance: float = 0.0
    pending_balance: float = 0.0
    created_at: datetime = Field(default_factory=datetime.utcnow)

# ============ HELPER FUNCTIONS ============

def generate_otp():
    return ''.join(random.choices(string.digits, k=6))

def remove_object_id(doc):
    """Remove MongoDB ObjectId from document"""
    if doc and '_id' in doc:
        del doc['_id']
    return doc

def remove_object_ids(docs):
    """Remove MongoDB ObjectId from list of documents"""
    return [remove_object_id(doc) for doc in docs]

async def get_or_create_wallet(user_id: str):
    wallet = await db.wallets.find_one({"user_id": user_id})
    if not wallet:
        wallet_obj = Wallet(user_id=user_id)
        await db.wallets.insert_one(wallet_obj.dict())
        return wallet_obj.dict()
    return remove_object_id(wallet)

# ============ AUTH ENDPOINTS ============

@api_router.post("/auth/otp/send")
async def send_otp(data: OTPSend):
    # Generate OTP
    otp = generate_otp()
    
    # Store OTP in database (expires in 10 minutes)
    await db.otps.insert_one({
        "phone": data.phone,
        "otp": otp,
        "created_at": datetime.utcnow(),
        "expires_at": datetime.utcnow() + timedelta(minutes=10)
    })
    
    # In production, send SMS here
    logging.info(f"OTP for {data.phone}: {otp}")
    
    return {"message": "OTP sent successfully", "otp": otp}  # Remove otp in production

@api_router.post("/auth/otp/verify")
async def verify_otp(data: OTPVerify):
    # Find valid OTP
    otp_record = await db.otps.find_one({
        "phone": data.phone,
        "otp": data.otp,
        "expires_at": {"$gt": datetime.utcnow()}
    })
    
    if not otp_record:
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")
    
    # Find or create user
    user = await db.users.find_one({"phone": data.phone})
    if not user:
        user_obj = User(phone=data.phone, role=data.role)
        await db.users.insert_one(user_obj.dict())
        user = user_obj.dict()
        
        # Create wallet for new user
        await get_or_create_wallet(user["id"])
    
    # Delete used OTP
    await db.otps.delete_many({"phone": data.phone})
    
    return {"message": "Login successful", "user": user}

@api_router.get("/auth/user/{user_id}")
async def get_user(user_id: str):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return remove_object_id(user)

@api_router.put("/auth/user/{user_id}")
async def update_user(user_id: str, data: Dict[str, Any] = Body(...)):
    result = await db.users.update_one(
        {"id": user_id},
        {"$set": data}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    user = await db.users.find_one({"id": user_id})
    return remove_object_id(user)

# ============ PRODUCT ENDPOINTS ============

@api_router.get("/products")
async def get_products(category: Optional[str] = None):
    query = {}
    if category:
        query["category"] = category
    
    products = await db.products.find(query).to_list(100)
    return remove_object_ids(products)

@api_router.get("/products/{product_id}")
async def get_product(product_id: str):
    product = await db.products.find_one({"id": product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return remove_object_id(product)

@api_router.post("/products")
async def create_product(product: Product):
    await db.products.insert_one(product.dict())
    return product

# ============ TIME SLOT ENDPOINTS ============

@api_router.get("/slots")
async def get_slots(date: str):
    slots = await db.time_slots.find({"date": date}).to_list(100)
    
    # If no slots exist for the date, create default slots
    if not slots:
        default_slots = [
            {"slot_id": "s_09_11", "start_time": "09:00", "end_time": "11:00", "capacity": 40},
            {"slot_id": "s_11_13", "start_time": "11:00", "end_time": "13:00", "capacity": 40},
            {"slot_id": "s_14_16", "start_time": "14:00", "end_time": "16:00", "capacity": 40},
            {"slot_id": "s_16_18", "start_time": "16:00", "end_time": "18:00", "capacity": 40},
        ]
        
        for slot_data in default_slots:
            slot = TimeSlot(date=date, **slot_data)
            await db.time_slots.insert_one(slot.dict())
            slots.append(slot.dict())
    
    return remove_object_ids(slots)

@api_router.post("/slots/reserve")
async def reserve_slot(data: Dict[str, Any] = Body(...)):
    date = data.get("date")
    slot_id = data.get("slot_id")
    
    slot = await db.time_slots.find_one({"date": date, "slot_id": slot_id})
    if not slot:
        raise HTTPException(status_code=404, detail="Slot not found")
    
    if slot["booked"] >= slot["capacity"]:
        raise HTTPException(status_code=400, detail="Slot is full")
    
    # Create reservation (expires in 2 minutes)
    reservation_id = str(ObjectId())
    await db.reservations.insert_one({
        "id": reservation_id,
        "date": date,
        "slot_id": slot_id,
        "created_at": datetime.utcnow(),
        "expires_at": datetime.utcnow() + timedelta(minutes=2)
    })
    
    return {"reservation_id": reservation_id, "slot": slot}

# ============ ORDER ENDPOINTS ============

@api_router.post("/orders")
async def create_order(order_data: Dict[str, Any] = Body(...)):
    # Verify reservation if provided
    reservation_id = order_data.get("reservation_id")
    if reservation_id:
        reservation = await db.reservations.find_one({
            "id": reservation_id,
            "expires_at": {"$gt": datetime.utcnow()}
        })
        if not reservation:
            raise HTTPException(status_code=400, detail="Reservation expired or invalid")
        
        # Update slot booking count
        await db.time_slots.update_one(
            {"date": reservation["date"], "slot_id": reservation["slot_id"]},
            {"$inc": {"booked": 1}}
        )
        
        # Delete reservation
        await db.reservations.delete_one({"id": reservation_id})
    
    # Create order
    order = Order(**order_data)
    await db.orders.insert_one(order.dict())
    
    # Create subscriptions if any item is subscription
    for item in order_data.get("items", []):
        if item.get("is_subscription"):
            subscription = Subscription(
                user_id=order_data["user_id"],
                product_id=item["product_id"],
                frequency=item["frequency"],
                start_date=datetime.utcnow(),
                next_delivery_date=datetime.utcnow() + timedelta(days=1)
            )
            await db.subscriptions.insert_one(subscription.dict())
    
    return order

@api_router.get("/orders")
async def get_orders(user_id: str):
    orders = await db.orders.find({"user_id": user_id}).sort("created_at", -1).to_list(100)
    return remove_object_ids(orders)

@api_router.get("/orders/{order_id}")
async def get_order(order_id: str):
    order = await db.orders.find_one({"id": order_id})
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return remove_object_id(order)

# ============ SUBSCRIPTION ENDPOINTS ============

@api_router.get("/subscriptions")
async def get_subscriptions(user_id: str):
    subscriptions = await db.subscriptions.find({"user_id": user_id}).to_list(100)
    
    # Enrich with product details
    for sub in subscriptions:
        product = await db.products.find_one({"id": sub["product_id"]})
        if product:
            sub["product"] = remove_object_id(product)
    
    return remove_object_ids(subscriptions)

@api_router.patch("/subscriptions/{subscription_id}")
async def update_subscription(subscription_id: str, data: Dict[str, Any] = Body(...)):
    result = await db.subscriptions.update_one(
        {"id": subscription_id},
        {"$set": data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Subscription not found")
    
    subscription = await db.subscriptions.find_one({"id": subscription_id})
    return remove_object_id(subscription)

@api_router.delete("/subscriptions/{subscription_id}")
async def cancel_subscription(subscription_id: str):
    result = await db.subscriptions.update_one(
        {"id": subscription_id},
        {"$set": {"status": "cancelled"}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Subscription not found")
    
    return {"message": "Subscription cancelled"}

# ============ WALLET ENDPOINTS ============

@api_router.get("/wallet/{user_id}")
async def get_wallet(user_id: str):
    wallet = await get_or_create_wallet(user_id)
    return wallet

@api_router.get("/wallet/{user_id}/transactions")
async def get_transactions(user_id: str):
    transactions = await db.wallet_transactions.find({"user_id": user_id}).sort("created_at", -1).to_list(100)
    return remove_object_ids(transactions)

@api_router.post("/wallet/{user_id}/credit")
async def credit_wallet(user_id: str, data: Dict[str, Any] = Body(...)):
    amount = data.get("amount")
    description = data.get("description", "Credit")
    
    # Get wallet
    wallet = await get_or_create_wallet(user_id)
    new_balance = wallet["balance"] + amount
    
    # Update wallet
    await db.wallets.update_one(
        {"user_id": user_id},
        {"$set": {"balance": new_balance}}
    )
    
    # Create transaction
    transaction = WalletTransaction(
        user_id=user_id,
        amount=amount,
        type="credit",
        description=description,
        balance_after=new_balance
    )
    await db.wallet_transactions.insert_one(transaction.dict())
    
    return {"balance": new_balance, "transaction": transaction.dict()}

# ============ SEED DATA ENDPOINT ============

@api_router.post("/seed")
async def seed_data():
    # Check if products already exist
    existing = await db.products.count_documents({})
    if existing > 0:
        return {"message": "Data already seeded"}
    
    # Sample products
    products = [
        Product(
            name="20L Water Jar",
            description="Premium 20-liter drinking water jar",
            price=50.0,
            image="/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAyADIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlbaWmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigAooooAKKKKACiiigAooooAKKKKACiiigAooooA//9k=",
            category="20L"
        ),
        Product(
            name="1L Water Bottle",
            description="Convenient 1-liter water bottle",
            price=20.0,
            image="/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAyADIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlbaWmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigAooooAKKKKACiiigAooooAKKKKACiiigAooooA//9k=",
            category="1L"
        )
    ]
    
    for product in products:
        await db.products.insert_one(product.dict())
    
    return {"message": "Data seeded successfully"}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
