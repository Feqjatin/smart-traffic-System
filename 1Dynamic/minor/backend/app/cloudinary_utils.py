import cloudinary
import cloudinary.uploader

cloudinary.config(
    cloud_name=" ",
    api_key=" ",
    api_secret=" ",
    secure=True
)

def upload_video(file_path: str):
    try:
        result = cloudinary.uploader.upload(
            file_path,
            resource_type="video"
        )
        return result["secure_url"]    
    except Exception as e:
        return str(e)

