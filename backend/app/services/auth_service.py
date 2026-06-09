"""Authentication service - register, login, and token refresh."""

from uuid import UUID

from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestException, ConflictException, UnauthorizedException
from app.core.security import (
    create_access_token,
    create_refresh_token,
    hash_password,
    verify_password,
    verify_token,
)
from app.repositories import user_repo
from app.schemas.auth import LoginRequest, RefreshRequest, RegisterRequest, TokenResponse


def _build_tokens(user_id: UUID) -> TokenResponse:
    """Generate access + refresh tokens for a given user id."""
    data = {"sub": str(user_id)}
    return TokenResponse(
        access_token=create_access_token(data),
        refresh_token=create_refresh_token(data),
    )


def register(db: Session, payload: RegisterRequest) -> TokenResponse:
    """Register a new user and return JWT tokens."""
    existing = user_repo.get_by_email(db, payload.email)
    if existing:
        raise ConflictException("A user with this email already exists.")

    user = user_repo.create(
        db,
        {
            "full_name": payload.full_name,
            "email": payload.email.lower(),
            "password_hash": hash_password(payload.password),
        },
    )
    return _build_tokens(user.id)


def login(db: Session, payload: LoginRequest) -> TokenResponse:
    """Authenticate a user and return JWT tokens."""
    user = user_repo.get_by_email(db, payload.email)
    if not user:
        raise UnauthorizedException("Invalid email or password.")

    if not verify_password(payload.password, user.password_hash):
        raise UnauthorizedException("Invalid email or password.")

    if not user.is_active:
        raise UnauthorizedException("This account has been deactivated.")

    return _build_tokens(user.id)


def refresh_token(db: Session, payload: RefreshRequest) -> TokenResponse:
    """Validate a refresh token and issue a fresh token pair."""
    from jose import JWTError

    try:
        token_data = verify_token(payload.refresh_token)
    except JWTError:
        raise UnauthorizedException("Invalid or expired refresh token.")

    if token_data.get("type") != "refresh":
        raise BadRequestException("Token is not a refresh token.")

    user_id = token_data.get("sub")
    if not user_id:
        raise UnauthorizedException("Invalid token payload.")

    user = user_repo.get_by_id(db, UUID(user_id))
    if not user or not user.is_active:
        raise UnauthorizedException("User not found or inactive.")

    return _build_tokens(user.id)
