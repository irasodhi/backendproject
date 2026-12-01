import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ReportsAPI } from '../services/api';

const CATEGORIES = [
  { name: 'Electronics', icon: 'bi-laptop' },
  { name: 'Bags', icon: 'bi-backpack' },
  { name: 'Wallets', icon: 'bi-wallet2' },
  { name: 'ID Cards', icon: 'bi-person-badge' },
  { name: 'Keys', icon: 'bi-key' },
  { name: 'Books', icon: 'bi-book' },
  { name: 'Clothing', icon: 'bi-bag-heart' },
  { name: 'Accessories', icon: 'bi-watch' },
  { name: 'Other', icon: 'bi-box-seam' },
];

const ELECTRONIC_DEVICES = [
  'Laptop', 'Smartphone', 'Headphones / Earbuds', 'Tablet / iPad', 'Smartwatch',
  'Charger & Cable', 'Power Bank', 'Scientific Calculator', 'USB / Hard Drive', 'Camera', 'Other Device',
];

const COLORS = [
  { name: 'Black', hex: '#1e293b' },
  { name: 'White', hex: '#f8fafc', border: '#cbd5e1' },
  { name: 'Blue', hex: '#2563eb' },
  { name: 'Red', hex: '#dc2626' },
  { name: 'Green', hex: '#16a34a' },
  { name: 'Yellow', hex: '#eab308' },
  { name: 'Brown', hex: '#92400e' },
  { name: 'Grey', hex: '#64748b' },
  { name: 'Other', hex: 'linear-gradient(135deg, #ec4899, #8b5cf6, #06b6d4)' },
];

const ZONES = [
  { name: 'Library', icon: 'bi-book-half' },
  { name: 'Main Block', icon: 'bi-building' },
  { name: 'Cafeteria', icon: 'bi-cup-hot' },
  { name: 'Hostel', icon: 'bi-house-door' },
  { name: 'Sports Complex', icon: 'bi-trophy' },
  { name: 'Parking', icon: 'bi-p-square' },
  { name: 'Auditorium', icon: 'bi-mic' },
  { name: 'Laboratory', icon: 'bi-eyedropper' },
  { name: 'Admin Block', icon: 'bi-briefcase' },
  { name: 'Other', icon: 'bi-geo-alt' },
];

const QUICK_TEMPLATES = [
  { label: 'Phone / Earbuds', icon: 'bi-phone', itemName: 'Smartphone / Earbuds', category: 'Electronics', electronicType: 'Smartphone', color: 'Black' },
  { label: 'Wallet', icon: 'bi-wallet2', itemName: 'Leather Wallet', category: 'Wallets', color: 'Brown' },
  { label: 'Student ID', icon: 'bi-person-badge', itemName: 'Campus Student ID Card', category: 'ID Cards', color: 'White' },
  { label: 'Backpack', icon: 'bi-backpack', itemName: 'College Backpack', category: 'Bags', color: 'Black' },
  { label: 'Keys', icon: 'bi-key', itemName: 'Keychain with Keys', category: 'Keys', color: 'Grey' },
];

const TRAIT_CHIPS = [
  'Has stickers', 'Slight scratches', 'In protective case', 'Contains ID/cards', 'With keychain', 'Brand logo visible',
];

const STEPS = [
  { id: 1, label: 'Item & Color', icon: 'bi-tag-fill' },
  { id: 2, label: 'Where & When', icon: 'bi-geo-alt-fill' },
  { id: 3, label: 'Photo & Details', icon: 'bi-camera-fill' },
];

