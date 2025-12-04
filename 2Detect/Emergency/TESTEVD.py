 
from tensorflow import keras

 
model = keras.models.load_model("E:/Minor/Emergency/my_model.keras")
 

from PIL import Image
import numpy as np
from tensorflow import keras

 
 
img_path = "/content/ambulance_PNG36.png"
 
img = Image.open(img_path).convert('RGB')
img = img.resize((224, 224))             
img_array = np.array(img) / 255.0        
img_array = np.expand_dims(img_array, axis=0)   
 
predictions = model.predict(img_array)
print("Raw predictions:", predictions)
 

print(predictions[0][0])

if predictions[0][0]>0.2:
  pred_class=1
else:
  pred_class=0



print("Predicted class index:", pred_class)


 




