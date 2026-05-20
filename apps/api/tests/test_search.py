from decimal import Decimal

from app.services.search import SearchDocument, normalize_query, rank_documents


def test_normalize_query_collapses_r34_variants():
    assert normalize_query("r34") == "r34"
    assert normalize_query("r 34") == "r34"
    assert normalize_query("r-34") == "r34"


def test_rank_documents_prioritizes_skyline_r34_matches():
    docs = [
        SearchDocument(
            id="1",
            name="MINI GT Nissan Skyline GT-R R34",
            brand="MINI GT",
            scale="1:64",
            tags=["JDM", "R34"],
            price=Decimal("1499"),
            quantity_remaining=4,
            slug="mini-gt-nissan-skyline-gt-r-r34",
            description="Detailed Skyline GT-R R34",
        ),
        SearchDocument(
            id="2",
            name="Porsche 911 GT3 RS",
            brand="Tarmac Works",
            scale="1:64",
            tags=["Porsche"],
            price=Decimal("1299"),
            quantity_remaining=3,
            slug="porsche-911-gt3-rs",
            description="Track Porsche",
        ),
    ]

    ranked = rank_documents("r-34", docs)

    assert ranked[0][0].id == "1"
    assert ranked[0][1] > ranked[-1][1] if len(ranked) > 1 else True


def test_search_handles_aliases_typos_spacing_and_punctuation():
    docs = [
        SearchDocument(
            id="r34",
            name="MINI GT Nissan Skyline GT-R R34",
            brand="MINI GT",
            scale="1:64",
            tags=["JDM", "R34"],
            price=Decimal("1499"),
            quantity_remaining=4,
            slug="mini-gt-nissan-skyline-gt-r-r34",
            description="Bayside blue collector release",
        ),
        SearchDocument(
            id="kaido",
            name="Kaido House Datsun 510 Wagon",
            brand="Kaido House",
            scale="1:64",
            tags=["JDM", "Limited"],
            price=Decimal("1899"),
            quantity_remaining=2,
            slug="kaido-house-datsun-510-wagon",
            description="Opening hood wagon",
        ),
        SearchDocument(
            id="noise",
            name="AutoArt Porsche 911 GT3 RS",
            brand="AutoArt",
            scale="1:18",
            tags=["Porsche"],
            price=Decimal("8999"),
            quantity_remaining=1,
            slug="autoart-porsche-911-gt3-rs",
            description="Large scale Porsche",
        ),
    ]

    for query in ["r34", "r 34", "r-34", "skyline r34", "34", "gtr", "gt-r", "MINI   gt!!", "minigt"]:
        assert rank_documents(query, docs)[0][0].id == "r34"

    for query in ["kaido house", "Kaido-house", "kaido hous"]:
        assert rank_documents(query, docs)[0][0].id == "kaido"

    ranked = rank_documents("porche", docs)
    assert ranked[0][0].id == "noise"