export default function Report() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const queryParams = new URLSearchParams(location.search);
  const initialType = queryParams.get('type') === 'found' ? 'found' : 'lost';

  const [step, setStep] = useState(1);
  const [type, setType] = useState(initialType);
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('');
  const [electronicType, setElectronicType] = useState('');
  const [color, setColor] = useState('');
  const [zone, setZone] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [publishedReportId, setPublishedReportId] = useState(null);

  const isLost = type === 'lost';
  const themeAccent = isLost ? '#ef4444' : '#10b981';

  const processFile = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(ev.target.result);
    reader.readAsDataURL(file);
  };

  const handleImageChange = (e) => processFile(e.target.files?.[0]);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    processFile(e.dataTransfer.files?.[0]);
  };

  const removeImage = (e) => {
    e.stopPropagation();
    setImagePreview('');
  };

  const applyTemplate = (tpl) => {
    setItemName(tpl.itemName);
    setCategory(tpl.category);
    if (tpl.electronicType) setElectronicType(tpl.electronicType);
    setColor(tpl.color);
  };

  const appendTrait = (trait) => {
    setDescription((prev) => {
      const trimmed = prev.trim();
      if (trimmed.toLowerCase().includes(trait.toLowerCase())) return prev;
      const next = trimmed ? `${trimmed}, ${trait.toLowerCase()}` : trait;
      return next.slice(0, 500);
    });
  };

  const step1Complete = itemName.trim().length >= 2 && Boolean(category) && Boolean(color);
  const step2Complete = Boolean(zone && date);

  const readinessChecks = [
    { label: 'Name', done: itemName.trim().length >= 2, weight: 20 },
    { label: 'Category', done: Boolean(category), weight: 15 },
    { label: 'Color', done: Boolean(color), weight: 15 },
    { label: 'Zone & Date', done: Boolean(zone && date), weight: 20 },
    { label: 'Details', done: description.trim().length >= 10, weight: 15 },
    { label: 'Photo', done: Boolean(imagePreview), weight: 15 },
  ];
  const readinessPct = readinessChecks.reduce((acc, c) => acc + (c.done ? c.weight : 0), 0);

  const handleNext = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setFeedback(null);
    if (step === 1 && !step1Complete) {
      setFeedback({ type: 'danger', message: 'Please enter the item name, category, and color before continuing.' });
      return;
    }
    if (step === 2 && !step2Complete) {
      setFeedback({ type: 'danger', message: 'Please select a campus zone and date before continuing.' });
      return;
    }
    setStep((s) => Math.min(3, s + 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!step1Complete || !step2Complete) {
      setFeedback({ type: 'danger', message: 'Please complete Item & Color and Where & When before publishing.' });
      if (!step1Complete) setStep(1);
      else if (!step2Complete) setStep(2);
      return;
    }

    setLoading(true);
    setFeedback(null);

    try {
      const payload = {
        type,
        itemName: itemName.trim(),
        category,
        electronicType: category === 'Electronics' ? electronicType : undefined,
        color,
        zone,
        date,
        description: description.trim(),
        image: imagePreview || '',
        postedBy: user?.username || 'Campus Student',
        postedByEmail: user?.useremail || 'student@campus.edu',
        contactPhone: user?.contactPhone || '',
      };

      const res = await ReportsAPI.create(payload);
      if (res.success) {
        const newId = res.report?.id || res.report?._id || '';
        setPublishedReportId(newId);
        setTimeout(() => {
          navigate(newId ? `/matches?id=${newId}` : '/matches');
        }, 1300);
      } else {
        setFeedback({ type: 'danger', message: res.message || 'Failed to submit report.' });
      }
    } catch (err) {
      setFeedback({ type: 'danger', message: err.message || 'Error connecting to backend.' });
    } finally {
      setLoading(false);
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const yesterdayStr = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  const activeColorObj = COLORS.find((c) => c.name === color);

  return (
    <div style={{ background: 'linear-gradient(160deg, #ecfdf5 0%, #f0fdf4 50%, #d1fae5 100%)', minHeight: 'calc(100vh - 64px)', paddingBottom: 28 }}>
      <style>{`
        @keyframes stepSlide { from { opacity: 0; transform: translateX(16px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes rPop { 0% { opacity: 0; transform: scale(0.85); } 65% { transform: scale(1.03); } 100% { opacity: 1; transform: scale(1); } }
        .r-step-pane { animation: stepSlide 0.28s cubic-bezier(0.22, 1, 0.36, 1) both; }
        .r-box-hover { background: linear-gradient(180deg, #ffffff 0%, #f0fdf4 100%) !important; border: 1px solid #a7f3d0 !important; box-shadow: 0 6px 20px rgba(5, 150, 105, 0.08) !important; transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.28s ease, border-color 0.28s ease; }
        .r-box-hover:hover { transform: translateY(-5px); box-shadow: 0 18px 36px rgba(16, 185, 129, 0.2), 0 4px 14px rgba(6, 78, 59, 0.08) !important; border-color: #10b981 !important; }
        .r-chip { transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease, border-color 0.2s ease; cursor: pointer; }
        .r-chip:hover { transform: translateY(-2.5px) scale(1.02); box-shadow: 0 6px 14px rgba(16, 185, 129, 0.2); }
        .r-chip:active { transform: scale(0.97); }
        .r-swatch { width: 30px; height: 30px; border-radius: 50%; cursor: pointer; transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.18s ease; display: inline-flex; align-items: center; justify-content: center; }
        .r-swatch:hover { transform: scale(1.18) translateY(-2px); }
      `}</style>

      {/* Compact Header */}
      <header
        style={{
          background: isLost
            ? 'linear-gradient(135deg, #1f0a0a 0%, #450a0a 55%, #7f1d1d 100%)'
            : 'linear-gradient(135deg, #041512 0%, #064e3b 55%, #065f46 100%)',
          padding: '16px 0',
          color: '#fff',
          transition: 'background 0.4s ease',
        }}
      >
        <div className="container d-flex align-items-center justify-content-between flex-wrap gap-2">
          <div className="d-flex align-items-center gap-3">
            <div
              className="rounded-3 d-flex align-items-center justify-content-center"
              style={{
                width: 40,
                height: 40,
                background: isLost ? 'rgba(239,68,68,0.22)' : 'rgba(16,185,129,0.22)',
                color: isLost ? '#fca5a5' : '#6ee7b7',
                border: `1px solid ${isLost ? 'rgba(239,68,68,0.4)' : 'rgba(16,185,129,0.4)'}`,
              }}
            >
              <i className={`bi ${isLost ? 'bi-broadcast' : 'bi-stars'} fs-5`} />
            </div>
            <div>
              <h4 className="fw-bold mb-0 text-white" style={{ fontFamily: "'Sora',sans-serif" }}>
                {isLost ? 'Report a Lost Belonging' : 'Report a Found Item'}
              </h4>
              <p className="mb-0" style={{ fontSize: 12, color: 'rgba(255,255,255,0.7)' }}>
                3 quick steps • No scrolling needed
              </p>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            {!isAuthenticated && (
              <Link to="/login?returnUrl=/report" className="btn btn-sm btn-outline-light rounded-pill px-3" style={{ fontSize: 12 }}>
                <i className="bi bi-box-arrow-in-right me-1"></i>Sign In
              </Link>
            )}
            <div
              className="p-1 rounded-pill d-inline-flex gap-1"
              style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.12)' }}
            >
              <button
                type="button"
                onClick={() => setType('lost')}
                className="btn btn-sm rounded-pill px-3 py-1 fw-bold border-0"
                style={{
                  fontSize: 12,
                  background: isLost ? '#ef4444' : 'transparent',
                  color: isLost ? '#fff' : 'rgba(255,255,255,0.7)',
                  transition: 'all 0.2s',
                }}
              >
                I Lost
              </button>
              <button
                type="button"
                onClick={() => setType('found')}
                className="btn btn-sm rounded-pill px-3 py-1 fw-bold border-0"
                style={{
                  fontSize: 12,
                  background: !isLost ? '#10b981' : 'transparent',
                  color: !isLost ? '#fff' : 'rgba(255,255,255,0.7)',
                  transition: 'all 0.2s',
                }}
              >
                I Found
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mt-3">
        {feedback && (
          <div className={`alert alert-${feedback.type} rounded-3 py-2 px-3 mb-3 small shadow-sm`}>
            <i className={`bi ${feedback.type === 'success' ? 'bi-check-circle-fill' : 'bi-exclamation-triangle-fill'} me-2`}></i>
            {feedback.message}
          </div>
        )}

        <form onSubmit={(e) => e.preventDefault()} noValidate>
          <div className="row g-3 align-items-stretch">
            {/* LEFT COLUMN: Compact Animated Stepper Card */}
            <div className="col-lg-7">
              <div className="rounded-4 p-3 p-md-4 shadow-sm h-100 d-flex flex-column r-box-hover">
                {/* Stepper Pills */}
                <div className="d-flex gap-2 mb-3 pb-3 border-bottom">
                  {STEPS.map((s) => {
                    const active = step === s.id;
                    const completed =
                      (s.id === 1 && step1Complete && step > 1) ||
                      (s.id === 2 && step2Complete && step > 2);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setStep(s.id)}
                        className="btn btn-sm flex-fill rounded-3 py-2 px-2 d-flex align-items-center justify-content-center gap-1.5 fw-semibold r-chip"
                        style={{
                          fontSize: 12,
                          background: active ? '#0f172a' : completed ? '#ecfdf5' : '#f8fafc',
                          color: active ? '#fff' : completed ? '#059669' : '#64748b',
                          border: active ? '1px solid #0f172a' : completed ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
                        }}
                      >
                        <i className={`bi ${completed ? 'bi-check-circle-fill' : s.icon}`}></i>
                        <span>{s.id}. {s.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* STEP 1: Item & Color */}
                {step === 1 && (
                  <div key="step1" className="r-step-pane flex-grow-1">
                    {/* Quick Templates */}
                    <div className="d-flex align-items-center flex-wrap gap-1.5 mb-3">
                      <span className="text-muted fw-bold" style={{ fontSize: 11 }}>
                        <i className="bi bi-lightning-charge-fill text-warning me-1"></i>Quick Fill:
                      </span>
                      {QUICK_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          onClick={() => applyTemplate(tpl)}
                          className="btn btn-sm rounded-pill px-2.5 py-0.5 r-chip"
                          style={{ fontSize: 11, background: '#f8fafc', color: '#334155', border: '1px solid #e2e8f0' }}
                        >
                          <i className={`bi ${tpl.icon} text-success me-1`}></i>{tpl.label}
                        </button>
                      ))}
                    </div>

                    {/* Item Name */}
                    <div className="mb-3">
                      <label className="form-label small fw-bold text-dark mb-1">
                        Item Name, Brand &amp; Model <span className="text-danger">*</span>
                      </label>
                      <input
                        type="text"
                        className="form-control bg-light py-2 fw-medium"
                        placeholder="e.g. Green Leather Wallet, Apple AirPods Pro"
                        value={itemName}
                        onChange={(e) => setItemName(e.target.value)}
                        required
                      />
                    </div>

                    {/* Category */}
                    <div className="mb-3">
                      <label className="form-label small fw-bold text-dark mb-1.5">
                        Category <span className="text-danger">*</span>
                      </label>
                      <div className="d-flex flex-wrap gap-1.5">
                        {CATEGORIES.map((cat) => {
                          const active = category === cat.name;
                          return (
                            <button
                              key={cat.name}
                              type="button"
                              onClick={() => setCategory(cat.name)}
                              className="btn btn-sm rounded-3 px-2.5 py-1.5 d-inline-flex align-items-center gap-1 fw-semibold r-chip"
                              style={{
                                fontSize: 12,
                                background: active ? '#059669' : '#f8fafc',
                                color: active ? '#fff' : '#334155',
                                border: active ? '1px solid #059669' : '1px solid #e2e8f0',
                              }}
                            >
                              <i className={`bi ${cat.icon}`}></i>
                              <span>{cat.name}</span>
                            </button>
                          );
                        })}
                      </div>

                      {category === 'Electronics' && (
                        <div className="mt-2 p-2.5 rounded-3" style={{ background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                          <div className="d-flex flex-wrap gap-1">
                            {ELECTRONIC_DEVICES.map((dev) => {
                              const active = electronicType === dev;
                              return (
                                <button
                                  key={dev}
                                  type="button"
                                  onClick={() => setElectronicType(dev)}
                                  className="btn btn-sm rounded-pill px-2 py-0.5 fw-medium r-chip"
                                  style={{
                                    fontSize: 11,
                                    background: active ? '#059669' : '#fff',
                                    color: active ? '#fff' : '#334155',
                                    border: '1px solid #d1fae5',
                                  }}
                                >
                                  {dev}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Color */}
                    <div>
                      <label className="form-label small fw-bold text-dark mb-1.5 d-flex justify-content-between">
                        <span>Primary Color <span className="text-danger">*</span></span>
                        {color && <span className="text-success">{color}</span>}
                      </label>
                      <div className="d-flex flex-wrap gap-2 align-items-center">
                        {COLORS.map((c) => {
                          const active = color === c.name;
                          return (
                            <button
                              key={c.name}
                              type="button"
                              title={c.name}
                              onClick={() => setColor(c.name)}
                              className="r-swatch border-0 p-0"
                              style={{
                                background: c.hex,
                                border: c.border ? `1px solid ${c.border}` : undefined,
                                boxShadow: active ? '0 0 0 2px #fff, 0 0 0 4px #059669' : '0 2px 5px rgba(0,0,0,0.12)',
                                color: c.name === 'White' || c.name === 'Yellow' ? '#0f172a' : '#fff',
                              }}
                            >
                              {active && <i className="bi bi-check-lg fw-bold" style={{ fontSize: 13 }} />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 2: Where & When */}
                {step === 2 && (
                  <div key="step2" className="r-step-pane flex-grow-1">
                    <div className="mb-3">
                      <label className="form-label small fw-bold text-dark mb-2">
                        Campus Zone <span className="text-danger">*</span>
                      </label>
                      <div className="row g-2">
                        {ZONES.map((z) => {
                          const active = zone === z.name;
                          return (
                            <div key={z.name} className="col-6 col-sm-4">
                              <button
                                type="button"
                                onClick={() => setZone(z.name)}
                                className="btn btn-sm w-100 rounded-3 py-2 px-2.5 fw-medium r-chip d-flex align-items-center gap-2 text-start"
                                style={{
                                  fontSize: 12,
                                  background: active ? '#0f172a' : '#f8fafc',
                                  color: active ? '#fff' : '#334155',
                                  border: active ? '1px solid #0f172a' : '1px solid #e2e8f0',
                                }}
                              >
                                <i className={`bi ${z.icon} ${active ? 'text-success' : 'text-muted'}`}></i>
                                <span className="text-truncate">{z.name}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="d-flex justify-content-between align-items-center mb-1.5">
                        <label className="form-label small fw-bold text-dark mb-0">
                          Date <span className="text-danger">*</span>
                        </label>
                        <div className="d-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDate(todayStr)}
                            className={`btn btn-sm rounded-pill px-2.5 py-0.5 ${date === todayStr ? 'btn-success' : 'btn-outline-secondary'}`}
                            style={{ fontSize: 11 }}
                          >
                            Today
                          </button>
                          <button
                            type="button"
                            onClick={() => setDate(yesterdayStr)}
                            className={`btn btn-sm rounded-pill px-2.5 py-0.5 ${date === yesterdayStr ? 'btn-success' : 'btn-outline-secondary'}`}
                            style={{ fontSize: 11 }}
                          >
                            Yesterday
                          </button>
                        </div>
                      </div>
                      <input
                        type="date"
                        className="form-control bg-light py-2"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                )}

                {/* STEP 3: Photo & Details */}
                {step === 3 && (
                  <div key="step3" className="r-step-pane flex-grow-1">
                    <div className="mb-3">
                      <label className="form-label small fw-bold text-dark mb-1.5">
                        Item Photo <span className="text-muted fw-normal">(Optional)</span>
                      </label>
                      <div
                        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={handleDrop}
                        onClick={() => document.getElementById('report-item-file').click()}
                        style={{
                          border: `2px dashed ${dragOver ? '#059669' : '#cbd5e1'}`,
                          background: dragOver ? '#ecfdf5' : '#f8fafc',
                          borderRadius: 14,
                          padding: imagePreview ? '10px 14px' : '18px 16px',
                          textAlign: 'center',
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        <input
                          type="file"
                          id="report-item-file"
                          accept="image/*"
                          className="d-none"
                          onChange={handleImageChange}
                        />
                        {!imagePreview ? (
                          <div className="d-flex align-items-center justify-content-center gap-3">
                            <div
                              className="d-flex align-items-center justify-content-center rounded-circle"
                              style={{ width: 40, height: 40, background: '#d1fae5', color: '#059669', fontSize: 18 }}
                            >
                              <i className="bi bi-cloud-arrow-up-fill" />
                            </div>
                            <div className="text-start">
                              <div className="fw-bold text-dark small">Drop photo here or click to browse</div>
                              <div className="text-muted" style={{ fontSize: 11 }}>JPG, PNG, WEBP</div>
                            </div>
                          </div>
                        ) : (
                          <div className="d-flex align-items-center justify-content-between gap-2 text-start">
                            <div className="d-flex align-items-center gap-2.5">
                              <img
                                src={imagePreview}
                                alt="Uploaded preview"
                                style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 10, border: '2px solid #10b981' }}
                              />
                              <div>
                                <div className="fw-bold text-success small">Photo attached</div>
                                <div className="text-muted" style={{ fontSize: 11 }}>Click to replace</div>
                              </div>
                            </div>
                            <button type="button" onClick={removeImage} className="btn btn-sm btn-outline-danger rounded-pill px-2.5">
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <label className="form-label small fw-bold text-dark mb-0">Distinguishing Details</label>
                        <span className="text-muted" style={{ fontSize: 11 }}>{description.length} / 500</span>
                      </div>
                      <div className="d-flex flex-wrap gap-1 mb-2">
                        {TRAIT_CHIPS.map((trait) => (
                          <button
                            key={trait}
                            type="button"
                            onClick={() => appendTrait(trait)}
                            className="btn btn-sm rounded-pill px-2 py-0.5 r-chip"
                            style={{ fontSize: 11, background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0' }}
                          >
                            + {trait}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows="3"
                        className="form-control bg-light"
                        placeholder="Describe unique marks, stickers, exact spot, or visible accessories..."
                        maxLength="500"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {/* Wizard Footer Navigation */}
                <div className="d-flex justify-content-between align-items-center pt-3 mt-3 border-top">
                  <button
                    type="button"
                    disabled={step === 1}
                    onClick={() => { setFeedback(null); setStep((s) => Math.max(1, s - 1)); }}
                    className="btn btn-sm btn-outline-secondary rounded-pill px-3 py-1.5 fw-semibold"
                  >
                    <i className="bi bi-arrow-left me-1"></i>Back
                  </button>

                  {step < 3 ? (
                    <button
                      key="btn-next-step"
                      type="button"
                      onClick={handleNext}
                      className="btn btn-sm btn-dark rounded-pill px-4 py-1.5 fw-bold r-chip"
                    >
                      Next Step <i className="bi bi-arrow-right ms-1"></i>
                    </button>
                  ) : (
                    <button
                      key="btn-submit-report"
                      type="button"
                      id="btn-submit-report"
                      disabled={loading}
                      onClick={handleSubmit}
                      className="btn btn-sm rounded-pill px-4 py-2 fw-bold text-white shadow-sm r-chip"
                      style={{
                        background: isLost
                          ? 'linear-gradient(135deg, #dc2626, #ef4444)'
                          : 'linear-gradient(135deg, #059669, #10b981)',
                        border: 'none',
                      }}
                    >
                      {loading ? 'Publishing…' : `Publish ${type.toUpperCase()} Report`}
                      <i className="bi bi-check-circle-fill ms-1.5"></i>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Compact Live Card Preview + Readiness */}
            <div className="col-lg-5">
              <div className="rounded-4 p-3 p-md-4 shadow-sm h-100 d-flex flex-column justify-content-between r-box-hover">
                <div>
                  {/* Readiness Bar */}
                  <div className="mb-3 pb-3 border-bottom">
                    <div className="d-flex justify-content-between align-items-center mb-1.5">
                      <span className="small fw-bold text-dark">
                        <i className="bi bi-stars text-warning me-1"></i>AI Match Readiness
                      </span>
                      <span
                        className="badge rounded-pill fw-bold"
                        style={{
                          background: readinessPct >= 80 ? '#d1fae5' : readinessPct >= 50 ? '#fef3c7' : '#f1f5f9',
                          color: readinessPct >= 80 ? '#065f46' : readinessPct >= 50 ? '#92400e' : '#475569',
                        }}
                      >
                        {readinessPct}%
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 99, background: '#e2e8f0', overflow: 'hidden' }} className="mb-2">
                      <div
                        style={{
                          width: `${readinessPct}%`,
                          height: '100%',
                          borderRadius: 99,
                          background: readinessPct >= 80 ? '#10b981' : readinessPct >= 50 ? '#f59e0b' : '#64748b',
                          transition: 'width 0.35s ease, background 0.35s ease',
                        }}
                      />
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      {readinessChecks.map((chk) => (
                        <span key={chk.label} style={{ fontSize: 11 }} className={chk.done ? 'text-dark fw-medium' : 'text-muted'}>
                          <i className={`bi ${chk.done ? 'bi-check-circle-fill text-success' : 'bi-circle text-muted'} me-1`}></i>
                          {chk.label}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Live Preview */}
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#64748b' }}>
                      Live Feed Preview
                    </span>
                    <span
                      className="badge rounded-pill"
                      style={{ background: isLost ? '#ef4444' : '#10b981', color: '#fff', fontSize: 10, fontWeight: 800 }}
                    >
                      {type.toUpperCase()}
                    </span>
                  </div>

                  <div
                    className="rounded-3 overflow-hidden mb-2.5 d-flex align-items-center justify-content-center"
                    style={{
                      height: 135,
                      background: imagePreview ? '#0f172a' : 'linear-gradient(135deg, #f1f5f9, #e2e8f0)',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    {imagePreview ? (
                      <img src={imagePreview} alt="Live preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <div className="text-center text-muted">
                        <i className="bi bi-image fs-3 d-block opacity-50"></i>
                        <span style={{ fontSize: 11 }}>Photo preview appears here</span>
                      </div>
                    )}
                  </div>

                  <h6 className="fw-bold text-dark mb-1" style={{ fontFamily: "'Sora',sans-serif" }}>
                    {itemName.trim() || 'Your Item Name'}
                  </h6>
                  <div className="d-flex flex-wrap gap-1 mb-2">
                    <span className="badge bg-light text-dark border" style={{ fontSize: 11 }}>{category || 'Category'}</span>
                    {color && (
                      <span className="badge bg-light text-dark border d-inline-flex align-items-center gap-1" style={{ fontSize: 11 }}>
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            background: activeColorObj?.hex || '#64748b',
                            border: activeColorObj?.border ? `1px solid ${activeColorObj.border}` : undefined,
                          }}
                        />
                        {color}
                      </span>
                    )}
                    <span className="badge bg-light text-dark border" style={{ fontSize: 11 }}>
                      <i className="bi bi-geo-alt me-1 text-success"></i>{zone || 'Zone'}
                    </span>
                    <span className="badge bg-light text-dark border" style={{ fontSize: 11 }}>{date}</span>
                  </div>
                  <p className="small text-muted mb-0" style={{ fontSize: 12, lineHeight: 1.45 }}>
                    {description.trim() || 'Distinguishing traits & description will appear here.'}
                  </p>
                </div>

                {/* Reporter Footer */}
                <div className="d-flex align-items-center gap-2 pt-3 mt-3 border-top">
                  <div
                    className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white flex-shrink-0"
                    style={{ width: 30, height: 30, background: themeAccent, fontSize: 12 }}
                  >
                    {user?.username ? user.username[0].toUpperCase() : 'S'}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="small fw-bold text-dark text-truncate">{user?.username || 'Campus Student'}</div>
                    <div className="text-muted text-truncate" style={{ fontSize: 11 }}>{user?.useremail || 'Not signed in'}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      </main>

      {/* Celebratory Success Overlay */}
      {publishedReportId !== null && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(4,21,18,0.78)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1060,
            padding: 20,
          }}
        >
          <div
            className="bg-white rounded-4 p-4 p-md-5 text-center shadow-lg"
            style={{ maxWidth: 420, width: '100%', animation: 'rPop 0.35s ease both' }}
          >
            <div
              className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle"
              style={{ width: 68, height: 68, background: '#d1fae5', color: '#059669', fontSize: 32 }}
            >
              <i className="bi bi-check-lg" />
            </div>
            <h4 className="fw-bold text-dark mb-1" style={{ fontFamily: "'Sora',sans-serif" }}>
              Report Published!
            </h4>
            <p className="small text-muted mb-3">
              Indexing your item and launching the AI Match Engine…
            </p>
            <div className="spinner-border spinner-border-sm text-success" role="status" />
          </div>
        </div>
      )}
    </div>
  );
}
