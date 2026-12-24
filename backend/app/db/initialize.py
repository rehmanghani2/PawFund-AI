from sqlalchemy import select
from sqlalchemy.orm import Session

from app.data.campaigns import DEMO_CAMPAIGNS
from app.db.database import Base, SessionLocal, engine
from app.db.models import CampaignRecord


def initialize_database() -> None:
    """Create the initial schema and seed demo records only when empty.

    Schema creation is suitable for this development milestone. Production
    schema changes should be managed with versioned Alembic migrations.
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
