from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock

import pytest
import pytest_asyncio

from headhunter.apify.client import HeadHunterApify
from headhunter.db import Database


@pytest_asyncio.fixture
async def db():
    """Create an in-memory database for testing."""
    database = Database(":memory:")
    await database.initialize()
    yield database
    await database.close()


@pytest.fixture
def mock_apify():
    """Create a mock Apify client."""
    client = MagicMock(spec=HeadHunterApify)
    client.run_actor = AsyncMock(return_value=[])
    return client
