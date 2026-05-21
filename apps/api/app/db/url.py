from sqlalchemy.engine import make_url


def describe_database_url(database_url: str) -> str:
    url = make_url(database_url)
    if url.drivername.startswith("sqlite"):
        return f"{url.drivername} database={url.database}"
    return f"{url.drivername} host={url.host} port={url.port or 'default'} database={url.database}"


def create_engine_kwargs(database_url: str) -> dict[str, object]:
    if database_url.startswith("sqlite"):
        return {"connect_args": {"check_same_thread": False}}
    if database_url.startswith("postgresql+psycopg"):
        return {
            "connect_args": {"prepare_threshold": None},
            "pool_pre_ping": True,
            "pool_recycle": 300,
        }
    return {"pool_pre_ping": True}
