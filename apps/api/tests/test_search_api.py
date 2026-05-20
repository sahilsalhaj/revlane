from fastapi.testclient import TestClient


def test_search_api_handles_collector_query_variants(client: TestClient, seeded_marketplace: dict[str, object]):
    for query in ["r34", "r 34", "r-34", "skyline r34", "34", "gtr", "gt-r", "mini gt", "MINI   GT!!"]:
        response = client.get("/api/search", params={"q": query})

        assert response.status_code == 200
        assert response.json()["items"][0]["slug"] == "mini-gt-nissan-skyline-gt-r-r34"


def test_search_api_handles_brand_terms_and_typo_fallback(client: TestClient, seeded_marketplace: dict[str, object]):
    response = client.get("/api/search", params={"q": "kaido hous"})

    assert response.status_code == 200
    assert response.json()["items"][0]["slug"] == "kaido-house-datsun-510-wagon"
