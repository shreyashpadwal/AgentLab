"""FastAPI dependencies for auth and database sessions."""

from uuid import UUID

from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import verify_token
from app.core.exceptions import UnauthorizedException
from app.models.user import User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Decode JWT and return the current authenticated user."""
    try:
        payload = verify_token(token)
        user_id: str | None = payload.get("sub")
        token_type: str | None = payload.get("type")

        if user_id is None:
            raise UnauthorizedException("Invalid authentication token.")
        if token_type != "access":
            raise UnauthorizedException("Invalid token type. Use an access token.")
    except JWTError:
        raise UnauthorizedException("Could not validate credentials.")

    user = db.query(User).filter(User.id == UUID(user_id)).first()

    if user is None:
        raise UnauthorizedException("User not found.")
    if not user.is_active:
        raise UnauthorizedException("User account is deactivated.")

    return user
