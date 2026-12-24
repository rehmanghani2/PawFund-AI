# PawFund AI

AI-assisted animal-rescue fundraising platform developed for the PetFinder.my – AI Fur Good competition.

## Project status

The repository is being built incrementally. The current backend milestone provides a small FastAPI service with a root endpoint and a health check. Frontend, database, machine-learning workflows, and fundraising features will be added in separate, reviewable changes.

## Planned architecture

- **Frontend:** Next.js, TypeScript, and Tailwind CSS
- **Backend:** FastAPI and Python
- **Database:** PostgreSQL
- **Machine learning:** reproducible training and evaluation notebooks, with model outputs integrated through the API

## Backend quick start

Python 3.10 or newer is recommended.

```bash
cd backend
python -m venv .venv
```

Activate the environment:

```powershell
.venv\\Scripts\\Activate.ps1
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

## Run backend tests

From the `backend` directory:

```bash
python -m pytest
```

## Competition integrity

Model outputs will be presented according to the labels and evidence available in the competition datasets. Engagement or popularity estimates must not be described as donation probability, and adoption predictions must not be presented as clinical urgency assessments. Shelter-provided care needs and fundraising targets should remain explicitly shelter-entered information.

## Repository layout

```text
backend/   FastAPI service and tests
frontend/  Web application (being initialized)
ml/        Dataset analysis, training, and evaluation
docs/      Architecture and project documentation
```
