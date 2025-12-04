from cloudinary_utils import upload_video   # Import from your cloudinary.py

if __name__ == "__main__":
    url = upload_video("traffic2.mp4")   # Change to your local video file
    print("Uploaded Video URL:", url)
