import json, keras
from keras.utils import load_img, img_to_array

m = keras.models.load_model("models/wheat_disease_classifier.keras", compile=False)
names = json.load(open("data/class_labels.json"))
img = load_img(r"C:\Users\HP\Downloads\yellowRust.jpg", target_size=(224, 224), interpolation="bicubic")
p = m.predict(img_to_array(img)[None], verbose=0)[0]
print({n: round(float(v), 3) for n, v in zip(names, p)})