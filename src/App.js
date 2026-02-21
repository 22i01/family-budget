import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from './lib/supabase';
import './styles.css';

// ── Auth ──────────────────────────────────────────────────────────────────────
const PASSWORD = 'family2025'; // смените на свой пароль
const SESSION_KEY = 'fb_authed';

const MONTHS = ['Январь','Февраль','Март','Апрель','Май','Июнь',
  'Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];

const fmt  = n => Number(n).toLocaleString('ru-KZ') + ' ₸';
const fmtD = s => new Date(s + 'T00:00:00').toLocaleDateString('ru-RU', { day:'2-digit', month:'2-digit', year:'numeric' });
const today = () => new Date().toISOString().slice(0, 10);

// ── Hook: categories ──────────────────────────────────────────────────────────
function useCategories() {
  const [cats, setCats] = useState([]);

  const load = useCallback(async () => {
    const { data } = await supabase.from('categories').select('*').order('created_at');
    if (data) setCats(data);
  }, []);

  useEffect(() => {
    load();
    const ch = supabase.channel('cats-channel')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, load)
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, [load]);

  const add = async (cat) => {
    await supabase.from('categories').insert(cat);
  };
  const update = async (id, cat) => {
    await supabase.from('categories').update(cat).eq('id', id);
  };
  const remove = async (id) => {
    await supabase.from('categories').delete().eq('id', id);
  };

  return { cats, add, update, remove };
}

// ── Hook: expenses ────────────────────────────────────────────────────────────
function useExpenses() {
  const [expenses, setExpenses] = useState([]);

  const load = useCallback(async () => {
    const { data } = await supabase.from('expenses').select('*').order('date', { ascending: false });
    if (data) setExpenses(data);
  }, []);

  useEffect(() => {
    load();
    const ch = supabase.channel('exp-channel')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, load)
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, [load]);

  const add = async (exp) => {
    await supabase.from('expenses').insert(exp);
  };
  const update = async (id, exp) => {
    await supabase.from('expenses').update(exp).eq('id', id);
  };
  const remove = async (id) => {
    await supabase.from('expenses').delete().eq('id', id);
  };

  return { expenses, add, update, remove };
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [authed, setAuthed] = useState(() => sessionStorage.getItem(SESSION_KEY) === '1');
  const [pwInput, setPwInput] = useState('');
  const [pwErr,   setPwErr]   = useState(false);

  const [page, setPage]   = useState('dashboard');
  const [curM, setCurM]   = useState(new Date().getMonth());
  const [curY, setCurY]   = useState(new Date().getFullYear());
  const [online, setOnline] = useState(navigator.onLine);

  // modals
  const [expModal, setExpModal] = useState(false);
  const [catModal, setCatModal] = useState(false);
  const [editingExp, setEditingExp] = useState(null);
  const [editingCat, setEditingCat] = useState(null);
  const [expForm, setExpForm] = useState({ date: today(), amount: '', cat_id: '', description: '', comment: '' });
  const [catForm, setCatForm] = useState({ name: '', icon: '', color: '#5B7FFF' });
  const [filterCat, setFilterCat] = useState('');
  const [saving, setSaving] = useState(false);

  // confirm
  const [confirmOpen, setConfirmOpen]  = useState(false);
  const [confirmMsg,  setConfirmMsg]   = useState('');
  const confirmResolve = useRef(null);

  // toast
  const [toast, setToast]       = useState('');
  const [toastShow, setToastShow] = useState(false);
  const toastTimer = useRef();

  const { cats, add: addCat, update: updateCat, remove: removeCat } = useCategories();
  const { expenses, add: addExp, update: updateExp, remove: removeExp } = useExpenses();

  // online status
  useEffect(() => {
    const on  = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online',  on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  // ── helpers ──────────────────────────────────────────────────────────────────
  const showToast = (msg) => {
    setToast(msg); setToastShow(true);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastShow(false), 2800);
  };

  const showConfirm = (msg) => {
    setConfirmMsg(msg); setConfirmOpen(true);
    return new Promise(r => { confirmResolve.current = r; });
  };
  const handleConfirm = (yes) => {
    setConfirmOpen(false);
    confirmResolve.current?.(yes);
    confirmResolve.current = null;
  };

  const changeMonth = (d) => {
    let m = curM + d, y = curY;
    if (m > 11) { m = 0;  y++; }
    if (m < 0)  { m = 11; y--; }
    setCurM(m); setCurY(y);
  };

  const expsFor   = (m, y) => expenses.filter(e => { const d = new Date(e.date + 'T00:00:00'); return d.getMonth() === m && d.getFullYear() === y; });
  const totalOf   = (exps) => exps.reduce((s, e) => s + Number(e.amount), 0);
  const groupByCat = (exps) => { const mp = {}; exps.map(e => { mp[e.cat_id] = (mp[e.cat_id] || 0) + Number(e.amount); }); return mp; };
  const getCat    = (id) => cats.find(c => c.id === +id) || { name: '?', icon: '❓', color: '#aaa' };

  // ── expense CRUD ─────────────────────────────────────────────────────────────
  const openExpModal = (exp = null) => {
    setEditingExp(exp);
    setExpForm(exp
      ? { date: exp.date, amount: String(exp.amount), cat_id: String(exp.cat_id), description: exp.description, comment: exp.comment || '' }
      : { date: today(), amount: '', cat_id: String(cats[0]?.id || ''), description: '', comment: '' }
    );
    setExpModal(true);
  };

  const saveExp = async () => {
    const { date, amount, cat_id, description, comment } = expForm;
    if (!date || !amount || +amount <= 0 || !description || !cat_id) { showToast('Заполните все поля'); return; }
    setSaving(true);
    if (editingExp) {
      await updateExp(editingExp.id, { date, amount: +amount, cat_id: +cat_id, description, comment });
      showToast('Расход обновлён ✓');
    } else {
      await addExp({ date, amount: +amount, cat_id: +cat_id, description, comment });
      showToast('Расход добавлен ✓');
    }
    setSaving(false);
    setExpModal(false);
  };

  const deleteExp = async (id) => {
    const yes = await showConfirm('Удалить этот расход?');
    if (!yes) return;
    await removeExp(id);
    showToast('Расход удалён ✓');
  };

  // ── category CRUD ─────────────────────────────────────────────────────────────
  const openCatModal = (cat = null) => {
    setEditingCat(cat);
    setCatForm(cat ? { name: cat.name, icon: cat.icon, color: cat.color } : { name: '', icon: '', color: '#5B7FFF' });
    setCatModal(true);
  };

  const saveCat = async () => {
    const { name, icon, color } = catForm;
    if (!name) { showToast('Введите название'); return; }
    setSaving(true);
    if (editingCat) {
      await updateCat(editingCat.id, { name, icon: icon || '📦', color });
      showToast('Категория обновлена ✓');
    } else {
      await addCat({ name, icon: icon || '📦', color });
      showToast('Категория добавлена ✓');
    }
    setSaving(false);
    setCatModal(false);
  };

  const deleteCat = async (id) => {
    const yes = await showConfirm('Удалить категорию?');
    if (!yes) return;
    await removeCat(id);
    showToast('Категория удалена ✓');
  };

  // ── auth screen ───────────────────────────────────────────────────────────────
  const login = () => {
    if (pwInput === PASSWORD) { sessionStorage.setItem(SESSION_KEY, '1'); setAuthed(true); setPwErr(false); }
    else { setPwErr(true); }
  };

  if (!authed) return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-icon">🏡</div>
        <h1 className="auth-logo">Семейный бюджет</h1>
        <p className="auth-sub">Введите пароль для входа</p>
        {pwErr && <div className="auth-err">Неверный пароль</div>}
        <div className="form-group" style={{ textAlign: 'left', marginBottom: 14 }}>
          <label className="form-label">Пароль</label>
          <input className="form-input" type="password" placeholder="Введите пароль"
            value={pwInput} onChange={e => setPwInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && login()} autoFocus />
        </div>
        <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={login}>Войти</button>
      </div>
    </div>
  );

  // ── computed ──────────────────────────────────────────────────────────────────
  const pm = curM === 0 ? 11 : curM - 1;
  const py = curM === 0 ? curY - 1 : curY;
  const curExps   = expsFor(curM, curY);
  const prevExps  = expsFor(pm, py);
  const curTotal  = totalOf(curExps);
  const prevTotal = totalOf(prevExps);
  const curMap    = groupByCat(curExps);
  const prevMap   = groupByCat(prevExps);
  const monthLabel = `${MONTHS[curM]} ${curY}`;

  // ── shared sub-components ─────────────────────────────────────────────────────
  const MonthSel = () => (
    <div className="month-sel">
      <button onClick={() => changeMonth(-1)}>‹</button>
      <span>{monthLabel}</span>
      <button onClick={() => changeMonth(1)}>›</button>
    </div>
  );

  const CatBars = ({ map, total }) => {
    if (!total) return <div className="empty">Нет данных за этот месяц</div>;
    return (
      <div className="cat-bars">
        {Object.entries(map).sort((a,b) => b[1]-a[1]).map(([id, amt]) => {
          const c = getCat(id);
          const pct = Math.round(amt / total * 100);
          return (
            <div key={id}>
              <div className="bar-header">
                <div className="bar-name"><span>{c.icon}</span>{c.name}</div>
                <div className="bar-amt">{fmt(amt)} · {pct}%</div>
              </div>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: pct + '%', background: c.color }} />
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  // ── pages ─────────────────────────────────────────────────────────────────────
  const PageDashboard = () => {
    const diff = curTotal - prevTotal;
    const pct  = prevTotal > 0 ? Math.abs(Math.round(diff / prevTotal * 100)) : null;
    const topEntry = Object.entries(curMap).sort((a,b)=>b[1]-a[1])[0];
    const recent = [...curExps].sort((a,b) => b.date.localeCompare(a.date)).slice(0, 8);
    return (
      <div className="page-inner">
        <div className="page-header">
          <div><h2 className="page-title">Обзор</h2><p className="page-sub">{monthLabel}</p></div>
          <div className="filter-row">
            <MonthSel />
            <button className="btn btn-primary" onClick={() => openExpModal()}>+ Расход</button>
          </div>
        </div>

        <div className={`sync-banner ${online ? 'online' : 'offline'}`}>
          <span>{online ? '🟢' : '🔴'}</span>
          {online ? 'Подключено · данные обновляются в реальном времени' : 'Нет соединения · изменения синхронизируются при подключении'}
        </div>

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Расходы за месяц</div>
            <div className="stat-value" style={{ color: 'var(--accent)' }}>{fmt(curTotal)}</div>
            <div className="stat-sub" style={{ color: diff > 0 ? 'var(--red)' : diff < 0 ? 'var(--green)' : 'var(--text3)' }}>
              {pct !== null ? (diff > 0 ? `▲ +${pct}%` : `▼ −${pct}%`) + ' vs прошлый месяц' : 'Нет данных за прошлый месяц'}
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Топ категория</div>
            <div className="stat-value" style={{ fontSize: 18 }}>
              {topEntry ? `${getCat(topEntry[0]).icon} ${getCat(topEntry[0]).name}` : '—'}
            </div>
            <div className="stat-sub">{topEntry ? fmt(topEntry[1]) : ''}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Транзакций</div>
            <div className="stat-value" style={{ color: 'var(--green)' }}>{curExps.length}</div>
            <div className="stat-sub">{curExps.length > 0 ? `Среднее: ${fmt(Math.round(curTotal / curExps.length))}` : ''}</div>
          </div>
        </div>

        <div className="card">
          <div className="card-title">По категориям</div>
          <CatBars map={curMap} total={curTotal} />
        </div>

        <div className="card">
          <div className="card-title">Последние расходы</div>
          {recent.length === 0 ? <div className="empty">Нет расходов</div> : (
            <div className="tbl-wrap">
              <table>
                <thead><tr><th>Дата</th><th>Описание</th><th>Категория</th><th>Сумма</th></tr></thead>
                <tbody>
                  {recent.map(e => {
                    const c = getCat(e.cat_id);
                    return (
                      <tr key={e.id}>
                        <td className="td-muted">{fmtD(e.date)}</td>
                        <td className="td-bold">{e.description}</td>
                        <td><span className="badge" style={{ background: c.color + '22', color: c.color }}>{c.icon} {c.name}</span></td>
                        <td className="amount-neg">−{fmt(e.amount)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  };

  const PageExpenses = () => {
    let filtered = [...curExps];
    if (filterCat) filtered = filtered.filter(e => e.cat_id === +filterCat);
    filtered.sort((a,b) => b.date.localeCompare(a.date));
    return (
      <div className="page-inner">
        <div className="page-header">
          <div><h2 className="page-title">Расходы</h2></div>
          <div className="filter-row">
            <MonthSel />
            <select className="form-input" style={{ width: 160 }} value={filterCat} onChange={e => setFilterCat(e.target.value)}>
              <option value="">Все категории</option>
              {cats.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
            </select>
            <button className="btn btn-primary" onClick={() => openExpModal()}>+ Добавить</button>
          </div>
        </div>
        <div className="card">
          {filtered.length === 0
            ? <div className="empty">Нет расходов за этот период</div>
            : (
              <div className="tbl-wrap">
                <table>
                  <thead><tr><th>Дата</th><th>Описание</th><th>Категория</th><th>Комментарий</th><th>Сумма</th><th></th></tr></thead>
                  <tbody>
                    {filtered.map(e => {
                      const c = getCat(e.cat_id);
                      return (
                        <tr key={e.id}>
                          <td className="td-muted">{fmtD(e.date)}</td>
                          <td className="td-bold">{e.description}</td>
                          <td><span className="badge" style={{ background: c.color + '22', color: c.color }}>{c.icon} {c.name}</span></td>
                          <td className="td-muted" style={{ fontSize: 12 }}>{e.comment || '—'}</td>
                          <td className="amount-neg">−{fmt(e.amount)}</td>
                          <td>
                            <div style={{ display: 'flex', gap: 5 }}>
                              <button className="btn btn-ghost btn-sm" onClick={() => openExpModal(e)}>✏️</button>
                              <button className="btn btn-danger btn-sm" onClick={() => deleteExp(e.id)}>🗑️</button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
        </div>
      </div>
    );
  };

  const PageCategories = () => (
    <div className="page-inner">
      <div className="page-header">
        <div><h2 className="page-title">Категории</h2></div>
        <button className="btn btn-primary" onClick={() => openCatModal()}>+ Добавить</button>
      </div>
      <div className="cat-grid">
        {cats.map(c => {
          const total = expenses.filter(e => e.cat_id === c.id).reduce((s, e) => s + Number(e.amount), 0);
          return (
            <div key={c.id} className="cat-card">
              <div className="cat-top">
                <div className="cat-icon-big">{c.icon}</div>
                <div className="cat-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => openCatModal(c)}>✏️</button>
                  <button className="btn btn-danger btn-sm" onClick={() => deleteCat(c.id)}>🗑️</button>
                </div>
              </div>
              <div className="cat-name" style={{ color: c.color }}>{c.name}</div>
              <div className="cat-total">Всего: {fmt(total)}</div>
              <div style={{ height: 3, background: c.color + '30', borderRadius: 2, marginTop: 10 }}>
                <div style={{ height: '100%', background: c.color, borderRadius: 2 }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const PageReports = () => {
    const allIds = [...new Set([...Object.keys(curMap), ...Object.keys(prevMap)].map(Number))];
    const diff = curTotal - prevTotal;
    const pct  = prevTotal > 0 ? Math.abs(Math.round(diff / prevTotal * 100)) : null;

    const months12 = [];
    for (let i = 11; i >= 0; i--) {
      let m = curM - i, y = curY;
      while (m < 0) { m += 12; y--; }
      months12.push({ m, y, label: MONTHS[m].slice(0,3) });
    }
    const totals12 = months12.map(({ m, y }) => totalOf(expsFor(m, y)));
    const max12 = Math.max(...totals12, 1);

    const sentences = allIds.filter(id => curMap[id] && prevMap[id]).map(id => {
      const c = getCat(id);
      const cA = curMap[id], pA = prevMap[id];
      const d = cA - pA;
      const p = Math.abs(Math.round(d / pA * 100));
      return { c, cA, pA, d, p };
    });

    return (
      <div className="page-inner">
        <div className="page-header">
          <div><h2 className="page-title">Отчёты</h2></div>
          <MonthSel />
        </div>

        <div className="card">
          <div className="card-title">Сравнение с прошлым месяцем</div>
          {allIds.length === 0 ? <div className="empty">Нет данных</div> : (
            <div className="cmp-grid">
              <div className="cmp-card">
                <div className="cmp-label">{MONTHS[pm]} {py}</div>
                <div className="cmp-row"><span style={{fontWeight:700}}>Итого</span><span style={{fontWeight:700}}>{fmt(prevTotal)}</span></div>
                {allIds.filter(id => prevMap[id]).map(id => {
                  const c = getCat(id);
                  return <div key={id} className="cmp-row"><span>{c.icon} {c.name}</span><span>{fmt(prevMap[id])}</span></div>;
                })}
              </div>
              <div className="cmp-card">
                <div className="cmp-label">{MONTHS[curM]} {curY}</div>
                <div className="cmp-row">
                  <span style={{fontWeight:700}}>Итого</span>
                  <span style={{ display:'flex', gap:7, alignItems:'center' }}>
                    <span style={{fontWeight:700}}>{fmt(curTotal)}</span>
                    {pct !== null && <span className={`chip ${diff>0?'chip-up':diff<0?'chip-down':'chip-same'}`}>{diff>0?'▲':'▼'} {pct}%</span>}
                  </span>
                </div>
                {allIds.filter(id => curMap[id]).map(id => {
                  const c = getCat(id);
                  const cA = curMap[id], pA = prevMap[id]||0;
                  const d = cA - pA;
                  const p = pA > 0 ? Math.abs(Math.round(d/pA*100)) : null;
                  return (
                    <div key={id} className="cmp-row">
                      <span>{c.icon} {c.name}</span>
                      <span style={{ display:'flex', gap:7, alignItems:'center' }}>
                        <span>{fmt(cA)}</span>
                        {p !== null && <span className={`chip ${d>0?'chip-up':'chip-down'}`}>{d>0?'▲':'▼'} {p}%</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {sentences.length > 0 && (
          <div className="card">
            <div className="card-title">Автоматический анализ</div>
            {sentences.map(({ c, cA, pA, d, p }) => (
              <div key={c.id} className="analysis-row">
                {c.icon} В прошлом месяце на <b>{c.name}</b> потрачено <b>{fmt(pA)}</b>, в этом —{' '}
                <b style={{ color: d > 0 ? 'var(--red)' : 'var(--green)' }}>{fmt(cA)}</b>{' '}
                <span className={`chip ${d>0?'chip-up':'chip-down'}`}>{d>0?'▲':'▼'} {p}%</span>
              </div>
            ))}
          </div>
        )}

        <div className="card">
          <div className="card-title">По категориям — {monthLabel}</div>
          <CatBars map={curMap} total={curTotal} />
        </div>

        <div className="card">
          <div className="card-title">Расходы по месяцам (12 мес.)</div>
          <div className="m-chart">
            {months12.map(({ m, y, label }, i) => {
              const h = Math.max(Math.round(totals12[i] / max12 * 85), 2);
              const isActive = m === curM && y === curY;
              return (
                <div key={i} className="m-col" title={`${MONTHS[m]}: ${fmt(totals12[i])}`}>
                  <div className="m-bar" style={{ height: h + '%', background: isActive ? 'var(--accent)' : 'var(--bg2)', border: `1px solid ${isActive ? 'var(--accent)' : 'var(--border)'}` }} />
                  <div className="m-lbl">{label}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  // ── nav items ─────────────────────────────────────────────────────────────────
  const navItems = [
    { id:'dashboard',  label:'Обзор',      icon:'📊' },
    { id:'expenses',   label:'Расходы',    icon:'💸' },
    { id:'categories', label:'Категории',  icon:'🏷️' },
    { id:'reports',    label:'Отчёты',     icon:'📈' },
  ];

  // ── render ────────────────────────────────────────────────────────────────────
  return (
    <div className="app">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <h1>Семейный бюджет</h1>
          <p>Учёт расходов <span className={`sync-dot ${online ? 'online' : 'offline'}`} /></p>
        </div>
        <nav className="nav">
          {navItems.map(n => (
            <div key={n.id} className={`nav-item ${page === n.id ? 'active' : ''}`} onClick={() => setPage(n.id)}>
              <span className="ni">{n.icon}</span> {n.label}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="connection-status">{online ? '🟢 Онлайн · Supabase' : '🔴 Офлайн'}</div>
          <div className="logout-btn" onClick={() => { sessionStorage.removeItem(SESSION_KEY); setAuthed(false); setPwInput(''); }}>
            🔒 Выйти
          </div>
        </div>
      </aside>

      {/* MAIN */}
      <main className="main">
        {page === 'dashboard'   && <PageDashboard />}
        {page === 'expenses'    && <PageExpenses />}
        {page === 'categories'  && <PageCategories />}
        {page === 'reports'     && <PageReports />}
      </main>

      {/* MOBILE NAV */}
      <div className="mobile-nav">
        {navItems.slice(0,2).map(n => (
          <div key={n.id} className={`mob-item ${page===n.id?'active':''}`} onClick={() => setPage(n.id)}>
            <div className="mob-icon">{n.icon}</div>{n.label}
          </div>
        ))}
        <div className="mob-add">
          <button className="mob-add-btn" onClick={() => openExpModal()}>+</button>
        </div>
        {navItems.slice(2).map(n => (
          <div key={n.id} className={`mob-item ${page===n.id?'active':''}`} onClick={() => setPage(n.id)}>
            <div className="mob-icon">{n.icon}</div>{n.label}
          </div>
        ))}
      </div>

      {/* EXPENSE MODAL */}
      {expModal && (
        <div className="overlay open" onClick={e => e.target.classList.contains('overlay') && setExpModal(false)}>
          <div className="modal">
            <div className="modal-title">{editingExp ? 'Редактировать расход' : 'Новый расход'}</div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Дата</label>
                <input type="date" className="form-input" value={expForm.date} onChange={e => setExpForm({...expForm, date: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Сумма (₸)</label>
                <input type="number" className="form-input" placeholder="0" value={expForm.amount} onChange={e => setExpForm({...expForm, amount: e.target.value})} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Категория</label>
              <select className="form-input" value={expForm.cat_id} onChange={e => setExpForm({...expForm, cat_id: e.target.value})}>
                {cats.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Описание</label>
              <input type="text" className="form-input" placeholder="Например: Магазин Sulpak" value={expForm.description} onChange={e => setExpForm({...expForm, description: e.target.value})} />
            </div>
            <div className="form-group">
              <label className="form-label">Комментарий (необязательно)</label>
              <input type="text" className="form-input" placeholder="Доп. информация" value={expForm.comment} onChange={e => setExpForm({...expForm, comment: e.target.value})} />
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setExpModal(false)}>Отмена</button>
              <button className="btn btn-primary" onClick={saveExp} disabled={saving}>{saving ? 'Сохранение…' : 'Сохранить'}</button>
            </div>
          </div>
        </div>
      )}

      {/* CATEGORY MODAL */}
      {catModal && (
        <div className="overlay open" onClick={e => e.target.classList.contains('overlay') && setCatModal(false)}>
          <div className="modal">
            <div className="modal-title">{editingCat ? 'Редактировать категорию' : 'Новая категория'}</div>
            <div className="form-group">
              <label className="form-label">Название</label>
              <input type="text" className="form-input" placeholder="Например: Спортзал" value={catForm.name} onChange={e => setCatForm({...catForm, name: e.target.value})} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Эмодзи</label>
                <input type="text" className="form-input" placeholder="🏋️" maxLength={2} value={catForm.icon} onChange={e => setCatForm({...catForm, icon: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Цвет</label>
                <input type="color" className="form-input" style={{ padding:4, height:40, cursor:'pointer' }} value={catForm.color} onChange={e => setCatForm({...catForm, color: e.target.value})} />
              </div>
            </div>
            <div className="modal-foot">
              <button className="btn btn-ghost" onClick={() => setCatModal(false)}>Отмена</button>
              <button className="btn btn-primary" onClick={saveCat} disabled={saving}>{saving ? 'Сохранение…' : 'Сохранить'}</button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM */}
      {confirmOpen && (
        <div className="overlay open">
          <div className="confirm-box">
            <div className="confirm-icon">🗑️</div>
            <div className="confirm-title">Подтверждение</div>
            <div className="confirm-msg">{confirmMsg}</div>
            <div className="confirm-btns">
              <button className="btn btn-ghost" onClick={() => handleConfirm(false)}>Отмена</button>
              <button className="btn btn-primary" style={{ background:'var(--red)' }} onClick={() => handleConfirm(true)}>Удалить</button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST */}
      <div className={`toast ${toastShow ? 'show' : ''}`}>{toast}</div>
    </div>
  );
}
