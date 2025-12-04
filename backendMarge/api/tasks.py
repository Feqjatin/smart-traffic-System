import time
from api.celery_config import app as celery_app
from api.database import SessionLocal
from api.models import Violation

@celery_app.task
def process_violation_video_task(video_path, signal_state):
    """
    This is a placeholder task that simulates processing a video and saves a dummy violation.
    """
    print(f"WORKER: Starting violation processing for {video_path}")
    print(f"WORKER: Signal state was: {signal_state}")
    
    # Simulate a long-running process
    time.sleep(10) 
    
    db = SessionLocal()
    try:
        # Use a dummy plate number for now
        detected_plate = "GJ01AB1234" 
        
        new_violation = Violation(
            license_plate=detected_plate,
            video_path=video_path
        )
        db.add(new_violation)
        db.commit()
        db.refresh(new_violation)
        print(f"WORKER: Successfully saved dummy violation for plate {new_violation.license_plate} to DB.")
    finally:
        db.close()
    
    print(f"WORKER: Finished violation processing for {video_path}")
    return {"status": "Violation processed and saved", "video": video_path}


@celery_app.task
def process_emergency_video_task(video_path):
    """
    A placeholder task that simulates processing for emergency vehicles.
    """
    print(f"WORKER: Starting EMERGENCY processing for {video_path}")
    
    # Simulate a faster process
    time.sleep(3)
    
    print(f"WORKER: Finished EMERGENCY processing for {video_path}")
    return {"status": "Emergency vehicle processed", "video": video_path}