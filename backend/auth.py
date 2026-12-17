# backend/auth.py
import os
import jwt
from jwt import PyJWKClient
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()

# HTTP Bearer scheme for extracting the token from the Authorization header
bearer_scheme = HTTPBearer(auto_error=False)

@dataclass
class AuthenticatedUser:
    sub: str  # User UUID
    email: str | None
    role: str
    claims: dict
    raw_token: str

# Cache the PyJWKClient (it internally caches keys)
_jwks_client: PyJWKClient | None = None

### Mental Model in One Line
# - **`jwks_client`** = The keyring manager that fetches, caches, and picks the right public key for a token's `kid`.
# - **`get_jwks_client()`** = The gatekeeper that builds that keyring manager **once** on first use and hands out that same instance every time after.

def get_jwks_client() -> PyJWKClient:
    global _jwks_client
    if _jwks_client is None:
        supabase_url = os.getenv("SUPABASE_URL", "").rstrip("/")
        if not supabase_url:
            raise RuntimeError("SUPABASE_URL environment variable is not set")
        jwks_url = f"{supabase_url}/auth/v1/.well-known/jwks.json"
        # The client automatically fetches and caches the public keys
        _jwks_client = PyJWKClient(jwks_url, cache_jwk_set=True, lifespan=300)
    return _jwks_client

def verify_supabase_jwt(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
) -> AuthenticatedUser:
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials
    jwks_client = get_jwks_client()

    try:
        # 1. Get the signing key from the JWKS based on the token's 'kid' header
        signing_key = jwks_client.get_signing_key_from_jwt(token)

        # 2. Decode and verify the JWT
        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["ES256", "RS256"],  # Supabase uses ES256 or RS256
            options={
                "verify_exp": True,       # Verify expiration
                "verify_aud": False,      # Supabase handles audience; disable to simplify
                "verify_iss": False,      # Optionally verify issuer if desired
            },
        )

        # 3. Extract user info from the verified claims
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token missing 'sub' claim",
            )

        return AuthenticatedUser(
            sub=user_id,
            email=payload.get("email"),
            role=payload.get("role", "authenticated"),
            claims=payload,
            raw_token=token
        )

    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired",
        )
    except jwt.InvalidTokenError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid token: {str(e)}",
        )