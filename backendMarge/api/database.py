# This file handles all the database connection logic.
from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

# The database URL tells SQLAlchemy how to connect to our PostgreSQL database.
# The user, password, host (db), and db name come from our docker-compose.yml file.
SQLALCHEMY_DATABASE_URL = "postgresql://admin:secret@db/traffic_system"

# The 'engine' is the core interface to the database.
engine = create_engine(SQLALCHEMY_DATABASE_URL)

# A SessionLocal class is a factory for creating new database sessions.
# A session is what you use to actually talk to the database.
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base will be used as a base class for our database models (tables).
Base = declarative_base()
