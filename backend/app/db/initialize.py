from sqlalchemy import select

from app.data.campaigns import DEMO_CAMPAIGNS
from app.db.database import Base, SessionLocal, engine
from app.db.models import CampaignRecord
from app.db.shelter_models import ShelterRecord  # noqa: F401 - register table metadata


def initialize_database() -> None:
    """Create development tables and seed demo campaigns once.

    Use versioned Alembic migrations before production deployment.
    """
    Base.metadata.create_all(bind=engine)

    with SessionLocal() as db:
        first_campaign = db.scalar(select(CampaignRecord.id).limit(1))
        if first_campaign is not None:
            return

        db.add_all(
            CampaignRecord(**campaign.model_dump())
            for campaign in DEMO_CAMPAIGNS
        )
        db.commit()
