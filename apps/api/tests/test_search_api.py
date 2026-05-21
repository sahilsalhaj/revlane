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


def test_search_api_filters_instead_of_returning_every_product(client: TestClient, seeded_marketplace: dict[str, object]):
    response = client.get("/api/search", params={"q": "skyline"})

    assert response.status_code == 200
    payload = response.json()
    assert payload["total"] == 1
    assert [item["slug"] for item in payload["items"]] == ["mini-gt-nissan-skyline-gt-r-r34"]


def test_search_api_ignores_noisy_one_character_candidate_tokens(
    client: TestClient, seeded_marketplace: dict[str, object]
):
    response = client.get("/api/search", params={"q": "R34"})

    assert response.status_code == 200
    payload = response.json()
    assert payload["total"] == 1
    assert [item["slug"] for item in payload["items"]] == ["mini-gt-nissan-skyline-gt-r-r34"]


def test_search_api_empty_query_intentionally_returns_all_products(
    client: TestClient, seeded_marketplace: dict[str, object]
):
    response = client.get("/api/search", params={"q": ""})

    assert response.status_code == 200
    assert response.json()["total"] == 2
