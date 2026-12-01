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
