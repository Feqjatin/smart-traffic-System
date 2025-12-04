import cloudinary
import cloudinary.uploader

cloudinary.config(
    cloud_name="doloiinmw",
    api_key="678632261215826",
    api_secret="ukjdGatpxMDJRh4y2n00DoEkM-M",
    secure=True
)

def upload_video(file_path: str):
    try:
        result = cloudinary.uploader.upload(
            file_path,
            resource_type="video"
        )
        return result["secure_url"]   # Cloudinary URL
    except Exception as e:
        return str(e)

