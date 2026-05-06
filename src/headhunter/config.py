from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    apify_api_token: str = ""
    apollo_api_key: str = ""
    db_path: str = "data/headhunter.db"

    # Configurable Apify actor IDs — swap these to use different actors
    apify_actor_linkedin: str = "orgupdate/linkedin-jobs-scraper"
    apify_actor_indeed: str = "misceres/indeed-scraper"
    apify_actor_glassdoor: str = "orgupdate/glassdoor-jobs-scraper"
    apify_actor_google: str = "orgupdate/google-jobs-scraper"
    apify_actor_generic: str = "apify/website-content-crawler"


settings = Settings()
