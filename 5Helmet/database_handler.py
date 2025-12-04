import pymongo
from pymongo import MongoClient
from bson import ObjectId
import datetime
import json
import os
import time

# Global database connection variables
client = None
db = None
LOCAL_DB_FILE = "local_violations.json"

def connect_to_db(mongo_uri, database_name):
    """Connect to MongoDB database with SSL error handling"""
    global client, db
    try:
        # Try multiple connection approaches
        connection_attempts = [
            # Approach 1: Standard secure connection
            {
                'host': mongo_uri,
                'tls': True,
                'tlsAllowInvalidCertificates': False,
                'retryWrites': True,
                'w': 'majority',
                'socketTimeoutMS': 30000,
                'connectTimeoutMS': 30000,
                'serverSelectionTimeoutMS': 30000
            },
            # Approach 2: Allow invalid certificates (less secure)
            {
                'host': mongo_uri,
                'tls': True,
                'tlsAllowInvalidCertificates': True,
                'retryWrites': True,
                'w': 'majority',
                'socketTimeoutMS': 30000,
                'connectTimeoutMS': 30000,
                'serverSelectionTimeoutMS': 30000
            }
        ]
        
        for i, options in enumerate(connection_attempts):
            try:
                print(f"  -> Trying connection approach {i+1}...")
                client = MongoClient(**options)
                
                # Test connection
                client.admin.command('ismaster')
                db = client[database_name]
                print("  -> Database connection established successfully.")
                return True
                
            except Exception as e:
                print(f"  -> Connection approach {i+1} failed: {e}")
                if client:
                    client.close()
                continue
        
        print("[WARNING] All MongoDB connection attempts failed. Using local storage.")
        return False
        
    except Exception as e:
        print(f"[WARNING] Database connection failed: {e}")
        print("  -> Falling back to local JSON storage.")
        return False

def save_violation_local(violation_data):
    """Save violation data to local JSON file as fallback"""
    try:
        # Create local file if it doesn't exist
        if not os.path.exists(LOCAL_DB_FILE):
            with open(LOCAL_DB_FILE, 'w') as f:
                json.dump([], f, indent=2)
        
        # Load existing data
        with open(LOCAL_DB_FILE, 'r') as f:
            data = json.load(f)
        
        # Add new violation with temporary ID
        violation_data['_id'] = f"local_{int(time.time())}_{len(data)}"
        violation_data['storage_type'] = 'local_json'
        violation_data['created_at'] = datetime.datetime.now().isoformat()
        
        data.append(violation_data)
        
        # Save back to file
        with open(LOCAL_DB_FILE, 'w') as f:
            json.dump(data, f, indent=2, default=str)
        
        print(f"  -> Violation saved locally with ID: {violation_data['_id']}")
        return violation_data['_id']
        
    except Exception as e:
        print(f"[ERROR] Error saving violation locally: {e}")
        return None

def save_violation(violation_data):
    """Save violation data to database with fallback to local storage"""
    try:
        if db is None:
            print("  -> Database not connected, using local storage...")
            return save_violation_local(violation_data)
        
        collection = db['violations']
        result = collection.insert_one(violation_data)
        print(f"  -> Violation saved to MongoDB with ID: {result.inserted_id}")
        return result.inserted_id
        
    except Exception as e:
        print(f"[ERROR] Error saving violation to MongoDB: {e}")
        print("  -> Falling back to local storage...")
        return save_violation_local(violation_data)

def update_violation(violation_id, update_data):
    """Update a violation document with new data"""
    try:
        if db is None:
            print("  -> Database not connected, cannot update in local storage")
            return False
            
        collection = db['violations']
        result = collection.update_one(
            {'_id': violation_id},
            {'$set': update_data}
        )
        if result.modified_count > 0:
            print(f"  -> Updated violation {violation_id} in database")
            return True
        else:
            print(f"  -> No changes made to violation {violation_id}")
            return False
    except Exception as e:
        print(f"[ERROR] Error updating violation {violation_id}: {e}")
        return False

def get_violation_by_id(violation_id):
    """Retrieve violation by ID"""
    try:
        if db is None:
            # Search in local storage
            if os.path.exists(LOCAL_DB_FILE):
                with open(LOCAL_DB_FILE, 'r') as f:
                    data = json.load(f)
                for violation in data:
                    if violation.get('_id') == violation_id:
                        return violation
            return None
            
        collection = db['violations']
        violation = collection.find_one({'_id': violation_id})
        return violation
    except Exception as e:
        print(f"[ERROR] Error retrieving violation {violation_id}: {e}")
        return None

def get_storage_mode():
    """Check if we're using MongoDB or local storage"""
    if db is None:
        return "local"
    else:
        return "mongodb"

def get_all_violations():
    """Retrieve all violations"""
    try:
        if db is None:
            # Get from local storage
            if os.path.exists(LOCAL_DB_FILE):
                with open(LOCAL_DB_FILE, 'r') as f:
                    return json.load(f)
            return []
            
        collection = db['violations']
        violations = list(collection.find())
        return violations
    except Exception as e:
        print(f"[ERROR] Error retrieving violations: {e}")
        return []

def update_payment_status(violation_id, paid_amount, payment_method="unknown"):
    """Update payment status for a violation"""
    try:
        if db is None:
            print("  -> Cannot update payment in local storage")
            return False
            
        collection = db['violations']
        update_data = {
            "payment_info.is_paid": True,
            "payment_info.paid_date": datetime.datetime.now(),
            "payment_info.paid_amount": paid_amount,
            "payment_info.payment_method": payment_method,
            "status": "paid"
        }
        result = collection.update_one(
            {'_id': violation_id},
            {'$set': update_data}
        )
        if result.modified_count > 0:
            print(f"  -> Payment recorded for violation {violation_id}")
            return True
        else:
            print(f"  -> No violation found with ID {violation_id}")
            return False
    except Exception as e:
        print(f"[ERROR] Error updating payment status: {e}")
        return False

def get_overdue_violations():
    """Get violations that are overdue"""
    try:
        if db is None:
            # Check local storage for overdue violations
            if os.path.exists(LOCAL_DB_FILE):
                with open(LOCAL_DB_FILE, 'r') as f:
                    data = json.load(f)
                today = datetime.datetime.now()
                overdue = []
                for violation in data:
                    due_date_str = violation.get('payment_info', {}).get('due_date')
                    if due_date_str:
                        due_date = datetime.datetime.fromisoformat(due_date_str)
                        if due_date < today and not violation.get('payment_info', {}).get('is_paid', False):
                            overdue.append(violation)
                return overdue
            return []
            
        collection = db['violations']
        today = datetime.datetime.now()
        query = {
            "payment_info.is_paid": False,
            "payment_info.due_date": {"$lt": today},
            "status": {"$ne": "paid"}
        }
        overdue_violations = list(collection.find(query))
        return overdue_violations
    except Exception as e:
        print(f"[ERROR] Error retrieving overdue violations: {e}")
        return []

def close_connection():
    """Close database connection"""
    global client
    if client:
        client.close()
        print("Database connection closed.")

def sync_local_to_mongodb():
    """Sync local JSON data to MongoDB when connection is restored"""
    try:
        if not os.path.exists(LOCAL_DB_FILE):
            return
        
        with open(LOCAL_DB_FILE, 'r') as f:
            local_data = json.load(f)
        
        if not local_data:
            return
        
        print(f"[SYNC] Found {len(local_data)} local records to sync...")
        
        # Your sync logic here
        # This would transfer local JSON data to MongoDB
        
    except Exception as e:
        print(f"[ERROR] Error syncing local data: {e}")