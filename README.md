# PawFund AI

AI-assisted digital fundraising platform developed for the **PetFinder.my – AI Fur Good** competition.

## Current capabilities

- Public animal-rescue campaign discovery and campaign detail pages.
- Shelter registration, authentication, campaign management, and dashboard.
- Shelter-owned animal profile CRUD at `/shelter/animals`, including listing, health, care, and PetFinder model attributes.
- Optional shelter-owned animal-to-campaign linking, with ownership validation.
- Public campaign pages show the linked animal's shelter-provided photo, description, and listing context when available.
- Admin shelter application review portal at `/admin` (requires the backend `ADMIN_API_KEY`).
- Simulated donations with idempotency protection and donor-anonymity handling.
- Shelter-scoped donation analytics and CSV reporting.
- A reproducible PetFinder AdoptionSpeed model-training notebook, authenticated inference API, and shelter-facing AI insights page at `/shelter/insights`.
- Per-animal AdoptionSpeed inference from saved profile attributes at `POST /api/v1/animals/{animal_id}/adoption-speed`.

## Architecture

- **Frontend:** Next.js 16, TypeScript, and Tailwind CSS
- **Backend:** FastAPI and Python
- **Database:** SQLAlchemy with SQLite fallback and PostgreSQL support
- **Model:** CPU-friendly scikit-learn tabular pipeline trained from the PetFinder.my Adoption Prediction starter dataset

## Backend quick start

Python 3.10 or newer is recommended.

```bash
cd backend
python -m venv .venv
```

Activate the environment:

```powershell
.venv\Scripts\Activate.ps1
```

On macOS/Linux or Git Bash:

```bash
source .venv/bin/activate
```

Install dependencies and run the API:

```bash
python -m pip install -r requirements.txt
uvicorn app.main:app --reload
```

The service is available at:

- `http://127.0.0.1:8000/` — service welcome response
- `http://127.0.0.1:8000/api/v1/health` — health check
- `http://127.0.0.1:8000/docs` — interactive API documentation

The frontend admin review page is available at `http://localhost:3000/admin`. Configure `ADMIN_API_KEY` in the backend environment; administrators enter it in the page when opening the review queue. The key is not stored in browser local storage.

## AdoptionSpeed model

The public Kaggle training workflow is in [`ml/notebooks/adoption_speed_baseline.ipynb`](ml/notebooks/adoption_speed_baseline.ipynb). Read [`ml/README.md`](ml/README.md) for dataset attachment, validation, and deployment instructions.

After running the notebook, place the exported `adoption_speed_pipeline.joblib` under `backend/ml/artifacts/`, or set `ADOPTION_MODEL_PATH` to its location. The authenticated shelter endpoint is:

`POST /api/v1/insights/adoption-speed`

The shelter dashboard links to `/shelter/insights`, where an authenticated shelter can submit the 19 PetFinder listing features and view the predicted historical category with class probabilities and limitations. Shelters can also manage profiles at `/shelter/animals`; each profile stores the 19 model inputs and can request an estimate directly from its saved values. Campaigns may optionally reference one animal profile belonging to the same shelter. Breed, color, and state fields use numeric codes from the source dataset. The API returns HTTP 503 until a trained model artifact is installed. It predicts the historical AdoptionSpeed category only; it does not estimate medical urgency, donation probability, or a guaranteed adoption timeline. Do not commit the dataset or model artifact to Git.

## Run backend tests

From the `backend` directory:

```bash
python -m pytest
```

## Competition integrity

- Never scrape, crawl, or send automated requests to the live PetFinder.my website, app, or production endpoints.
- Model outputs must stay within the meaning of the source labels.
- Pawpularity is not donation probability.
- AdoptionSpeed is not clinical urgency.
- Shelter-provided care needs and fundraising targets must remain explicitly entered and verified by shelters.
- Checkout is simulated; the platform does not collect real payments.

## Repository layout

```text
backend/   FastAPI service, database models, and tests
frontend/  Next.js fundraising and shelter portal
ml/        Reproducible dataset analysis, training, and evaluation
docs/      Project documentation
```


### AI-assisted campaign discovery

The public campaign browser includes an AI-assisted discovery layer at
`/api/v1/campaigns/ai-discovery`. It evaluates active campaigns linked to
available or pending animal profiles using the historical AdoptionSpeed
pipeline. Campaigns are ordered by the model probability for the longest
historical AdoptionSpeed category, with the remaining campaign funding gap
used as a tie-breaker.

This feature is a discovery aid only. AdoptionSpeed is not a medical
assessment, rescue-urgency score, donation-likelihood estimate, or guarantee
of adoption. The endpoint requires the trained model artifact to be installed;
if it is unavailable, the ordinary public campaign list remains usable and
the frontend displays an AI-discovery availability notice. Campaigns without
a linked animal profile are still shown in the ordinary campaign list but
are not ranked by this model.

### Shelter fundraising guidance

Approved shelters can open `/shelter/fundraising-guidance` from their dashboard.
The authenticated `GET /api/v1/insights/fundraising-guidance` endpoint
reviews shelter-owned campaigns and their recorded simulated payment outcomes.
It provides transparent, rule-based recommendations about campaign readiness,
funding progress, payment attempts, story completeness, and linked animal
profiles. Each recommendation includes the evidence used and a practical
suggested action.

This is explainable decision support, not a donor-behaviour model or a
prediction of future donations. The current campaign schema does not store
campaign creation timestamps, so the guidance does not claim to calculate
fundraising velocity or campaign-age trends. Amounts remain separated by
currency, and simulated payments must not be described as real funds received.
