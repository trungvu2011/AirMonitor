"""
Automation Rule Models
Device automation based on sensor thresholds
"""
from pydantic import BaseModel, Field
from typing import Optional, Literal
from datetime import datetime


# Sensor types available for automation
SensorType = Literal["temperature", "humidity", "air_value", "dust_density", "aqi"]

# Comparison operators
OperatorType = Literal["greater_than", "less_than"]


class AutomationThreshold(BaseModel):
    """Threshold configuration for turning device on or off"""
    sensor_type: SensorType
    operator: OperatorType
    value: float
    
    class Config:
        json_schema_extra = {
            "example": {
                "sensor_type": "temperature",
                "operator": "greater_than",
                "value": 30.0
            }
        }


class AutomationRule(BaseModel):
    """
    Automation rule for device control
    Each device can have 1 rule with 2 optional thresholds
    """
    rule_id: Optional[str] = None
    device_id: str
    station_id: str
    enabled: bool = True
    
    # Optional threshold to turn device ON
    turn_on_threshold: Optional[AutomationThreshold] = None
    
    # Optional threshold to turn device OFF
    turn_off_threshold: Optional[AutomationThreshold] = None
    
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None


class AutomationRuleCreate(BaseModel):
    """Create automation rule request"""
    device_id: str
    station_id: str
    enabled: bool = True
    turn_on_threshold: Optional[AutomationThreshold] = None
    turn_off_threshold: Optional[AutomationThreshold] = None


class AutomationRuleUpdate(BaseModel):
    """Update automation rule request"""
    enabled: Optional[bool] = None
    turn_on_threshold: Optional[AutomationThreshold] = None
    turn_off_threshold: Optional[AutomationThreshold] = None


class AutomationRuleResponse(BaseModel):
    """Automation rule response"""
    rule_id: str
    device_id: str
    station_id: str
    enabled: bool
    turn_on_threshold: Optional[AutomationThreshold] = None
    turn_off_threshold: Optional[AutomationThreshold] = None
    created_at: datetime
    updated_at: datetime
