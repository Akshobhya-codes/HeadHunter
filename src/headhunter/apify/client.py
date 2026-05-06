from __future__ import annotations

from apify_client import ApifyClientAsync


class HeadHunterApify:
    """Thin async wrapper around the Apify API."""

    def __init__(self, api_token: str):
        self._token = api_token
        self._client = ApifyClientAsync(token=api_token) if api_token else None

    async def run_actor(
        self,
        actor_id: str,
        input_data: dict,
        timeout_secs: int = 120,
    ) -> list[dict]:
        """Run an Apify actor synchronously (wait for finish) and return dataset items."""
        if not self._client:
            raise RuntimeError(
                "Apify API token is not configured. "
                "Set APIFY_API_TOKEN in your .env file."
            )

        run = await self._client.actor(actor_id).call(
            run_input=input_data,
            timeout_secs=timeout_secs,
        )

        dataset_id = run.get("defaultDatasetId")
        if not dataset_id:
            return []

        dataset_items = await self._client.dataset(dataset_id).list_items()
        return dataset_items.items if dataset_items else []
