# backend/uploads.py
import hashlib
import os
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from supabase import create_client, Client
from auth import verify_supabase_jwt, AuthenticatedUser

router = APIRouter(prefix="/api/uploads", tags=["uploads"])

BUCKET = os.getenv("ASSETS_BUCKET", "assets")


def _supabase_for_user(user: AuthenticatedUser) -> Client:
    """
    Create a Supabase client carrying the user's JWT so RLS policies
    on public.assets evaluate against this user.

    Note: ClientOptions(headers=...) is intentionally avoided because
    supabase-py 2.24.0 has a bug where ClientOptions lacks a 'storage'
    attribute, causing AttributeError during client creation.
    """
    client = create_client(
        os.getenv("SUPABASE_URL"),
        os.getenv("SUPABASE_ANON_KEY"),
    )
    # Scope all PostgREST (table/RPC) calls to this user's JWT → RLS enforces isolation
    client.postgrest.auth(user.raw_token)
    return client


# ---------- Request / Response models ----------

class RegisterUploadRequest(BaseModel):
    filename: str
    content_type: str
    size_bytes: int
    sha256: str = Field(..., min_length=64, max_length=64)


class RegisterUploadResponse(BaseModel):
    asset_id: str
    storage_path: str
    duplicate: bool = False
    existing_asset_id: str | None = None


class CompleteUploadRequest(BaseModel):
    asset_id: str


# ---------- Endpoints ----------

@router.post("/register", response_model=RegisterUploadResponse)
def register_upload(
    body: RegisterUploadRequest,
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
):
    """
    Called BEFORE the TUS upload starts.
    1. Checks for a duplicate by (user_id, sha256).
    2. If duplicate -> returns the existing asset so the client can skip upload.
    3. Otherwise -> inserts a 'pending' row and returns the storage path.
    """
    sb = _supabase_for_user(user)

    # --- Duplicate check ---
    existing = (
    sb.table("assets")
    .select("id, status, storage_path")
    .eq("user_id", user.sub)
    .eq("sha256", body.sha256)
    .execute()
    )

    # .data is a list: empty when no duplicate exists
    if existing.data:
        row = existing.data[0]
        if row["status"] == "completed":
            return RegisterUploadResponse(
                asset_id=row["id"],
                storage_path=row["storage_path"],
                duplicate=True,
                existing_asset_id=row["id"],
            )
        return RegisterUploadResponse(
            asset_id=row["id"],
            storage_path=row["storage_path"],
            duplicate=False,
            existing_asset_id=row["id"],
        )

    # --- No duplicate: create a new asset row ---
    # Generate the asset id client-side? No — insert without id and let DB default it.
    try:
        insert = (
            sb.table("assets")
            .insert(
                {
                    "user_id": user.sub,
                    "original_filename": body.filename,
                    "content_type": body.content_type,
                    "size_bytes": body.size_bytes,
                    "sha256": body.sha256,
                    "status": "pending",
                    "storage_path": "",  # placeholder, updated below
                }
            )
            .execute()
        )

        asset_id = insert.data[0]["id"]
        storage_path = f"{user.sub}/{asset_id}/{body.filename}"

        sb.table("assets").update({"storage_path": storage_path}).eq(
            "id", asset_id
        ).execute()

        return RegisterUploadResponse(
            asset_id=asset_id,
            storage_path=storage_path,
            duplicate=False,
        )
    except Exception as e:
        # Unique violation (23505) -> another request registered the same hash
        if "23505" in str(e):
            existing = (
                sb.table("assets")
                .select("id, status, storage_path")
                .eq("user_id", user.sub)
                .eq("sha256", body.sha256)
                .execute()
            )
            if not existing.data:
                raise HTTPException(status_code=500, detail=str(e))
            row = existing.data[0]
            return RegisterUploadResponse(
                asset_id=row["id"],
                storage_path=row["storage_path"],
                duplicate=(row["status"] == "completed"),
                existing_asset_id=row["id"],
            )
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/complete")
def complete_upload(
    body: CompleteUploadRequest,
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
):
    """
    Called AFTER the TUS upload succeeds.
    Marks the asset as completed. The row is scoped by RLS to the user.
    """
    sb = _supabase_for_user(user)
    result = (
        sb.table("assets")
        .update(
            {
                "status": "completed",
                "completed_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        .eq("id", body.asset_id)
        .eq("user_id", user.sub)
        .execute()
    )
    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Asset not found or not owned by user",
        )
    return {"status": "completed", "asset_id": body.asset_id}


@router.post("/fail")
def fail_upload(
    body: CompleteUploadRequest,
    user: AuthenticatedUser = Depends(verify_supabase_jwt),
):
    """Optional: mark a failed upload so the user can retry later."""
    sb = _supabase_for_user(user)
    sb.table("assets").update({"status": "failed"}).eq(
        "id", body.asset_id
    ).eq("user_id", user.sub).execute()
    return {"status": "failed"}