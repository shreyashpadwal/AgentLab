"""User profile service."""

from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestException, NotFoundException
from app.core.security import hash_password, verify_password
from app.repositories import user_repo
from app.schemas.user import PasswordChange, UserResponse, UserUpdate


def get_profile(db: Session, user_id: UUID) -> UserResponse:
    """Return the profile of a given user."""
    user = user_repo.get_by_id(db, user_id)
    if not user:
        raise NotFoundException("User not found.")
    return UserResponse.model_validate(user)


def update_profile(db: Session, user_id: UUID, payload: UserUpdate) -> UserResponse:
    """Update the authenticated user's profile fields."""
    user = user_repo.get_by_id(db, user_id)
    if not user:
        raise NotFoundException("User not found.")

    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        raise BadRequestException("No fields to update.")

    user = user_repo.update(db, user, update_data)
    return UserResponse.model_validate(user)


def change_password(db: Session, user_id: UUID, payload: PasswordChange) -> None:
    """Change the user's password after verifying the current one."""
    user = user_repo.get_by_id(db, user_id)
    if not user:
        raise NotFoundException("User not found.")

    if not verify_password(payload.current_password, user.password_hash):
        raise BadRequestException("Current password is incorrect.")

    user_repo.update(db, user, {"password_hash": hash_password(payload.new_password)})
