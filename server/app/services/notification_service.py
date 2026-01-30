"""
Notification Service
Handles sending push notifications via Expo Push API
"""
import logging
import aiohttp
from typing import List, Dict, Any
from app.database.mongo_client import db

logger = logging.getLogger(__name__)

EXPO_PUSH_API_URL = "https://exp.host/--/api/v2/push/send"

class NotificationService:
    """Service to handle push notifications"""

    async def register_token(self, user_id: str, token: str, platform: str) -> bool:
        """Register a push token"""
        return await db.save_notification_token(user_id, token, platform)

    async def check_and_send_alerts(self, sensor_data: Dict[str, Any]):
        """
        Check sensor data for critical conditions and send alerts
        
        Conditions:
        1. Gas Detected -> HIGH PRIORITY Alert
        2. AQI > 150 -> Health Warning
        """
        try:
            alerts = []
            
            # Condition 1: Gas Detection
            if sensor_data.get("gasDetected") or sensor_data.get("gas_detected"):
                alerts.append({
                    "title": "🔥 CẢNH BÁO CHÁY / GAS!",
                    "body": "Cảm biến phát hiện có khí gas hoặc nguy cơ cháy. Kiểm tra ngay!",
                    "data": {"type": "GAS_ALERT"}
                })
            
            # Condition 2: High AQI
            aqi = sensor_data.get("aqi", 0)
            if aqi > 150:
                alerts.append({
                    "title": "😷 Chất lượng không khí XẤU!",
                    "body": f"AQI hiện tại là {aqi}. Hạn chế ra ngoài hoặc mở cửa sổ.",
                    "data": {"type": "AQI_WARNING", "aqi": aqi}
                })

            if not alerts:
                return

            # Get all tokens
            tokens = await db.get_all_notification_tokens()
            if not tokens:
                logger.info("No tokens registered for notifications")
                return

            # Send alerts
            async with aiohttp.ClientSession() as session:
                for alert in alerts:
                    await self._send_push_chunk(session, tokens, alert["title"], alert["body"], alert["data"])
                    
        except Exception as e:
            logger.error(f"Error checking/sending alerts: {e}")

    async def _send_push_chunk(self, session, tokens: List[str], title: str, body: str, data: Dict):
        """Send a chunk of notifications to Expo"""
        messages = []
        for token in tokens:
            if not token.startswith("ExponentPushToken"):
                continue
                
            messages.append({
                "to": token,
                "sound": "default",
                "title": title,
                "body": body,
                "data": data,
                "priority": "high"
            })

        if not messages:
            return

        try:
            headers = {
                "Accept": "application/json",
                "Accept-encoding": "gzip, deflate",
                "Content-Type": "application/json",
            }
            
            async with session.post(EXPO_PUSH_API_URL, json=messages, headers=headers) as response:
                result = await response.json()
                logger.info(f"Expo Push Response: {result}")
                
                # Handle invalid tokens if needed (Expo returns details in 'data')
                # For simplicity, we just log for now. Real implementations should remove invalid tokens.
                
        except Exception as e:
            logger.error(f"Failed to send push notification: {e}")

# Singleton instance
notification_service = NotificationService()
