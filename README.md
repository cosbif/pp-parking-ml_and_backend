# PP Parking Backend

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

## Установка

```bash
git clone https://github.com/yourname/pp-parking-ml.git
cd pp-parking-ml
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
