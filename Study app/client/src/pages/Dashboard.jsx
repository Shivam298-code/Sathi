import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { motion } from 'framer-motion';
import {
  BookOpen, CheckSquare, Layers, Clock,
  TrendingUp, MessageSquare, ArrowRight, Sparkles,
  FileText, Zap
} from 'lucide-react';

// ── Relative time formatter ────────────────────────────────────────────────
const timeAgo = (ms) => {
  if (!ms) return 'Just now';
  const diff = Date.now() - ms;
  const mins = Math.floor(diff / 60000);
  const hrs  = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1)  return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  if (hrs  < 24) return `${hrs} hr ago`;
  return `${days} day${days > 1 ? 's' : ''} ago`;
};

// ── Activity type config ───────────────────────────────────────────────────
const activityConfig = {
  note:      { label: 'Note',      icon: BookOpen,    color: 'bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400' },
  quiz:      { label: 'Quiz',      icon: CheckSquare, color: 'bg-green-100 text-green-600 dark:bg-green-900/40 dark:text-green-400' },
  flashcard: { label: 'Flashcard', icon: Layers,      color: 'bg-purple-100 text-purple-600 dark:bg-purple-900/40 dark:text-purple-400' },
};

// ── Quick actions ──────────────────────────────────────────────────────────
const quickActions = [
  { label: 'Summarize Notes',   path: '/notes',      icon: FileText,      color: 'from-blue-500 to-indigo-500' },
  { label: 'Take a Quiz',       path: '/quiz',       icon: Zap,           color: 'from-green-500 to-teal-500' },
  { label: 'Make Flashcards',   path: '/flashcards', icon: Layers,        color: 'from-purple-500 to-pink-500' },
  { label: 'Chat with AI',      path: '/chat',       icon: MessageSquare, color: 'from-amber-500 to-orange-500' },
];

// ──────────────────────────────────────────────────────────────────────────
const Dashboard = () => {
  const { currentUser } = useAuth();
  const [stats, setStats] = useState({ notes: 0, quizzes: 0, flashcards: 0 });
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!currentUser?.uid) return;

    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = await currentUser.getIdToken();
        const res = await axios.get('http://localhost:5000/api/dashboard/stats', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setStats({ notes: res.data.notes, quizzes: res.data.quizzes, flashcards: res.data.flashcards });
        setRecentActivity(res.data.recentActivity || []);
      } catch (err) {
        console.error('Dashboard fetch error:', err);
        setError('Could not load dashboard data. Make sure the server is running.');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [currentUser]);

  const firstName = currentUser?.displayName?.split(' ')[0]
    || currentUser?.email?.split('@')[0]
    || 'there';

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  };

  // ── Skeleton loader ────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="h-10 w-64 bg-slate-200 dark:bg-slate-800 rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[0,1,2].map(i => <div key={i} className="h-28 bg-slate-200 dark:bg-slate-800 rounded-2xl" />)}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0,1,2,3].map(i => <div key={i} className="h-24 bg-slate-200 dark:bg-slate-800 rounded-2xl" />)}
        </div>
        <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
      </div>
    );
  }

  // ── Error state ────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
          <TrendingUp className="text-red-500" size={28} />
        </div>
        <p className="text-slate-600 dark:text-slate-400 max-w-xs">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-indigo-500 text-white rounded-xl text-sm font-medium hover:bg-indigo-600 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  const statCards = [
    { title: 'Notes Summarized', value: stats.notes,      icon: BookOpen,    color: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',     delay: 0.1 },
    { title: 'Quizzes Taken',    value: stats.quizzes,    icon: CheckSquare, color: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400',   delay: 0.2 },
    { title: 'Flashcard Decks',  value: stats.flashcards, icon: Layers,      color: 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400', delay: 0.3 },
  ];

  return (
    <div className="space-y-8 pb-8">

      {/* ── Greeting header ────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h1 className="text-3xl font-bold flex items-center gap-2">
          {greeting()}, {firstName}! <Sparkles className="text-yellow-400" size={28} />
        </h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">
          Here's your study overview — keep up the great work!
        </p>
      </motion.div>

      {/* ── Stat cards ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {statCards.map(({ title, value, icon: Icon, color, delay }) => (
          <motion.div
            key={title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay }}
            className="glass p-6 rounded-2xl flex items-center space-x-4 hover:scale-[1.02] transition-transform"
          >
            <div className={`p-4 rounded-xl ${color}`}>
              <Icon size={24} />
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">{title}</p>
              <h3 className="text-3xl font-bold">{value}</h3>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ── Quick actions ───────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.35 }}
      >
        <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
          <Zap className="text-yellow-500" size={18} /> Quick Actions
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {quickActions.map(({ label, path, icon: Icon, color }) => (
            <Link
              key={path}
              to={path}
              className={`group relative overflow-hidden p-5 rounded-2xl bg-gradient-to-br ${color} text-white shadow-lg hover:scale-[1.04] hover:shadow-xl transition-all duration-200`}
            >
              <Icon size={26} className="mb-3 opacity-90" />
              <p className="font-semibold text-sm leading-tight">{label}</p>
              <ArrowRight
                size={16}
                className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity"
              />
            </Link>
          ))}
        </div>
      </motion.div>

      {/* ── Recent Activity ─────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.45 }}
        className="glass rounded-2xl p-6"
      >
        <h2 className="text-xl font-bold flex items-center gap-2 mb-6">
          <Clock className="text-indigo-500" size={20} />
          Recent Activity
        </h2>

        {recentActivity.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="w-16 h-16 rounded-full bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center mb-4">
              <Sparkles className="text-indigo-400" size={28} />
            </div>
            <p className="font-semibold text-slate-700 dark:text-slate-300 mb-1">No activity yet</p>
            <p className="text-sm text-slate-400">Start by summarizing a note, taking a quiz, or making flashcards!</p>
          </div>
        ) : (
          <div className="space-y-2">
            {recentActivity.map((activity, index) => {
              const cfg = activityConfig[activity.type] || activityConfig.note;
              const Icon = cfg.icon;
              return (
                <motion.div
                  key={activity.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 * index }}
                  className="flex items-center gap-4 p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <div className={`p-2.5 rounded-xl ${cfg.color} flex-shrink-0`}>
                    <Icon size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{activity.title}</p>
                    <p className="text-xs text-slate-400 capitalize">{cfg.label}</p>
                  </div>
                  <span className="text-xs text-slate-400 whitespace-nowrap flex-shrink-0 flex items-center gap-1">
                    <Clock size={11} />
                    {timeAgo(activity.createdAt)}
                  </span>
                </motion.div>
              );
            })}
          </div>
        )}
      </motion.div>

    </div>
  );
};

export default Dashboard;
