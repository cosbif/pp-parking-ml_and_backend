# PP Parking

Сервис для определения занятости парковочных мест по фотографиям.

## Возможности
- CRUD парковок
- Привязка парковочных слотов
- Анализ фото (free / partially / occupied)
- JWT авторизация
- Админ-панель API

## Стек
- FastAPI
- SQLAlchemy
- SQLite
- YOLOv8 (Ultralytics)
- OpenCV
- JWT

## Запуск
```
git clone https://github.com/cosbif/pp-parking-ml_and_backend.git
cd pp-parking-ml_and_backend

docker compose up --build
```

Backend (API, Swagger):
http://localhost:8000/docs

Frontend:
http://localhost:5173