from sqlalchemy import inspect, select, text

from app.data.campaigns import DEMO_CAMPAIGNS
from app.db.database import Base, SessionLocal, engine
from app.db.models import CampaignRecord, DonationRecord  # noqa: F401 - register table metadata
from app.db.shelter_models import AnimalRecord, ShelterRecord  # noqa: F401 - register table metadata


def initialize_database() -> None:
    """Create development tables, apply compatibility upgrades, and seed.

    Use versioned Alembic migrations for future production schema changes.
    """
    Base.metadata.create_all(bind=engine)

    inspector = inspect(engine)
    shelter_columns = {
        column["name"] for column in inspector.get_columns("shelters")
    }
    if "password_hash" not in shelter_columns:
        with engine.begin() as connection:
            connection.execute(
                text("ALTER TABLE shelters ADD COLUMN password_hash VARCHAR(255)")
            )

    campaign_columns = {
        column["name"] for column in inspect(engine).get_columns("campaigns")
    }
    if "shelter_id" not in campaign_columns:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "ALTER TABLE campaigns ADD COLUMN "
                    "shelter_id VARCHAR(36) REFERENCES shelters(id)"
                )
            )

    if "animal_id" not in campaign_columns:
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE campaigns ADD COLUMN animal_id VARCHAR(36)"))

    with engine.begin() as connection:
        connection.execute(text("CREATE INDEX IF NOT EXISTS ix_campaigns_shelter_id ON campaigns (shelter_id)"))
        connection.execute(text("CREATE INDEX IF NOT EXISTS ix_campaigns_animal_id ON campaigns (animal_id)"))

    with SessionLocal() as db:
        first_campaign = db.scalar(select(CampaignRecord.id).limit(1))
        if first_campaign is not None:
            return
        db.add_all(
            CampaignRecord(**campaign.model_dump())
            for campaign in DEMO_CAMPAIGNS
        )
        db.commit()
