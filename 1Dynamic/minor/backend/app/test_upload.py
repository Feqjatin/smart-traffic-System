from cloudinary_utils import upload_video    

if __name__ == "__main__":
    url = upload_video("traffic2.mp4")   
    print("Uploaded Video URL:", url)
