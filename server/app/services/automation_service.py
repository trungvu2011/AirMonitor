"""
Automation Service
Handles automatic device control based on sensor thresholds
"""
import logging
from typing import Dict, Optional
from app.database.mongo_client import db

logger = logging.getLogger(__name__)


class AutomationService:
    """Service to handle automation rule execution"""
    
    async def check_and_execute_rules(self, sensor_data: Dict):
        """
        Check all automation rules and execute immediately if conditions are met
        
        Args:
            sensor_data: New sensor data with fields like:
                {temperature, humidity, air_value, dust_density, aqi, station_id, ...}
        """
        try:
            station_id = sensor_data.get("station_id")
            if not station_id:
                logger.warning("No station_id in sensor data")
                return
            
            # Get all enabled automation rules for this station
            rules = await db.get_automation_rules(station_id, enabled_only=True)
            
            for rule in rules:
                device_id = rule["device_id"]
                device = await db.get_device(device_id)
                
                if not device:
                    logger.warning(f"Device {device_id} not found for rule {rule.get('rule_id')}")
                    continue
                
                # Check turn ON threshold (only if device is currently OFF)
                if rule.get("turn_on_threshold") and not device["is_on"]:
                    if self._check_threshold(sensor_data, rule["turn_on_threshold"]):
                        await db.toggle_device(device_id, True)
                        logger.info(f"🟢 Auto-turned ON device '{device['name']}' ({device_id})")
                        await self._broadcast_device_update(device_id, True)
                
                # Check turn OFF threshold (only if device is currently ON)
                elif rule.get("turn_off_threshold") and device["is_on"]:
                    if self._check_threshold(sensor_data, rule["turn_off_threshold"]):
                        await db.toggle_device(device_id, False)
                        logger.info(f"🔴 Auto-turned OFF device '{device['name']}' ({device_id})")
                        await self._broadcast_device_update(device_id, False)
                        
        except Exception as e:
            logger.error(f"Error in automation service: {e}", exc_info=True)

    async def _broadcast_device_update(self, device_id: str, is_on: bool):
        """Broadcast device status update to WebSocket clients"""
        from app.utils.websocket_manager import manager
        await manager.broadcast({
            "type": "device_update",
            "data": {
                "device_id": device_id,
                "is_on": is_on
            }
        })
    
    def _check_threshold(self, sensor_data: Dict, threshold: Dict) -> bool:
        """
        Check if sensor data meets threshold condition
        
        Args:
            sensor_data: Current sensor readings
            threshold: Threshold configuration with sensor_type, operator, value
            
        Returns:
            True if condition is met, False otherwise
        """
        sensor_type = threshold["sensor_type"]
        operator = threshold["operator"]
        threshold_value = threshold["value"]
        
        current_value = sensor_data.get(sensor_type)
        if current_value is None:
            return False
        
        if operator == "greater_than":
            return current_value > threshold_value
        elif operator == "less_than":
            return current_value < threshold_value
        
        return False


# Singleton instance
automation_service = AutomationService()
