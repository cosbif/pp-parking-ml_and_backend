'''api/crud.py'''
import json
from sqlalchemy.orm import Session
from sqlalchemy import func
from api import models
from api.security import hash_password, verify_password
from fastapi import HTTPException


def create_user(db, email: str, password: str, is_admin=False):
    user = models.User(
        email=email,
        hashed_password=hash_password(password),
        is_admin=is_admin
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db, email: str, password: str):
    user = db.query(models.User).filter(models.User.email == email).first()
    if not user:
        return None
    if not verify_password(password, user.hashed_password):
        return None
    return user


def create_parking(db: Session, address: str, description: str | None):

    existing = (
        db.query(models.Parking)
        .filter(models.Parking.address == address)
        .first()
    )

    if existing:
        raise HTTPException(
            status_code=400,
            detail="Parking with this address already exists"
        )

    parking = models.Parking(
        address=address,
        description=description
    )

    db.add(parking)
    db.commit()
    db.refresh(parking)

    return parking


def get_all_parkings(db: Session):
    parkings = db.query(models.Parking).all()
    result = []

    for p in parkings:
        result.append({
            "id": p.id,
            "address": p.address,
            "description": p.description,
            "created_at": p.created_at,
            "total_slots": len(p.slots)
        })

    return result


def get_parking(db: Session, parking_id: int):
    return db.query(models.Parking).filter(models.Parking.id == parking_id).first()


def delete_parking(db: Session, parking_id: int):
    parking = get_parking(db, parking_id)
    if not parking:
        return None

    db.delete(parking)
    db.commit()
    return parking


def replace_parking_slots(db: Session, parking_id: int, slots: list[dict]):
    db.query(models.ParkingSlot).filter(
        models.ParkingSlot.parking_id == parking_id
    ).delete()

    for slot in slots:
        db.add(models.ParkingSlot(
            parking_id=parking_id,
            slot_index=slot["id"],
            points=json.dumps(slot["points"])
        ))

    db.commit()


def get_parking_status_summary(db: Session):

    parkings = db.query(models.Parking).all()
    result = []

    for p in parkings:
        snapshot = (
            db.query(models.ParkingSnapshot)
            .filter(models.ParkingSnapshot.parking_id == p.id)
            .order_by(models.ParkingSnapshot.created_at.desc())
            .first()
        )

        if not snapshot:
            result.append({
                "id": p.id,
                "address": p.address,
                "description": p.description,
                "free": 0,
                "partially_occupied": 0,
                "occupied": 0,
                "last_snapshot": None,
                "has_data": False,
                "image_url": None
            })
            continue

        
        free_count = (
            db.query(func.count(models.SlotStatus.id))
            .filter(models.SlotStatus.snapshot_id == snapshot.id)
            .filter(models.SlotStatus.status == "free")
            .scalar()
        ) or 0

        partial_count = (
            db.query(func.count(models.SlotStatus.id))
            .filter(models.SlotStatus.snapshot_id == snapshot.id)
            .filter(models.SlotStatus.status == "partially_occupied")
            .scalar()
        ) or 0 

        occupied_count = (
            db.query(func.count(models.SlotStatus.id))
            .filter(models.SlotStatus.snapshot_id == snapshot.id)
            .filter(models.SlotStatus.status == "occupied")
            .scalar()
        ) or 0
        
        last_time = snapshot.created_at
        image_url = snapshot.image_path if snapshot.image_path else None
      
        result.append({
            "id": p.id,
            "address": p.address,
            "description": p.description,
            "free": free_count,
            "partially_occupied" : partial_count,
            "occupied": occupied_count,
            "last_snapshot": last_time,
            "has_data": True,
            "image_url": image_url
        })

    return result