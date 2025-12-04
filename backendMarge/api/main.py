from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Depends
from sqlalchemy.orm import Session
import json
import os
from typing import List
import httpx

# Change to package-style imports
from api.database import SessionLocal, engine
from api import models, schemas
from api.tasks import process_violation_video_task, process_emergency_video_task

models.Base.metadata.create_all(bind=engine)

from fastapi.middleware.cors import CORSMiddleware

origins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://localhost",
    "*"
]


app = FastAPI(
    title="Smart Traffic Signal API",
    description="API Gateway for processing traffic video streams and managing data.",
    version="1.0.0"
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],   # <-- IMPORTANT!
    allow_headers=["*"],   # <-- IMPORTANT!
)


VIDEO_DIR = "uploaded_videos"
os.makedirs(VIDEO_DIR, exist_ok=True)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# @app.get("/", tags=["Root"])
# def read_root():
#     return {"status": "API is running!"}

# @app.post("/upload/violation", tags=["Video Processing"])
# async def upload_violation_video(
#     video: UploadFile = File(...),
#     signal_state: str = Form(...)
# ):
#     try:
#         state_data = json.loads(signal_state)
#     except json.JSONDecodeError:
#         raise HTTPException(status_code=400, detail="Invalid JSON format for signal_state.")
    
#     video_path = os.path.join(VIDEO_DIR, video.filename)
#     with open(video_path, "wb") as buffer:
#         buffer.write(await video.read())

#     process_violation_video_task.delay(video_path, state_data)

#     return {
#         "message": "Video received and queued for violation processing.",
#         "filename": video.filename
#     }

# @app.post("/upload/emergency", tags=["Video Processing"])
# async def upload_emergency_video(video: UploadFile = File(...)):
#     video_path = os.path.join(VIDEO_DIR, video.filename)
#     with open(video_path, "wb") as buffer:
#         buffer.write(await video.read())

#     process_emergency_video_task.delay(video_path)

#     return {
#         "message": "Video received and queued for emergency processing.",
#         "filename": video.filename
#     }

# @app.get("/violations", response_model=List[schemas.Violation], tags=["Data Retrieval"])
# def get_violations(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
#     violations = db.query(models.Violation).offset(skip).limit(limit).all()
#     return violations

# --- NEW: Endpoint to proxy request to external processing service ---

@app.post("/process-traffic-data", response_model=schemas.ProcessingResult, tags=["Traffic Control"])
async def process_traffic_data(video_map: schemas.VideoMap):
    """
    Receives a map of video filenames, forwards them to the external processing service,
    and returns the calculated signal timings.
    """
    # IMPORTANT: 'host.docker.internal' is the special DNS name Docker uses
    # to allow a container to talk to the host machine (your Windows PC).
    # We assume your other service is running on port 8001.
    external_service_url = "http://host.docker.internal:8001/process-videos/"
    
    print(f"Forwarding request to: {external_service_url}")

    async with httpx.AsyncClient() as client:
        try:
            # We forward the JSON data exactly as we received it
            response = await client.post(external_service_url, json=video_map.dict(), timeout=300.0)
            
            # if response.status_code == 404:
            #     print(f"External service returned 404 for URL: {external_service_url}")
            #     raise HTTPException(status_code=404, detail="External processing service endpoint not found. Check the URL path.")
            
            response.raise_for_status() 
            
            return response.json()
            
        except httpx.RequestError as exc:
            print(f"An error occurred while requesting {exc.request.url!r}: {exc}")
            raise HTTPException(status_code=503, detail=f"External processing service unavailable. Is it running on port 8001? Error: {str(exc)}")
        except httpx.HTTPStatusError as exc:
            print(f"Error response {exc.response.status_code} while requesting {exc.request.url!r}.")
            raise HTTPException(status_code=exc.response.status_code, detail=f"External service error: {exc.response.text}")
        
@app.post("/detect-emergency", tags=["Emergency Control"])
async def detect_emergency_proxy(request: schemas.EmergencyRequest):
    """
    Forwards a video path to the emergency detection service running on host port 8002.
    """
    # UPDATE THIS IF NEEDED: Use your PC's real IP if host.docker.internal fails
    # external_service_url = "http://192.168.1.X:8002/detect"
    external_service_url = "http://host.docker.internal:8002/detect"
    
    print(f"Forwarding request to: {external_service_url}")

    async with httpx.AsyncClient() as client:
        try:
            # We forward the JSON data exactly as we received it
            response = await client.post(external_service_url, json=request.dict(), timeout=60.0)
            
            if response.status_code == 404:
                print(f"External service returned 404 for URL: {external_service_url}")
                raise HTTPException(status_code=404, detail="Emergency detection service endpoint not found. Check URL path.")
            
            response.raise_for_status()
            
            # Return whatever the external service returns
            return response.json()
            
        except httpx.RequestError as exc:
            print(f"An error occurred while requesting {exc.request.url!r}: {exc}")
            raise HTTPException(status_code=503, detail=f"Emergency detection service unavailable (Port 8002). Is it running? Error: {str(exc)}")
        except httpx.HTTPStatusError as exc:
            print(f"Error response {exc.response.status_code} while requesting {exc.request.url!r}.")
            raise HTTPException(status_code=exc.response.status_code, detail=f"External service error: {exc.response.text}")
        
