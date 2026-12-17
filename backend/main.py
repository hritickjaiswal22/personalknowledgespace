# backend/main.py
from fastapi import FastAPI, Depends
from auth import verify_supabase_jwt, AuthenticatedUser
from uploads import router as uploads_router

app = FastAPI(title="Knowledge Base API")

app.include_router(uploads_router)

@app.get("/api/health")
def health_check():
    return {"status": "ok"}

@app.get("/api/me")
def get_current_user(user: AuthenticatedUser = Depends(verify_supabase_jwt)):
    """
    This endpoint is protected. It requires a valid Supabase JWT.
    """
    return {
        "user_id": user.sub,
        "email": user.email,
        "role": user.role,
    }