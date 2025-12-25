'''api/schemas.py'''
from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import datetime

class UserCreate(BaseModel):
    email: str
    password: str

class UserResponse(BaseModel):
    id: int
    email: str
    is_admin: bool

class Token(BaseModel):
    access_token: str
    token_type: str

class ParkingCreate(BaseModel):
    address: str
    description: Optional[str] = None


class ParkingResponse(BaseModel):
    id: int
    address: str
    description: Optional[str]
    created_at: datetime
    total_slots: int

    model_config = ConfigDict(from_attributes=True)

class ParkingStatusResponse(BaseModel):
    id: int
    address: str
    description: str | None
    free: int
    partially_occupied: int
    occupied: int
    last_snapshot: datetime | None
    has_data: bool 
    image_url: str | None

    model_config = ConfigDict(from_attributes=True)

