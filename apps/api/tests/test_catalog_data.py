from app.catalog_data import DIECAST_BRANDS


def test_diecast_brand_catalog_includes_premium_additions():
    brand_slugs = {slug for _name, slug in DIECAST_BRANDS}

    assert {
        "mj-models",
        "supcar",
        "pgm",
        "motorhelix",
        "street-buster",
        "demon-king",
        "star-race",
        "tpc",
    }.issubset(brand_slugs)
