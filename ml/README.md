# PetFinder AdoptionSpeed baseline

This workflow trains a CPU-friendly, tabular baseline on the **PetFinder.my Adoption Prediction** starter dataset. It predicts the dataset's historical `AdoptionSpeed` class (0–4); it does not estimate medical urgency, donation probability, or guaranteed time-to-adoption.

## Run on Kaggle

1. Create a public Kaggle Notebook for the PetFinder.my – AI Fur Good writeup.
2. Attach the PetFinder.my Adoption Prediction dataset accepted for this competition.
3. Copy the cells from `notebooks/adoption_speed_baseline.ipynb` into that notebook, or import this notebook.
4. Run all cells. The notebook compares a majority-class baseline with a Random Forest pipeline, reports a held-out test score, macro-F1, a classification report, and a confusion matrix.
5. Download `adoption_speed_pipeline.joblib` from the notebook output and place it in `backend/ml/artifacts/` for local inference, or configure `ADOPTION_MODEL_PATH` to the artifact location.

The notebook expects the competition dataset's `train/train.csv` file. Confirm the mounted Kaggle input path in the first data-loading cell and update `DATA_PATH` if Kaggle presents a different folder name.

## API

Authenticated shelter partners can call:

`POST /api/v1/insights/adoption-speed`

The JSON fields correspond to the numeric columns used by the training pipeline. The endpoint returns the predicted class, per-class model probabilities, and explicit limitations. It returns HTTP 503 while no trained artifact is installed; it never substitutes a hand-written score.

## Features and safeguards

- Uses source-dataset profile fields: species/type, age, breed codes, gender, colors, maturity size, fur length, vaccination, deworming, sterilization, health code, quantity, fee, state, video count, and photo count.
- Excludes free-text descriptions and high-cardinality rescuer identifiers from this first baseline.
- Uses a stratified hold-out split and compares against a majority-class baseline.
- Unknown category codes are handled by the fitted one-hot encoder.
- The prediction is an observational estimate from historical adoption records, not a causal explanation or an assessment of an animal's health or welfare needs.
- Model probabilities are probabilities over the five AdoptionSpeed labels, not probabilities of receiving donations.

## Reproducibility

The notebook fixes its random seed, records validation metrics, and exports the complete preprocessing-plus-model pipeline. Keep the public notebook and its metric output with the Kaggle submission. Do not commit private dataset files or model artifacts containing competition data.

## Separate Kaggle leaderboard submission

The notebook `notebooks/adoption_prediction_submission.ipynb` is a separate workflow for the **PetFinder.my Adoption Prediction** leaderboard. It:

1. Locates the competition's `train/train.csv`, `test/test.csv`, and `sample_submission.csv` under `/kaggle/input`.
2. Checks the source columns and the official sample-submission schema.
3. Trains a tabular Random Forest pipeline and reports held-out accuracy, macro-F1, and quadratic weighted kappa.
4. Refits on all labeled rows, predicts the competition test rows, and writes the validated `/kaggle/working/submission.csv`.

Use this notebook only when making a submission to the separate Adoption Prediction leaderboard. It does not replace or modify `notebooks/adoption_speed_baseline.ipynb`, which remains the model-training artifact workflow for the PawFund AI hackathon.
