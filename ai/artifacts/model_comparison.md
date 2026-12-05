# Perbandingan Model Klasifikasi Intent (T25 & T29)

Total dataset: **210 sampel** (split 80% train / 20% test, 5-fold Stratified CV).

| Model | CV F1-Macro | Test Accuracy | Test F1-Macro | Test F1-Weighted | Latency (ms/sample) |
| --- | ---: | ---: | ---: | ---: | ---: |
| TF-IDF + LogisticRegression | 0.8877 | 0.9762 | 0.9760 | 0.9760 | 0.055 |
| TF-IDF + CalibratedLinearSVC | 0.8954 | 0.9524 | 0.9495 | 0.9495 | 0.158 |
| TF-IDF + ComplementNB | 0.8381 | 0.8571 | 0.8485 | 0.8485 | 0.030 |

Model terbaik: **TF-IDF + LogisticRegression** (dilatih ulang pada 100% data dan disimpan ke `artifacts/intent.joblib`).

## Classification Report (Model Terbaik pada Test Split)

```text
precision    recall  f1-score   support

    cek_antrean       1.00      1.00      1.00         6
di_luar_konteks       1.00      1.00      1.00         6
          pesan       1.00      1.00      1.00         6
         sapaan       0.86      1.00      0.92         6
    tanya_harga       1.00      0.83      0.91         6
 tanya_jam_buka       1.00      1.00      1.00         6
     tanya_menu       1.00      1.00      1.00         6

       accuracy                           0.98        42
      macro avg       0.98      0.98      0.98        42
   weighted avg       0.98      0.98      0.98        42
```
