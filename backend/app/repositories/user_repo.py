"""User repository - data-access layer for User model."""

from typing import Any, Dict, Optional
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.user import User


def get_by_id(db: Session, user_id: UUID) -> Optional[User]:
    """Fetch a user by primary key."""
    return db.query(User).filter(User.id == user_id).first()


def get_by_email(db: Session, email: str) -> Optional[User]:
    """Fetch a user by email (case-insensitive)."""
    return db.query(User).filter(User.email == email.lower()).first()


def create(db: Session, user_data: Dict[str, Any]) -> User:
    """Insert a new user row."""
    user = User(**user_data)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def update(db: Session, user: User, update_data: Dict[str, Any]) -> User:
    """Update an existing user with a dict of changed fields."""
    for key, value in update_data.items():
        setattr(user, key, value)
    db.commit()
    db.refresh(user)
    return user
