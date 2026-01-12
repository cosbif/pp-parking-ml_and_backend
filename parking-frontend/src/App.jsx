import React, { useState, useEffect, useCallback } from 'react';

// --- Конфигурация API ---
const API_BASE_URL = 'http://localhost:8000'; 

const App = () => {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [view, setView] = useState(localStorage.getItem('token') ? 'dashboard' : 'login'); 
  const [parkings, setParkings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);

  // --- Стили ---
  const styles = {
    container: { 
      fontFamily: "'Inter', 'Segoe UI', sans-serif", 
      backgroundColor: '#f4f7f6', 
      minHeight: '100vh', 
      display: 'flex', 
      flexDirection: 'column', 
      alignItems: 'center',
      padding: '40px 20px',
      color: '#1f2937'
    },
    wrapper: { 
      width: '100%', 
      maxWidth: '1100px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center'
    },
    nav: { 
      display: 'flex', 
      justifyContent: 'space-between', 
      alignItems: 'center', 
      marginBottom: '40px', 
      backgroundColor: '#fff',
      padding: '15px 30px',
      borderRadius: '16px',
      boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
      width: '100%',
      boxSizing: 'border-box'
    },
    cardGrid: { 
      display: 'grid', 
      gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', 
      gap: '25px',
      width: '100%',
      justifyContent: 'center'
    },
    card: { 
      border: 'none', 
      borderRadius: '20px', 
      padding: '24px', 
      boxShadow: '0 10px 30px rgba(0,0,0,0.04)', 
      backgroundColor: '#fff', 
      transition: 'transform 0.2s, boxShadow 0.2s',
      display: 'flex',
      flexDirection: 'column'
    },
    input: { 
      display: 'block', 
      width: '100%', 
      padding: '14px 16px', 
      marginBottom: '15px', 
      borderRadius: '12px', 
      border: '2px solid #e5e7eb', 
      fontSize: '16px',
      outline: 'none',
      color: '#111827',
      backgroundColor: '#ffffff',
      boxSizing: 'border-box'
    },
    button: { 
      padding: '12px 24px', 
      borderRadius: '12px', 
      border: 'none', 
      cursor: 'pointer', 
      fontWeight: '600', 
      fontSize: '15px',
      transition: 'all 0.2s ease',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '8px'
    },
    primaryBtn: { backgroundColor: '#4F46E5', color: 'white' },
    dangerBtn: { backgroundColor: '#EF4444', color: 'white' },
    secondaryBtn: { backgroundColor: '#F3F4F6', color: '#374151' },
    badge: (color, bg) => ({
      padding: '6px 12px', borderRadius: '8px', fontSize: '13px', fontWeight: 'bold',
      color: color, backgroundColor: bg, display: 'inline-block', marginRight: '10px'
    }),
    imageBox: { 
      width: '100%', 
      height: '240px', 
      objectFit: 'contain',
      borderRadius: '16px', 
      marginTop: '20px',
      backgroundColor: 'grey',
      border: '1px solid #f3f4f6',
      cursor: 'zoom-in'
    },
    formBox: {
      backgroundColor: '#fff',
      padding: '40px',
      borderRadius: '24px',
      boxShadow: '0 20px 40px rgba(0,0,0,0.1)',
      width: '100%',
      maxWidth: '450px',
      textAlign: 'center',
      boxSizing: 'border-box'
    },
    modal: {
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.9)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 2000,
      padding: '20px',
      cursor: 'zoom-out'
    }
  };

  // --- API ---
  const showMsg = (text, isError = false) => {
    setMessage({ text, isError });
    setTimeout(() => setMessage(null), 4000);
  };

  const apiFetch = useCallback(async (endpoint, options = {}) => {
    const headers = { ...options.headers };
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
    if (response.status === 401) { logout(); throw new Error('Auth failed'); }
    return response;
  }, [token]);

  const login = async (e) => {
    e.preventDefault();
    const formData = new URLSearchParams();
    formData.append('username', e.target.email.value);
    formData.append('password', e.target.password.value);
    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, { method: 'POST', body: formData });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('token', data.access_token);
        setToken(data.access_token);
        setView('dashboard');
        showMsg('Ты авторизован! 👋');
      } else {
        showMsg(data.detail || 'Ошибка входа ❌', true);
      }
    } catch { showMsg('Сервер недоступен 😴', true); }
  };

  const register = async (e) => {
    e.preventDefault();
    const payload = {
      email: e.target.email.value,
      password: e.target.password.value
    };
    try {
      const res = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        showMsg('Аккаунт создан! Теперь войди ✨');
        setView('login');
      } else {
        const data = await res.json();
        showMsg(data.detail || 'Ошибка регистрации ❌', true);
      }
    } catch { showMsg('Ошибка', true); }
  };

  const logout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setView('login');
  };

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/parkings/status/all');
      const data = await res.json();
      if (Array.isArray(data)) setParkings(data);
    } catch { showMsg('Ошибка загрузки данных ⚠️', true); }
    finally { setLoading(false); }
  }, [apiFetch]);

  useEffect(() => {
    if (token && view === 'dashboard') fetchStatus();
  }, [token, view, fetchStatus]);

  // --- Компоненты ---

  const AuthForm = ({ isLogin }) => (
    <div style={styles.formBox}>
      <h2 style={{ fontSize: '28px', marginBottom: '10px', color: '#111827' }}>{isLogin ? 'Вход 🅿️' : 'Регистрация 📝'}</h2>
      <p style={{ color: '#4b5563', marginBottom: '30px' }}>
        {isLogin ? 'Авторизуйтесь для управления' : 'Создайте аккаунт для доступа'}
      </p>
      <form onSubmit={isLogin ? login : register}>
        <input name="email" type="email" placeholder="Email" style={styles.input} required />
        <input name="password" type="password" placeholder="Пароль" style={styles.input} required />
        <button type="submit" style={{ ...styles.button, ...styles.primaryBtn, width: '100%', marginTop: '10px' }}>
          {isLogin ? 'Войти' : 'Создать аккаунт'}
        </button>
      </form>
      <p 
        onClick={() => setView(isLogin ? 'register' : 'login')} 
        style={{ marginTop: '20px', color: '#4F46E5', cursor: 'pointer', fontWeight: '600' }}
      >
        {isLogin ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}
      </p>
    </div>
  );

