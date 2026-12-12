import { startLogin, handleCallback, refreshToken } from '/js/auth.js';
import { generateChallenge, generateState, generateVerifier } from "/js/pkce.js";

const { useState, useEffect } = React;

const API = 'http://api.tlop.ai-info.ru';

function Comments({ postId, userName }) {
    const [token, setToken] = React.useState(null);
    const [items, setItems] = React.useState([]);
    const [text, setText] = React.useState('');
    const [editId, setEditId] = React.useState(null);
    const [editText, setEditText] = React.useState('');

    React.useEffect(() => {
        const savedToken = sessionStorage.getItem('access_token');
        if (savedToken) {
            setToken(savedToken);
            // Очищаем URL от OAuth параметров (code, state)
            if (window.location.search.includes('code=')) {
                window.history.replaceState({}, document.title, window.location.pathname);
            }
            return;
        }

        handleCallback().then(t => {
            if (t) {
                setToken(t);
                sessionStorage.setItem('access_token', t);
             
                if (window.location.search.includes('code=')) {
                    window.history.replaceState({}, document.title, window.location.pathname);
                }
            }
        });
    }, []);

    React.useEffect(() => {
            if (postId) {
                load();
            }
        }, [token, postId]);

    React.useEffect(() => {
        const socket = new WebSocket("ws://tlop.ai-info.ru/ws");

        socket.onopen = () => {
            console.log("WS connected");
        };

        socket.onmessage = (event) => {
            const msg = JSON.parse(event.data);

            console.log("WS message:", msg);

            if (msg.type === "new_comment") {

                setItems(prev => [
                    ...prev,
                    msg.comment
                ]);
            }

            if (msg.type === "update_comment") {

                setItems(prev =>
                    prev.map(c =>
                        c.id === msg.comment.id
                            ? {
                                ...c,
                                body: msg.comment.body
                            }
                            : c
                    )
                );
            }

            if (msg.type === "delete_comment") {

                setItems(prev =>
                    prev.filter(
                        c => c.id !== msg.comment_id
                    )
                );
            }
        };

        socket.onclose = () => {
            console.log("WS closed");
        };

        return () => socket.close();
    }, []);




    async function authedFetch(url, options = {}) {
        const headers = {
            ...options.headers,
        };
        
        if (token) {
            headers['Authorization'] = 'Bearer ' + token;
        }

        let response = await fetch(url, { ...options, headers });

        if (response.status === 401 && token) {
            const newToken = await refreshToken();
            if (!newToken) {
                startLogin();
                return null;
            }
            
            setToken(newToken);
            sessionStorage.setItem('access_token', newToken);

            headers['Authorization'] = 'Bearer ' + newToken;
            return fetch(url, { ...options, headers });
        }
        return response;
    }

    const load = async () => {
        try {
            const res = await fetch(`${API}/api/posts/${postId}/comments`);
            if (!res.ok) throw new Error('Ошибка загрузки');
            const data = await res.json();
            setItems(Array.isArray(data) ? data : data.items || []);
        } catch (e) {
            console.error("Ошибка загрузки:", e);
        }
    };

    const add = async () => {
        if (!text.trim()) return;
        if (!token) {
            startLogin();
            return;
        }

        const res = await authedFetch(`${API}/api/posts/${postId}/comments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ body: text, author_name: userName })
        });

        if (res && res.ok) {
            setText('');
        }
    };

    const save = async (id) => {
        if (!editText.trim()) return;

        const res = await authedFetch(`${API}/api/comments/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ body: editText })
        });

        if (res && res.ok) {
            setEditId(null);
            setEditText('');
        }
    };

    const del = async (id) => {
        if (!confirm('Удалить комментарий?')) return;

        const res = await authedFetch(`${API}/api/comments/${id}`, {
            method: 'DELETE'
        });
    };

    const logout = () => {
        setToken(null);
        sessionStorage.removeItem('access_token');
    };

    return (
        <div className="comments-section mt-4">
            {/* Статус авторизации */}
            {!token ? (
                <div className="alert alert-warning d-flex justify-content-between align-items-center">
                    <span>Войдите, чтобы оставлять и редактировать комментарии.</span>
                    <button className="btn btn-sm btn-primary" onClick={startLogin}>
                        Войти через Passport
                    </button>
                </div>
            ) : (
                <div className="d-flex justify-content-between align-items-center mb-3">
                    <span className="text-success">✓ Вы авторизованы как {userName}</span>
                    <button className="btn btn-sm btn-outline-secondary" onClick={logout}>
                        Выйти
                    </button>
                </div>
            )}

            {/* Заголовок */}
            <h3 className="mb-4">
                Комментарии 
                {items.length > 0 && <span className="badge bg-secondary ms-2">{items.length}</span>}
            </h3>

            {/* Список комментариев */}
            <div className="comments-list">
                {items.length === 0 ? (
                    <p className="text-muted">Пока нет комментариев. Будьте первым!</p>
                ) : (
                    items.map(item => (
                        <div key={item.id} className="card mb-2">
                            <div className="card-body">
                                <div className="d-flex justify-content-between align-items-start">
                                    <strong className="text-primary">{item.author_name || 'Аноним'}</strong>
                                    {token && (
                                        <div className="btn-group btn-group-sm">
                                            <button 
                                                className="btn btn-outline-secondary"
                                                onClick={() => {
                                                    setEditId(item.id);
                                                    setEditText(item.body);
                                                }}
                                                title="Редактировать"
                                            >
                                                ✏️
                                            </button>
                                            <button 
                                                className="btn btn-outline-danger"
                                                onClick={() => del(item.id)}
                                                title="Удалить"
                                            >
                                                🗑️
                                            </button>
                                        </div>
                                    )}
                                </div>
                                
                                {editId === item.id ? (
                                    <div className="mt-2">
                                        <textarea 
                                            className="form-control mb-2"
                                            value={editText} 
                                            onChange={e => setEditText(e.target.value)}
                                            rows="3"
                                        />
                                        <div className="btn-group">
                                            <button className="btn btn-success btn-sm" onClick={() => save(item.id)}>
                                                Сохранить
                                            </button>
                                            <button className="btn btn-secondary btn-sm" onClick={() => {
                                                setEditId(null);
                                                setEditText('');
                                            }}>
                                                Отмена
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <p className="mt-2 mb-0">{item.body}</p>
                                )}
                                
                                {item.created_at && (
                                    <small className="text-muted mt-2 d-block">
                                        {new Date(item.created_at).toLocaleString()}
                                    </small>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Форма добавления */}
            <div className="mt-4">
                <div className="input-group">
                    <input 
                        className="form-control" 
                        placeholder={token ? "Напишите комментарий..." : "Авторизуйтесь, чтобы комментировать"} 
                        value={text} 
                        onChange={e => setText(e.target.value)}
                        onKeyPress={e => e.key === 'Enter' && add()}
                        disabled={!token}
                    />
                    <button 
                        className="btn btn-primary" 
                        onClick={add}
                        disabled={!token || !text.trim()}
                    >
                        {token ? "Отправить" : "Войти и отправить"}
                    </button>
                </div>
            </div>
        </div>
    );
}

const rootElement = document.getElementById('app');
if (rootElement) {
    ReactDOM.createRoot(rootElement).render(
        <Comments 
            postId={window.CURRENT_POST_ID || 1} 
            userName={window.CURRENT_USER_NAME || "Chazov"} 
        />
    );
}