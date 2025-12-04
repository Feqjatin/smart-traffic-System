
import cv2
import time
import requests
import json
import os
import shutil
import threading
from datetime import datetime
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from inference_sdk import InferenceHTTPClient
from twilio.rest import Client
import geocoder
import cloudinary
import cloudinary.uploader
from pymongo import MongoClient

 
# Configure Cloudinary
cloudinary.config(
    cloud_name=CLOUDINARY_CLOUD_NAME,
    api_key=CLOUDINARY_API_KEY,
    api_secret=CLOUDINARY_API_SECRET
)

# Initialize MongoDB
mongo_client = MongoClient(MONGODB_URI)
db = mongo_client[MONGODB_DATABASE]
accidents_collection = db[MONGODB_COLLECTION]

app = FastAPI(title="Emergency Detection Service (Port 8003)")

class VideoRequest(BaseModel):
    video_path: str

class AccidentDetectionSystem:
    def __init__(self):
        self.CLIENT = InferenceHTTPClient(
            api_url="https://serverless.roboflow.com",
            api_key=ROBOFLOW_API_KEY
        )
        self.twilio_client = Client(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
        self.accident_detected = False
        self.last_alert_time = 0
        self.alert_cooldown = 300 

    def get_current_location(self):
        try:
            g = geocoder.ip('me')
            if g.ok:
                return f"{g.city}, {g.state}, {g.country}"
            return "Unknown Location"
        except:
            return "Unknown Location"

    def upload_to_cloudinary(self, image_path):
        """Upload image to Cloudinary and return the URL"""
        try:
            print(f"📤 Uploading image to Cloudinary: {image_path}")
            response = cloudinary.uploader.upload(
                image_path,
                folder="accident_detection",
                resource_type="image"
            )
            cloudinary_url = response['secure_url']
            print(f"✅ Image uploaded to Cloudinary: {cloudinary_url}")
            return cloudinary_url
        except Exception as e:
            print(f"❌ Cloudinary upload failed: {e}")
            return None

    def save_to_mongodb(self, image_url, location, confidence, frame_number):
        """Save accident data to MongoDB"""
        try:
            accident_data = {
                "image_path": image_url,
                "time": datetime.now().isoformat(),
                "location": location,
                "confidence": confidence,
                "frame_number": frame_number,
                "timestamp": datetime.now()
            }
            
            result = accidents_collection.insert_one(accident_data)
            print(f"✅ Data saved to MongoDB with ID: {result.inserted_id}")
            return str(result.inserted_id)
        except Exception as e:
            print(f"❌ MongoDB save failed: {e}")
            return None

    def make_emergency_call(self, location_info):
        """Make voice call using Twilio"""
        try:
            current_time = datetime.now().strftime("%Y-%m-%d %I:%M:%S %p")
            
            # Create TwiML for voice message
            twiml = f"""
            <Response>
                <Say voice="alice" language="en-IN">
                    Emergency Alert! Accident detected. 
                    Location: {location_info}. 
                    Time: {current_time}. 
                    Please send immediate assistance.
                    This is an automated emergency alert system.
                </Say>
                <Pause length="3"/>
                <Say voice="alice" language="en-IN">
                    Repeating emergency message. Accident detected at {location_info} at time {current_time}. 
                    Immediate assistance required.
                </Say>
            </Response>
            """
            
            # Make the call
            call = self.twilio_client.calls.create(
                twiml=twiml,
                to=EMERGENCY_TO_NUMBER,
                from_=TWILIO_FROM_NUMBER
            )
            
            print(f"✅ Emergency call initiated! Call SID: {call.sid}")
            return True
            
        except Exception as e:
            print(f"❌ Error making emergency call: {e}")
            return False

    def send_sms_alert(self, location_info, image_url=None):
        """Send SMS Alert with optional image URL"""
        try:
            current_time = datetime.now().strftime("%Y-%m-%d %I:%M:%S %p")
            message_body = f"🚨 ACCIDENT DETECTED 🚨\n\nLocation: {location_info}\nTime: {current_time}\n\nVideo Analysis confirmed accident."
            
            if image_url:
                message_body += f"\n\nImage: {image_url}"
            
            message = self.twilio_client.messages.create(
                body=message_body,
                to=EMERGENCY_TO_NUMBER,
                from_=TWILIO_FROM_NUMBER
            )
            print(f"✅ SMS Alert sent: {message.sid}")
        except Exception as e:
            print(f"❌ SMS Failed: {e}")

    def detect_accident_in_frame(self, frame_path):
        """Run inference on a single saved frame"""
        try:
            result = self.CLIENT.infer(frame_path, model_id="accident-detection-xymwp/1")
            
            if "predictions" in result:
                for prediction in result["predictions"]:
                    if prediction["class"] == "accident" and prediction["confidence"] > 0.5:
                        return True, prediction["confidence"]
            return False, 0.0
        except Exception as e:
            print(f"Inference error: {e}")
            return False, 0.0

    def trigger_alert(self, image_url=None):
        """Trigger the alert mechanism"""
        current_time = time.time()
        if current_time - self.last_alert_time < self.alert_cooldown:
            return
        
        location = self.get_current_location()
        
        # Run BOTH SMS and Voice call in background threads
        threading.Thread(target=self.send_sms_alert, args=(location, image_url)).start()
        threading.Thread(target=self.make_emergency_call, args=(location,)).start()
        
        self.last_alert_time = current_time
        self.accident_detected = True

# Initialize system once
accident_system = AccidentDetectionSystem()

def process_video_url(video_url):
    """Downloads video, breaks into frames, detects accidents, uploads to Cloudinary and saves to MongoDB"""
    temp_dir = "temp_frames"
    video_filename = "temp_video.mp4"
    accident_frames_dir = "accident_detected_frames"
    
    # Create directories
    if os.path.exists(temp_dir):
        shutil.rmtree(temp_dir)
    os.makedirs(temp_dir)
    
    if not os.path.exists(accident_frames_dir):
        os.makedirs(accident_frames_dir)

    # 1. Download Video
    print(f"📥 Downloading video from: {video_url}")
    try:
        with requests.get(video_url, stream=True) as r:
            r.raise_for_status()
            with open(video_filename, 'wb') as f:
                for chunk in r.iter_content(chunk_size=8192):
                    f.write(chunk)
    except Exception as e:
        return {"error": f"Failed to download video: {str(e)}"}

    # 2. Process Frames
    cap = cv2.VideoCapture(video_filename)
    frame_rate = cap.get(cv2.CAP_PROP_FPS)
    frame_interval = int(frame_rate) if frame_rate > 0 else 30

    count = 0
    accident_found = False
    max_confidence = 0.0
    detected_frames = []
    location = accident_system.get_current_location()
    first_accident_image_url = None

    print("🔍 Analyzing video frames...")
    while cap.isOpened():
        ret, frame = cap.read()
        if not ret:
            break

        if count % frame_interval == 0:
            frame_path = os.path.join(temp_dir, f"frame_{count}.jpg")
            cv2.imwrite(frame_path, frame)
            
            is_accident, confidence = accident_system.detect_accident_in_frame(frame_path)
            
            if is_accident:
                print(f"🚨 Accident detected at frame {count} (Conf: {confidence:.2f})")
                accident_found = True
                max_confidence = max(max_confidence, confidence)
                
                # Save the accident frame locally
                timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
                saved_frame_name = f"accident_frame_{count}_conf_{confidence:.2f}_{timestamp}.jpg"
                saved_frame_path = os.path.join(accident_frames_dir, saved_frame_name)
                shutil.copy(frame_path, saved_frame_path)
                print(f"💾 Saved accident frame: {saved_frame_path}")
                
                # Upload to Cloudinary
                cloudinary_url = accident_system.upload_to_cloudinary(saved_frame_path)
                
                # Save the first accident image URL for SMS
                if first_accident_image_url is None and cloudinary_url:
                    first_accident_image_url = cloudinary_url
                
                # Save to MongoDB
                mongo_id = None
                if cloudinary_url:
                    mongo_id = accident_system.save_to_mongodb(
                        cloudinary_url, 
                        location, 
                        confidence, 
                        count
                    )
                
                detected_frames.append({
                    "frame_number": count,
                    "confidence": confidence,
                    "local_path": saved_frame_path,
                    "cloudinary_url": cloudinary_url,
                    "mongodb_id": mongo_id
                })
        
        count += 1

    cap.release()
    
    # Cleanup temporary files
    if os.path.exists(video_filename):
        os.remove(video_filename)
    if os.path.exists(temp_dir):
        shutil.rmtree(temp_dir)

    if accident_found:
        accident_system.trigger_alert(first_accident_image_url)
        return {
            "status": "success", 
            "accident_detected": True, 
            "confidence": max_confidence,
            "detected_frames": detected_frames,
            "total_frames_saved": len(detected_frames),
            "saved_location": accident_frames_dir,
            "location": location,
            "message": f"Accident detected! {len(detected_frames)} frame(s) saved, uploaded to Cloudinary, and stored in MongoDB."
        }
    else:
        return {
            "status": "success", 
            "accident_detected": False,
            "detected_frames": [],
            "message": "No accident detected in video."
        }

@app.post("/detect")
async def detect_accident_endpoint(request: VideoRequest):
    print(f"Received request for: {request.video_path}")
    result = process_video_url(request.video_path)
    return result

@app.get("/accidents")
async def get_all_accidents():
    """Get all accident records from MongoDB"""
    try:
        accidents = list(accidents_collection.find({}, {"_id": 0}))
        return {"status": "success", "count": len(accidents), "accidents": accidents}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/accidents/recent")
async def get_recent_accidents(limit: int = 10):
    """Get recent accident records"""
    try:
        accidents = list(accidents_collection.find({}, {"_id": 0}).sort("timestamp", -1).limit(limit))
        return {"status": "success", "count": len(accidents), "accidents": accidents}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8003)