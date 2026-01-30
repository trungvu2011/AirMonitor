"""
API endpoints for Notification management
"""
from fastapi import APIRouter, HTTPException, Body
from pydantic import BaseModel
from app.services.notification_service import notification_service
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/notifications", tags=["Notifications"])

class TokenRegistration(BaseModel):
    token: str
    user_id: str
    platform: str = "unknown"

@router.post("/register")
async def register_push_token(data: TokenRegistration):
    """
    Register an Expo Push Token for a user
    """
    success = await notification_service.register_token(
        data.user_id, 
        data.token, 
        data.platform
    )
    
    if not success:
        raise HTTPException(status_code=500, detail="Failed to register token")
    
    return {"status": "success", "message": "Token registered successfully"}