@app.post("/detect-emergency-accident", tags=["Emergency Control"])
async def detect_emergency_proxy(request: schemas.EmergencyRequest):
    """
    Forwards a video path to the emergency detection service running on host port 8003.
    """
    # Use host.docker.internal to reach your Windows machine from Docker
    # Your new service is running on port 8003
    external_service_url = "http://host.docker.internal:8003/detect"
    
    # If host.docker.internal fails, uncomment and use your real IP:
    # external_service_url = "http://192.168.1.X:8003/detect"
    
    print(f"Forwarding request to: {external_service_url}")

    async with httpx.AsyncClient() as client:
        try:
            # Forward the request exactly as received
            # Increase timeout because video downloading and processing takes time!
            response = await client.post(external_service_url, json=request.dict(), timeout=500.0)
            
            if response.status_code == 404:
                print(f"External service returned 404 for URL: {external_service_url}")
                raise HTTPException(status_code=404, detail="Emergency detection service endpoint not found. Check URL path.")
            
            response.raise_for_status()
            
            # Return whatever the external service returns
            return response.json()
            
        except httpx.RequestError as exc:
            print(f"An error occurred while requesting {exc.request.url!r}: {exc}")
            raise HTTPException(status_code=503, detail=f"Emergency detection service unavailable (Port 8003). Is it running? Error: {str(exc)}")
        except httpx.HTTPStatusError as exc:
            print(f"Error response {exc.response.status_code} while requesting {exc.request.url!r}.")
            raise HTTPException(status_code=exc.response.status_code, detail=f"External service error: {exc.response.text}")
        
@app.post("/detect-lane-violation", tags=["Lane Violation"])
async def detect_lane_violation_proxy(request: schemas.LaneViolationRequest):
    """
    Forwards lane violation video + timings to the lane violation detection service (port 8004).
    """

    external_service_url = "http://host.docker.internal:8004/process-violation"
    print(f"Forwarding request to: {external_service_url}")

    async with httpx.AsyncClient() as client:
        try:
            # Forward request exactly as required by service
            payload = request.dict()  # safe because schema matches input

            response = await client.post(external_service_url, json=payload, timeout=300.0)

            if response.status_code == 404:
                print(f"External service returned 404 for URL: {external_service_url}")
                raise HTTPException(
                    status_code=404,
                    detail="Lane violation service endpoint not found. Check URL."
                )

            response.raise_for_status()

            return response.json()

        except httpx.RequestError as exc:
            print(f"Request error: {exc}")
            raise HTTPException(
                status_code=503,
                detail=f"Lane violation detection service unavailable (port 8004). Error: {str(exc)}"
            )

        except httpx.HTTPStatusError as exc:
            print(f"Error response: {exc.response.status_code}")
            raise HTTPException(
                status_code=exc.response.status_code,
                detail=f"External service error: {exc.response.text}"
            )

        

@app.post("/detect-helmet", tags=["Emergency Control"])
async def detect_helmet_proxy(request: schemas.EmergencyRequest): # Reusing schema since input is same (video_path)
    """
    Forwards a video path to the helmet detection service running on host port 8005.
    """
    # Use host.docker.internal to reach your Windows machine from Docker
    # Your new service is running on port 8005
    external_service_url = "http://host.docker.internal:8005/process-video"
    
    # If host.docker.internal fails, uncomment and use your real IP:
    # external_service_url = "http://192.168.1.X:8005/process-video"
    
    print(f"Forwarding request to: {external_service_url}")

    async with httpx.AsyncClient() as client:
        try:
            # Forward the request exactly as received
            # We need to map 'video_path' from request to 'video_link' expected by 8005
            payload = {"video_link": request.video_path} 

            # Increase timeout because video downloading and processing takes time!
            response = await client.post(external_service_url, json=payload, timeout=300.0)
            
            if response.status_code == 404:
                print(f"External service returned 404 for URL: {external_service_url}")
                raise HTTPException(status_code=404, detail="Helmet detection service endpoint not found. Check URL path.")
            
            response.raise_for_status()
            
            # Return whatever the external service returns
            return response.json()
            
        except httpx.RequestError as exc:
            print(f"An error occurred while requesting {exc.request.url!r}: {exc}")
            raise HTTPException(status_code=503, detail=f"Helmet detection service unavailable (Port 8005). Is it running? Error: {str(exc)}")
        except httpx.HTTPStatusError as exc:
            print(f"Error response {exc.response.status_code} while requesting {exc.request.url!r}.")
            raise HTTPException(status_code=exc.response.status_code, detail=f"External service error: {exc.response.text}")