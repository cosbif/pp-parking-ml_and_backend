'''api/models.py'''
from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime

from api.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    is_admin = Column(Boolean, default=False)

class Parking(Base):
    __tablename__ = "parkings"

    id = Column(Integer, primary_key=True, index=True)
    address = Column(String, nullable=False, unique=True)
    description = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)
    total_slots = Column(Integer, default=0)

    slots = relationship(
        "ParkingSlot",
        back_populates="parking",
        cascade="all, delete-orphan"
    )

    snapshots = relationship(
        "ParkingSnapshot",
        back_populates="parking",
        cascade="all, delete-orphan"
    )

class ParkingSlot(Base):
    __tablename__ = "parking_slots"

    id = Column(Integer, primary_key=True)
    parking_id = Column(Integer, ForeignKey("parkings.id"))
    slot_index = Column(Integer)
    points = Column(String)

    parking = relationship("Parking", back_populates="slots")


class ParkingSnapshot(Base):
    __tablename__ = "parking_snapshots"

    id = Column(Integer, primary_key=True)
    parking_id = Column(Integer, ForeignKey("parkings.id"))
    image_path = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)

    parking = relationship("Parking", back_populates="snapshots")
    
    statuses = relationship(
        "SlotStatus",
        back_populates="snapshot",
        cascade="all, delete-orphan"
    )


class SlotStatus(Base):
    __tablename__ = "slot_status"

    id = Column(Integer, primary_key=True)
    snapshot_id = Column(Integer, ForeignKey("parking_snapshots.id"))
    slot_index = Column(Integer)
    status = Column(String)
    iou = Column(Float)

    snapshot = relationship(
        "ParkingSnapshot",
        back_populates="statuses"
    )
