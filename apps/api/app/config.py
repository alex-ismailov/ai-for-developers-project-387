from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(extra="ignore")

    database_url: str | None = Field(
        default=None,
        validation_alias="DATABASE_URL",
    )

    # Test/E2E time seam (spec #12): an ISO 8601 UTC instant that pins
    # `clock.get_now`. Unset in normal runs.
    now_override: str | None = None


settings = Settings()
