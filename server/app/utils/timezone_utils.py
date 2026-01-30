from datetime import datetime
import pytz

VN_TIMEZONE = pytz.timezone('Asia/Ho_Chi_Minh')

def get_vietnam_time() -> datetime:
    """Get current time in Vietnam timezone"""
    return datetime.now(VN_TIMEZONE)

def to_vietnam_time(dt: datetime) -> datetime:
    """Convert datetime object to Vietnam timezone"""
    if dt.tzinfo is None:
        # Assume UTC if naive
        dt = pytz.utc.localize(dt)
    return dt.astimezone(VN_TIMEZONE)
