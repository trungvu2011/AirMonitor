"""
Automation API Router
API endpoints for managing automation rules
"""
from fastapi import APIRouter, HTTPException, status
from typing import List, Optional
from datetime import datetime
import uuid

from app.models.automation_rule_model import (
    AutomationRuleCreate,
    AutomationRuleUpdate,
    AutomationRuleResponse
)
from app.database.mongo_client import db

router = APIRouter(
    prefix="/automation",
    tags=["Automation"]
)


@router.get("/rules", response_model=List[AutomationRuleResponse])
async def get_automation_rules(
    station_id: Optional[str] = None,
    device_id: Optional[str] = None
):
    """
    Get automation rules
    
    - **station_id**: Get all rules for a station (optional)
    - **device_id**: Get rule for a specific device (optional)
    """
    if device_id:
        # Get rule for specific device
        rule = await db.get_automation_rule_by_device(device_id)
        if not rule:
            return []
        return [_to_response(rule)]
    
    elif station_id:
        # Get all rules for station
        rules = await db.get_automation_rules(station_id, enabled_only=False)
        return [_to_response(rule) for rule in rules]
    
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Either station_id or device_id must be provided"
        )


@router.post("/rules", response_model=AutomationRuleResponse, status_code=status.HTTP_201_CREATED)
async def create_automation_rule(rule_data: AutomationRuleCreate):
    """
    Create automation rule for a device
    
    Note: Each device can only have 1 automation rule.
    If a rule already exists for the device, use PUT to update it.
    """
    # Check if device exists
    device = await db.get_device(rule_data.device_id)
    if not device:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Device {rule_data.device_id} not found"
        )
    
    # Check if rule already exists for this device
    existing_rule = await db.get_automation_rule_by_device(rule_data.device_id)
    if existing_rule:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Automation rule already exists for device {rule_data.device_id}. Use PUT to update."
        )
    
    # Validate that at least one threshold is set
    if not rule_data.turn_on_threshold and not rule_data.turn_off_threshold:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="At least one threshold (turn_on or turn_off) must be set"
        )
    
    # Generate unique rule_id
    rule_id = f"rule_{uuid.uuid4().hex[:12]}"
    
    now = datetime.utcnow()
    rule_doc = {
        "rule_id": rule_id,
        "device_id": rule_data.device_id,
        "station_id": rule_data.station_id,
        "enabled": rule_data.enabled,
        "turn_on_threshold": rule_data.turn_on_threshold.model_dump() if rule_data.turn_on_threshold else None,
        "turn_off_threshold": rule_data.turn_off_threshold.model_dump() if rule_data.turn_off_threshold else None,
        "created_at": now,
        "updated_at": now
    }
    
    await db.insert_automation_rule(rule_doc)
    
    return _to_response(rule_doc)


@router.put("/rules/{device_id}", response_model=AutomationRuleResponse)
async def update_automation_rule(device_id: str, rule_update: AutomationRuleUpdate):
    """
    Update automation rule for a device
    
    - **device_id**: ID of the device
    - **enabled**: Enable/disable the rule (optional)
    - **turn_on_threshold**: Update turn on threshold (optional)
    - **turn_off_threshold**: Update turn off threshold (optional)
    """
    # Check if rule exists
    existing_rule = await db.get_automation_rule_by_device(device_id)
    if not existing_rule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No automation rule found for device {device_id}"
        )
    
    # Build update data
    update_data = {}
    if rule_update.enabled is not None:
        update_data["enabled"] = rule_update.enabled
    if rule_update.turn_on_threshold is not None:
        update_data["turn_on_threshold"] = rule_update.turn_on_threshold.model_dump()
    if rule_update.turn_off_threshold is not None:
        update_data["turn_off_threshold"] = rule_update.turn_off_threshold.model_dump()
    
    if not update_data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields to update"
        )
    
    # Update rule
    await db.update_automation_rule(device_id, update_data)
    
    # Get updated rule
    updated_rule = await db.get_automation_rule_by_device(device_id)
    
    return _to_response(updated_rule)


@router.delete("/rules/{device_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_automation_rule(device_id: str):
    """
    Delete automation rule for a device
    
    - **device_id**: ID of the device
    """
    # Check if rule exists
    existing_rule = await db.get_automation_rule_by_device(device_id)
    if not existing_rule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No automation rule found for device {device_id}"
        )
    
    await db.delete_automation_rule(device_id)
    
    return None


@router.put("/rules/{device_id}/toggle", response_model=AutomationRuleResponse)
async def toggle_automation_rule(device_id: str, enabled: bool):
    """
    Enable or disable automation rule for a device
    
    - **device_id**: ID of the device
    - **enabled**: True to enable, False to disable
    """
    # Check if rule exists
    existing_rule = await db.get_automation_rule_by_device(device_id)
    if not existing_rule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No automation rule found for device {device_id}"
        )
    
    # Update enabled status
    await db.update_automation_rule(device_id, {"enabled": enabled})
    
    # Get updated rule
    updated_rule = await db.get_automation_rule_by_device(device_id)
    
    return _to_response(updated_rule)


def _to_response(rule_doc: dict) -> AutomationRuleResponse:
    """Convert database document to response model"""
    from app.models.automation_rule_model import AutomationThreshold
    
    return AutomationRuleResponse(
        rule_id=rule_doc["rule_id"],
        device_id=rule_doc["device_id"],
        station_id=rule_doc["station_id"],
        enabled=rule_doc["enabled"],
        turn_on_threshold=AutomationThreshold(**rule_doc["turn_on_threshold"]) if rule_doc.get("turn_on_threshold") else None,
        turn_off_threshold=AutomationThreshold(**rule_doc["turn_off_threshold"]) if rule_doc.get("turn_off_threshold") else None,
        created_at=rule_doc["created_at"],
        updated_at=rule_doc["updated_at"]
    )
