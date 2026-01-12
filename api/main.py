'''api/main.py'''
import shutil
import uuid
import os
import json
from fastapi import FastAPI, UploadFile, File, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import jwt
from sqlalchemy.orm import Session
from dotenv import load_dotenv

from api import crud, schemas, models
from api.database import engine, get_db
from api.models import Base
from api.deps import car_model, require_admin, get_current_user
from api.security import create_access_token
from utils.slots_saver import save_slots
from utils.slots_reader import read_slots
from utils.geometry import determine_parking_status
from utils.image import render_parking_status

load_dotenv()


app = FastAPI(title="PP Parking ML API")

origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def seed_admin():
    admin_email = os.getenv("ADMIN_EMAIL")
    admin_password = os.getenv("ADMIN_PASSWORD")

    if not admin_email or not admin_password:
        print("⚠️ ADMIN_EMAIL or ADMIN_PASSWORD not set, skipping admin seed")
        return

    db = next(get_db())

    existing_admin = (
        db.query(models.User)
        .filter(models.User.email == admin_email)
        .first()
    )

    if existing_admin:
        print("ℹ️ Admin already exists, skipping seed")
        return

    crud.create_user(
        db=db,
        email=admin_email,
        password=admin_password,
        is_admin=True
    )

    print(f"✅ Admin user created: {admin_email}")


Base.metadata.create_all(bind=engine)


app.mount("/media", StaticFiles(directory="media"), name="media")


oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


TEMP_DIR = "temp"
SLOTS_DIR = "slots"


os.makedirs(TEMP_DIR, exist_ok=True)
os.makedirs(SLOTS_DIR, exist_ok=True)


def save_upload(file: UploadFile) -> str:
    ext = file.filename.split(".")[-1]
    filename = f"{uuid.uuid4()}.{ext}"
    path = os.path.join(TEMP_DIR, filename)

    with open(path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    return path


def safe_remove(path: str):
    try:
        if path and os.path.exists(path):
            os.remove(path)
    except Exception as e:
        print(f"[WARN] Failed to remove temp file {path}: {e}")


#=======================================
# AUTH
#=======================================

@app.post("/auth/register", response_model=schemas.UserResponse)
def register(data: schemas.UserCreate, db: Session = Depends(get_db)):
    return crud.create_user(db, data.email, data.password)


@app.post("/auth/login", response_model=schemas.Token)
def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    user = crud.authenticate_user(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = create_access_token({
        "sub": user.email,
        "is_admin": user.is_admin
    })

    return {
        "access_token": token,
        "token_type": "bearer"
    }


#=======================================
# USER
#=======================================

@app.get("/parkings", response_model=list[schemas.ParkingResponse])
def list_parkings(
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    return crud.get_all_parkings(db)


@app.get("/parkings/{parking_id}", response_model=schemas.ParkingResponse)
def get_parking(
    parking_id: int, 
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    parking = crud.get_parking(db, parking_id)
    if not parking:
        raise HTTPException(404, "Parking not found")
    return parking


@app.get("/parkings/status/all", response_model=list[schemas.ParkingStatusResponse])
def get_parking_status(
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    return crud.get_parking_status_summary(db)


#=======================================
# ADMIN
#=======================================

@app.post("/admin/parkings", response_model=schemas.ParkingResponse)
def create_parking(
    data: schemas.ParkingCreate,
    db: Session = Depends(get_db),
    admin=Depends(require_admin)
):
    return crud.create_parking(
        db=db,
        address=data.address,
        description=data.description
    )


@app.delete("/admin/parkings/{parking_id}", response_model=schemas.ParkingResponse)
def delete_parking(
    parking_id: int,
    db: Session = Depends(get_db),
    admin=Depends(require_admin)
):
    parking = crud.delete_parking(db, parking_id)
    if not parking:
        raise HTTPException(404, "Parking not found")
    return parking


@app.post("/admin/parkings/{parking_id}/slots")
def upload_slots(
    parking_id: int,
    image: UploadFile = File(...),
    db: Session = Depends(get_db),
    admin=Depends(require_admin)
):
    parking = crud.get_parking(db, parking_id)
    if not parking:
        raise HTTPException(404, "Parking not found")

    image_path = save_upload(image)
    slots_path = os.path.join(TEMP_DIR, f"slots_{uuid.uuid4()}.txt")
 
    try:
        save_slots(
            model_path="./models/slot_detection.pt",
            image_path=image_path,
            file_path=slots_path
        )

        slots = read_slots(slots_path)
        crud.replace_parking_slots(db, parking_id, slots)

        return {"message": f"{len(slots)} slots saved for parking {parking_id}"}

    finally:
        safe_remove(image_path)
        safe_remove(slots_path)


@app.post("/admin/parkings/{parking_id}/analyze")
def analyze_parking_photo(
    parking_id: int,
    image: UploadFile = File(...),
    db: Session = Depends(get_db),
    admin=Depends(require_admin)
):
    parking = crud.get_parking(db, parking_id)
    if not parking:
        raise HTTPException(404, "Parking not found")

    image_path = save_upload(image)

    try:
        snapshot = (
            db.query(models.ParkingSnapshot)
            .filter(models.ParkingSnapshot.parking_id == parking_id)
            .first()
        )

        if snapshot:
            db.query(models.SlotStatus).filter(
                models.SlotStatus.snapshot_id == snapshot.id
            ).delete()
        else:
            snapshot = models.ParkingSnapshot(
                parking_id=parking_id,
                image_path=None
            )
            db.add(snapshot)
            db.commit()
            db.refresh(snapshot)

        results = car_model(image_path, conf=0.5)

        cars_list = []
        for r in results:
            if r.obb is not None:
                for car in r.obb.xyxyxyxy.cpu().numpy():
                    cars_list.append([tuple(p) for p in car])

        slots = [
            {"id": s.slot_index, "points": json.loads(s.points)}
            for s in parking.slots
        ]

        statuses = determine_parking_status(slots, cars_list)

        for status in statuses:
            db.add(models.SlotStatus(
                snapshot_id=snapshot.id,
                slot_index=status["slot_id"],
                status=status["status"],
                iou=status["iou"]
            ))
        db.commit()

        output_dir = "media/parkings"
        os.makedirs(output_dir, exist_ok=True)
        output_path = f"{output_dir}/parking_{parking_id}.png"

        render_parking_status(
            image_path=image_path,
            slots=slots,
            statuses=statuses,
            output_path=output_path
        )

        snapshot.image_path = output_path
        db.commit()

        return {
            "snapshot_id": snapshot.id, 
            "results": statuses,
            "image_url": output_path
            }

    finally:
        safe_remove(image_path)