const Dashboard = () => (
    <div style={styles.wrapper}>
      <div style={styles.nav}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ backgroundColor: '#4F46E5', padding: '8px', borderRadius: '12px', color: '#fff' }}>🅿️</div>
          <h2 style={{ margin: 0, fontSize: '20px', color: '#111827' }}>Parking</h2>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button onClick={() => setView('admin')} style={{ ...styles.button, ...styles.secondaryBtn }}>Админка</button>
          <button onClick={logout} style={{ ...styles.button, ...styles.dangerBtn }}>Выйти</button>
        </div>
      </div>

      <div style={{ textAlign: 'center', marginBottom: '40px' }}>
        <h1 style={{ fontSize: '32px', marginBottom: '10px', color: '#111827' }}>Мониторинг парковок ⚡</h1>
      </div>

      {/* --- ВОТ ТУТ ГЛАВНОЕ ИЗМЕНЕНИЕ --- */}
      {parkings.length === 0 && !loading ? (
        <div style={{ 
          textAlign: 'center', 
          padding: '40px', 
          backgroundColor: '#fff', 
          borderRadius: '20px', 
          width: '100%',
          boxShadow: '0 4px 15px rgba(0,0,0,0.05)'
        }}>
          <div style={{ fontSize: '50px', marginBottom: '20px' }}>🏘️</div>
          <h3 style={{ color: '#111827', marginBottom: '10px' }}>Парковок пока нет</h3>
          <p style={{ color: '#6b7280' }}> Чтобы добавить, зайди в админку, </p>
        </div>
      ) : (
        <div style={styles.cardGrid}>
          {parkings.map(p => (
            <div key={p.id} style={styles.card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <h3 style={{ margin: 0, fontSize: '18px', color: '#111827' }}>{p.address}</h3>
                {p.has_data && <span title="В сети">🟢</span>}
              </div>
              <p style={{ color: '#6b7280', fontSize: '14px', margin: '8px 0 20px 0' }}>{p.description}</p>
              
              <div style={{ display: 'flex', gap: '8px' }}>
                <div style={styles.badge('#065F46', '#D1FAE5')}>Свободно: {p.free}</div>
                <div style={styles.badge('#ac1111', '#f5bbbb')}>Занято: {p.occupied}</div>
                <div style={styles.badge('#92400E', '#FEF3C7')}>Неправильно: {p.partially_occupied}</div>
              </div>

              {p.image_url ? (
                <img 
                  src={`${API_BASE_URL}/${p.image_url}`}
                  alt="Parking" 
                  style={styles.imageBox} 
                  onClick={() => setSelectedImage(`${API_BASE_URL}/${p.image_url}`)}
                />
              ) : (
                <div style={{ ...styles.imageBox, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0a0a0b' }}>
                  Фото отсутствует
                </div>
              )}
              
              <div style={{ marginTop: '20px', fontSize: '12px', color: '#9CA3AF', borderTop: '1px solid #F3F4F6', paddingTop: '15px' }}>
                {p.last_snapshot ? `Обновлено: ${new Date(p.last_snapshot).toLocaleString()}` : 'Нет данных'}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const AdminPanel = () => {
    const [newData, setNewData] = useState({ address: '', description: '' });

    const createParking = async (e) => {
      e.preventDefault();
      const res = await apiFetch('/admin/parkings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newData)
      });
      if (res.ok) { showMsg('Парковка добавлена! 🎉'); fetchStatus(); setNewData({ address: '', description: '' }); }
    };

    const upload = async (id, file, mode) => {
      if (!file) return;
      const fd = new FormData();
      fd.append('image', file);
      showMsg('Обработка... ⏳');
      try {
        await apiFetch(`/admin/parkings/${id}/${mode}`, { method: 'POST', body: fd });
        showMsg('Успешно обновлено! ✨');
        fetchStatus();
      } catch { showMsg('Ошибка обработки ❌', true); }
    };

    return (
      <div style={styles.wrapper}>
        <div style={styles.nav}>
          <h2 style={{ margin: 0, color: '#111827' }}>Админ-панель ⚙️</h2>
          <button onClick={() => setView('dashboard')} style={{ ...styles.button, ...styles.primaryBtn }}>Назад</button>
        </div>

        <div style={{ ...styles.card, marginBottom: '40px', width: '100%', boxSizing: 'border-box' }}>
          <h3 style={{ marginTop: 0, color: '#111827' }}>Новая парковка</h3>
          <form onSubmit={createParking} style={{ display: 'flex', gap: '15px', flexWrap: 'wrap' }}>
            <input placeholder="Адрес" style={{ ...styles.input, flex: 1, marginBottom: 0 }} value={newData.address} onChange={e => setNewData({ ...newData, address: e.target.value })} required />
            <input placeholder="Описание" style={{ ...styles.input, flex: 1, marginBottom: 0 }} value={newData.description} onChange={e => setNewData({ ...newData, description: e.target.value })} />
            <button type="submit" style={{ ...styles.button, ...styles.primaryBtn }}>Создать</button>
          </form>
        </div>

        <div style={styles.cardGrid}>
          {parkings.map(p => (
            <div key={p.id} style={styles.card}>
              <h4 style={{ margin: 0, color: '#111827' }}>{p.address}</h4>
              <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: 'bold', display: 'block', marginBottom: '5px' }}>1. Сетка слотов </label>
                  <input type="file" onChange={e => upload(p.id, e.target.files[0], 'slots')} style={{ fontSize: '12px' }} />
                </div>
                <div>
                  <label style={{ fontSize: '13px', fontWeight: 'bold', display: 'block', marginBottom: '5px' }}>2. Анализ парковки</label>
                  <input type="file" onChange={e => upload(p.id, e.target.files[0], 'analyze')} style={{ fontSize: '12px' }} />
                </div>
                <button 
                  onClick={async () => { if(window.confirm('Удалить?')) { await apiFetch(`/admin/parkings/${p.id}`, { method: 'DELETE' }); fetchStatus(); } }} 
                  style={{ ...styles.button, ...styles.dangerBtn, padding: '8px', fontSize: '12px', marginTop: '10px' }}
                >
                  Удалить парковку
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div style={styles.container}>
      {/* Модалка для фото */}
      {selectedImage && (
        <div style={styles.modal} onClick={() => setSelectedImage(null)}>
          <img src={selectedImage} alt="Full size" style={{ maxWidth: '95%', maxHeight: '95%', borderRadius: '12px', boxShadow: '0 0 50px rgba(0,0,0,0.5)' }} />
          <div style={{ position: 'absolute', top: '20px', right: '30px', color: '#fff', fontSize: '30px', fontWeight: 'bold' }}>&times;</div>
        </div>
      )}

      {message && (
        <div style={{
          position: 'fixed', bottom: '30px', left: '50%', transform: 'translateX(-50%)',
          padding: '16px 32px', borderRadius: '16px', color: '#fff', zIndex: 3000,
          backgroundColor: message.isError ? '#EF4444' : '#10B981', boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
          fontWeight: 'bold'
        }}>
          {message.text}
        </div>
      )}

      {view === 'login' && <AuthForm isLogin={true} />}
      {view === 'register' && <AuthForm isLogin={false} />}
      {view === 'dashboard' && <Dashboard />}
      {view === 'admin' && <AdminPanel />}
    </div>
  );
};

export default App;