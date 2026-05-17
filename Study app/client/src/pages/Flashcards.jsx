import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { Layers, Loader2, PlayCircle, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';

const Flashcards = () => {
  const { currentUser } = useAuth();
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [flashcards, setFlashcards] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const generateFlashcards = async () => {
    if (!topic) return toast.error('Please enter a topic or paste text');
    setLoading(true);
    try {
      const token = await currentUser.getIdToken();
      const res = await axios.post('http://localhost:5000/api/ai/flashcards', 
        { text: topic, title: 'Custom Flashcards' },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setFlashcards(res.data.flashcards);
      setCurrentIndex(0);
      setIsFlipped(false);
      toast.success('Flashcards generated!');
    } catch (error) {
      toast.error('Failed to generate flashcards');
    } finally {
      setLoading(false);
    }
  };

  const nextCard = () => {
    if (currentIndex < flashcards.length - 1) {
      setIsFlipped(false);
      setTimeout(() => setCurrentIndex(currentIndex + 1), 150);
    }
  };

  const prevCard = () => {
    if (currentIndex > 0) {
      setIsFlipped(false);
      setTimeout(() => setCurrentIndex(currentIndex - 1), 150);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto h-[80vh] flex flex-col">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-2">AI Flashcards</h1>
        <p className="text-slate-500">Master concepts quickly with AI-generated flashcards</p>
      </div>

      {!flashcards ? (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass rounded-3xl p-8 max-w-2xl mx-auto w-full"
        >
          <div className="mb-6 text-center">
            <div className="inline-flex w-16 h-16 rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-500 items-center justify-center mb-4">
              <Layers size={32} />
            </div>
            <h2 className="text-xl font-bold">What do you want to memorize?</h2>
          </div>
          
          <textarea
            className="w-full h-32 px-4 py-3 rounded-xl bg-white/50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 focus:ring-2 focus:ring-purple-500 outline-none resize-none mb-4"
            placeholder="Paste text, terms, or a topic here..."
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          ></textarea>

          <button
            onClick={generateFlashcards}
            disabled={loading || !topic}
            className="w-full py-4 bg-purple-500 hover:bg-purple-600 disabled:bg-purple-400 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2 shadow-lg shadow-purple-500/30"
          >
            {loading ? <Loader2 className="animate-spin" /> : <PlayCircle />}
            {loading ? 'Generating Flashcards...' : 'Create Deck'}
          </button>
        </motion.div>
      ) : (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex-1 flex flex-col items-center justify-center w-full max-w-2xl mx-auto"
        >
          <div className="w-full flex justify-between items-center mb-6">
            <span className="font-medium text-slate-500">
              Card {currentIndex + 1} of {flashcards.length}
            </span>
            <button 
              onClick={() => setFlashcards(null)}
              className="text-sm font-medium text-purple-500 hover:text-purple-600 transition-colors"
            >
              New Deck
            </button>
          </div>

          <div 
            className="relative w-full aspect-[4/3] cursor-pointer perspective-1000"
            onClick={() => setIsFlipped(!isFlipped)}
          >
            <motion.div
              className="w-full h-full relative preserve-3d"
              animate={{ rotateX: isFlipped ? 180 : 0 }}
              transition={{ duration: 0.6, type: "spring", bounce: 0.4 }}
              style={{ transformStyle: 'preserve-3d' }}
            >
              {/* Front */}
              <div className="absolute inset-0 backface-hidden glass rounded-3xl p-8 flex flex-col items-center justify-center text-center shadow-xl border-t border-l border-white/20">
                <span className="absolute top-6 left-6 text-xs font-bold uppercase tracking-wider text-slate-400">Front</span>
                <h3 className="text-3xl font-bold leading-relaxed">
                  {flashcards[currentIndex].front}
                </h3>
                <div className="absolute bottom-6 flex items-center text-slate-400 text-sm gap-2">
                  <RefreshCw size={14} className="animate-spin-slow" />
                  <span>Click to flip</span>
                </div>
              </div>

              {/* Back */}
              <div 
                className="absolute inset-0 backface-hidden glass rounded-3xl p-8 flex flex-col items-center justify-center text-center shadow-xl border-t border-l border-white/20"
                style={{ transform: 'rotateX(180deg)' }}
              >
                <span className="absolute top-6 left-6 text-xs font-bold uppercase tracking-wider text-purple-500">Back</span>
                <p className="text-xl md:text-2xl leading-relaxed text-slate-700 dark:text-slate-200">
                  {flashcards[currentIndex].back}
                </p>
              </div>
            </motion.div>
          </div>

          <div className="flex items-center gap-6 mt-8">
            <button
              onClick={(e) => { e.stopPropagation(); prevCard(); }}
              disabled={currentIndex === 0}
              className="p-4 rounded-full bg-white dark:bg-slate-800 shadow-lg disabled:opacity-50 hover:scale-105 transition-transform"
            >
              <ChevronLeft size={24} />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); nextCard(); }}
              disabled={currentIndex === flashcards.length - 1}
              className="p-4 rounded-full bg-white dark:bg-slate-800 shadow-lg disabled:opacity-50 hover:scale-105 transition-transform"
            >
              <ChevronRight size={24} />
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default Flashcards;
