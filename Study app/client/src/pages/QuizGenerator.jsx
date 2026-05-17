import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckSquare, Loader2, PlayCircle, Award, ArrowRight,
  UploadCloud, Brain, CheckCircle2, XCircle, Clock, Timer, AlarmClock
} from 'lucide-react';

// ─── Helpers ────────────────────────────────────────────────────────────────
const formatTime = (seconds) => {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
};

// ─── Component ───────────────────────────────────────────────────────────────
const QuizGenerator = () => {
  const { currentUser } = useAuth();

  // Setup state
  const [file, setFile] = useState(null);
  const [topic, setTopic] = useState('');
  const [contextText, setContextText] = useState('');
  const [loading, setLoading] = useState(false);
  const [inputMode, setInputMode] = useState('upload');
  const [timerMinutes, setTimerMinutes] = useState('');   // '' = no limit

  // Quiz state
  const [quiz, setQuiz] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [showResults, setShowResults] = useState(false);

  // Timer state
  const [globalSecondsLeft, setGlobalSecondsLeft] = useState(null); // countdown
  const [questionTimes, setQuestionTimes] = useState({});           // seconds per Q
  const [currentQSeconds, setCurrentQSeconds] = useState(0);        // stopwatch

  // Analysis
  const [performanceAnalysis, setPerformanceAnalysis] = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  // Refs for intervals
  const globalTimerRef = useRef(null);
  const questionTimerRef = useRef(null);
  const submitCalledRef = useRef(false);

  // ── Stop all timers ──────────────────────────────────────────────────────
  const stopAllTimers = useCallback(() => {
    clearInterval(globalTimerRef.current);
    clearInterval(questionTimerRef.current);
  }, []);

  // ── Save current question's elapsed time then reset stopwatch ────────────
  const saveQuestionTime = useCallback((qIndex, elapsed) => {
    setQuestionTimes(prev => ({ ...prev, [qIndex]: (prev[qIndex] || 0) + elapsed }));
  }, []);

  // ── Submit quiz (called on finish or timer expiry) ───────────────────────
  const submitQuiz = useCallback(async (answers, qTimes, currentQ, currentQElapsed) => {
    if (submitCalledRef.current) return;
    submitCalledRef.current = true;

    stopAllTimers();

    // Record final question time
    const finalTimes = { ...qTimes, [currentQ]: (qTimes[currentQ] || 0) + currentQElapsed };
    setQuestionTimes(finalTimes);
    setShowResults(true);
    setAnalyzing(true);

    try {
      const token = await currentUser.getIdToken();
      const res = await axios.post('http://localhost:5000/api/ai/quiz-analysis', {
        quiz,
        selectedAnswers: answers
      }, { headers: { Authorization: `Bearer ${token}` } });
      setPerformanceAnalysis(res.data.analysis);
    } catch (err) {
      console.error(err);
      toast.error('Failed to analyze performance');
    } finally {
      setAnalyzing(false);
    }
  }, [currentUser, quiz, stopAllTimers]);

  // ── Start per-question stopwatch ─────────────────────────────────────────
  const startQuestionTimer = useCallback(() => {
    clearInterval(questionTimerRef.current);
    setCurrentQSeconds(0);
    questionTimerRef.current = setInterval(() => {
      setCurrentQSeconds(s => s + 1);
    }, 1000);
  }, []);

  // ── Start global countdown ───────────────────────────────────────────────
  const startGlobalTimer = useCallback((totalSeconds) => {
    setGlobalSecondsLeft(totalSeconds);
    globalTimerRef.current = setInterval(() => {
      setGlobalSecondsLeft(prev => {
        if (prev <= 1) {
          clearInterval(globalTimerRef.current);
          toast.error('⏰ Time is up! Quiz auto-submitted.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  // ── When globalSecondsLeft hits 0, auto-submit ───────────────────────────
  // We use a ref trick to access latest state inside the interval closure
  const selectedAnswersRef = useRef(selectedAnswers);
  const questionTimesRef = useRef(questionTimes);
  const currentQuestionRef = useRef(currentQuestion);
  const currentQSecondsRef = useRef(currentQSeconds);

  useEffect(() => { selectedAnswersRef.current = selectedAnswers; }, [selectedAnswers]);
  useEffect(() => { questionTimesRef.current = questionTimes; }, [questionTimes]);
  useEffect(() => { currentQuestionRef.current = currentQuestion; }, [currentQuestion]);
  useEffect(() => { currentQSecondsRef.current = currentQSeconds; }, [currentQSeconds]);

  useEffect(() => {
    if (globalSecondsLeft === 0 && quiz && !showResults) {
      submitQuiz(
        selectedAnswersRef.current,
        questionTimesRef.current,
        currentQuestionRef.current,
        currentQSecondsRef.current
      );
    }
  }, [globalSecondsLeft, quiz, showResults, submitQuiz]);

  // ── Cleanup on unmount ───────────────────────────────────────────────────
  useEffect(() => () => stopAllTimers(), [stopAllTimers]);

  // ── File change ──────────────────────────────────────────────────────────
  const handleFileChange = (e) => {
    if (e.target.files[0]) setFile(e.target.files[0]);
  };

  // ── Generate quiz ────────────────────────────────────────────────────────
  const generateQuiz = async () => {
    if (inputMode === 'upload' && !file) return toast.error('Please select a PDF file');
    if (inputMode === 'text' && !topic) return toast.error('Please enter a topic or paste text');

    setLoading(true);
    try {
      const token = await currentUser.getIdToken();
      const formData = new FormData();
      formData.append('title', 'Custom Quiz');
      if (contextText) formData.append('contextText', contextText);
      if (inputMode === 'upload') formData.append('file', file);
      else formData.append('text', topic);

      toast.loading('AI is crafting your quiz...', { id: 'quiz' });
      const res = await axios.post('http://localhost:5000/api/ai/quiz', formData, {
        headers: { 'Content-Type': 'multipart/form-data', Authorization: `Bearer ${token}` }
      });

      submitCalledRef.current = false;
      setQuiz(res.data.quiz);
      setCurrentQuestion(0);
      setSelectedAnswers({});
      setQuestionTimes({});
      setCurrentQSeconds(0);
      setShowResults(false);
      setPerformanceAnalysis('');

      // Start timers
      startQuestionTimer();
      if (timerMinutes && Number(timerMinutes) > 0) {
        startGlobalTimer(Number(timerMinutes) * 60);
      } else {
        setGlobalSecondsLeft(null);
      }

      toast.success('Quiz generated!', { id: 'quiz' });
    } catch (error) {
      console.error(error);
      toast.error('Failed to generate quiz', { id: 'quiz' });
    } finally {
      setLoading(false);
    }
  };

  // ── Select answer ─────────────────────────────────────────────────────────
  const handleSelectAnswer = (option) => {
    if (showResults) return;
    setSelectedAnswers(prev => ({ ...prev, [currentQuestion]: option }));
  };

  // ── Next question ─────────────────────────────────────────────────────────
  const nextQuestion = () => {
    // Save current question stopwatch time
    saveQuestionTime(currentQuestion, currentQSeconds);

    if (currentQuestion < quiz.length - 1) {
      setCurrentQuestion(q => q + 1);
      startQuestionTimer();
    } else {
      // Last question — submit
      submitQuiz(selectedAnswers, questionTimes, currentQuestion, currentQSeconds);
    }
  };

  // ── Score ─────────────────────────────────────────────────────────────────
  const calculateScore = () => {
    let score = 0;
    quiz.forEach((q, i) => { if (selectedAnswers[i] === q.correctAnswer) score++; });
    return score;
  };

  // ── Total time spent ──────────────────────────────────────────────────────
  const totalTimeSpent = Object.values(questionTimes).reduce((a, b) => a + b, 0);

  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-8 max-w-4xl mx-auto flex flex-col min-h-full">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-2">Quiz Generator</h1>
        <p className="text-slate-500">Create a quiz from a PDF, image, or any topic!</p>
      </div>

      {/* ── SETUP SCREEN ─────────────────────────────────────────────────── */}
      {!quiz ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass rounded-3xl p-8 max-w-2xl mx-auto w-full"
        >
          {/* Input Mode Selector */}
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl mb-8">
            {['upload', 'text'].map(mode => (
              <button
                key={mode}
                onClick={() => setInputMode(mode)}
                className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all ${
                  inputMode === mode
                    ? 'bg-white dark:bg-slate-700 shadow-sm text-green-600 dark:text-green-400'
                    : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                {mode === 'upload' ? 'Upload PDF' : 'Paste Text / Topic'}
              </button>
            ))}
          </div>

          {/* File / Text Input */}
          {inputMode === 'upload' ? (
            <div className="mb-6">
              <label className="block text-sm font-medium mb-2 text-slate-700 dark:text-slate-300">
                Upload Material (PDFs with images/handwriting supported)
              </label>
              <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-8 text-center hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                <input type="file" id="quiz-file-upload" accept=".pdf" className="hidden" onChange={handleFileChange} />
                <label htmlFor="quiz-file-upload" className="cursor-pointer flex flex-col items-center justify-center">
                  <div className="w-16 h-16 rounded-full bg-green-50 dark:bg-green-900/30 flex items-center justify-center text-green-500 mb-4">
                    <UploadCloud size={32} />
                  </div>
                  <p className="font-medium text-lg mb-1">{file ? file.name : 'Click to upload PDF'}</p>
                </label>
              </div>
            </div>
          ) : (
            <div className="mb-6">
              <label className="block text-sm font-medium mb-2 text-slate-700 dark:text-slate-300">
                Paste Material or Type Topic
              </label>
              <textarea
                className="w-full h-32 px-4 py-3 rounded-xl bg-white/50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 focus:ring-2 focus:ring-green-500 outline-none resize-none"
                placeholder="e.g., 'Photosynthesis process in biology' or paste your notes directly."
                value={topic}
                onChange={e => setTopic(e.target.value)}
              />
            </div>
          )}

          {/* Additional Instructions */}
          <div className="mb-6">
            <label className="block text-sm font-medium mb-2 text-slate-700 dark:text-slate-300">
              Additional Instructions (Optional)
            </label>
            <textarea
              className="w-full h-20 px-4 py-3 rounded-xl bg-white/50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 focus:ring-2 focus:ring-green-500 outline-none resize-none text-sm"
              placeholder="e.g., Only create questions from Unit 1, make them extremely difficult, focus on dates..."
              value={contextText}
              onChange={e => setContextText(e.target.value)}
            />
          </div>

          {/* ⏱ Timer Input */}
          <div className="mb-8">
            <label className="block text-sm font-medium mb-2 text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <AlarmClock size={16} className="text-green-500" />
              Quiz Timer (minutes) — leave blank for no time limit
            </label>
            <input
              type="number"
              min="1"
              max="180"
              placeholder="e.g., 10"
              value={timerMinutes}
              onChange={e => setTimerMinutes(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-white/50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 focus:ring-2 focus:ring-green-500 outline-none text-sm"
            />
          </div>

          <button
            onClick={generateQuiz}
            disabled={loading || (inputMode === 'upload' ? !file : !topic)}
            className="w-full py-4 bg-green-500 hover:bg-green-600 disabled:bg-green-400 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2 shadow-lg shadow-green-500/30"
          >
            {loading ? <Loader2 className="animate-spin" /> : <PlayCircle />}
            {loading ? 'Analyzing Material & Generating...' : 'Start Quiz'}
          </button>
        </motion.div>

      ) : (
        /* ── QUIZ / RESULTS SCREEN ────────────────────────────────────────── */
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass rounded-3xl p-8 max-w-3xl mx-auto w-full"
        >
          {!showResults ? (
            /* ── ACTIVE QUIZ ─────────────────────────────────────────────── */
            <div>
              {/* Header: progress + timers */}
              <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
                <span className="text-sm font-medium text-slate-500 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full">
                  Question {currentQuestion + 1} of {quiz.length}
                </span>

                <div className="flex items-center gap-3">
                  {/* Per-question stopwatch */}
                  <div className="flex items-center gap-1.5 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-3 py-1 rounded-full text-sm font-mono font-semibold">
                    <Timer size={14} />
                    {formatTime(currentQSeconds)}
                  </div>

                  {/* Global countdown */}
                  {globalSecondsLeft !== null && (
                    <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-mono font-semibold ${
                      globalSecondsLeft <= 30
                        ? 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 animate-pulse'
                        : 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400'
                    }`}>
                      <Clock size={14} />
                      {formatTime(globalSecondsLeft)}
                    </div>
                  )}
                </div>
              </div>

              {/* Progress bar */}
              <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 mb-8">
                <div
                  className="bg-green-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${((currentQuestion + 1) / quiz.length) * 100}%` }}
                />
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={currentQuestion}
                  initial={{ x: 20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: -20, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <h3 className="text-2xl font-bold mb-6 leading-relaxed">
                    {quiz[currentQuestion].question}
                  </h3>

                  <div className="space-y-3">
                    {quiz[currentQuestion].options.map((option, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleSelectAnswer(option)}
                        className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                          selectedAnswers[currentQuestion] === option
                            ? 'border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300'
                            : 'border-slate-200 dark:border-slate-700 hover:border-green-300 dark:hover:border-green-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </motion.div>
              </AnimatePresence>

              <div className="mt-8 flex justify-end">
                <button
                  onClick={nextQuestion}
                  disabled={!selectedAnswers[currentQuestion]}
                  className="px-6 py-3 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl font-medium transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  {currentQuestion === quiz.length - 1 ? 'Finish' : 'Next'}
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>

          ) : (
            /* ── RESULTS ─────────────────────────────────────────────────── */
            <div className="space-y-8">
              {/* Score Header */}
              <div className="text-center py-6 border-b border-slate-200 dark:border-slate-800">
                <div className="inline-flex w-24 h-24 rounded-full bg-yellow-100 dark:bg-yellow-900/30 text-yellow-500 items-center justify-center mb-6">
                  <Award size={48} />
                </div>
                <h2 className="text-3xl font-bold mb-2">Quiz Completed!</h2>
                <p className="text-xl text-slate-500">
                  You scored <span className="font-bold text-green-500">{calculateScore()}</span> out of {quiz.length}
                </p>
                <p className="text-sm text-slate-400 mt-1 flex items-center justify-center gap-1">
                  <Clock size={14} />
                  Total time: <span className="font-semibold text-slate-600 dark:text-slate-300 ml-1">{formatTime(totalTimeSpent)}</span>
                </p>
              </div>

              {/* AI Performance Analysis */}
              <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl p-6 border border-indigo-100 dark:border-indigo-900/50">
                <h3 className="text-lg font-bold flex items-center gap-2 mb-3 text-indigo-700 dark:text-indigo-400">
                  <Brain size={20} /> AI Performance Analysis
                </h3>
                {analyzing ? (
                  <div className="flex items-center gap-2 text-indigo-500">
                    <Loader2 size={16} className="animate-spin" />
                    <span className="text-sm font-medium">Analyzing your results...</span>
                  </div>
                ) : (
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed text-sm">{performanceAnalysis}</p>
                )}
              </div>

              {/* Question Breakdown */}
              <div className="space-y-6">
                <h3 className="text-xl font-bold">Detailed Breakdown</h3>
                {quiz.map((q, index) => {
                  const isCorrect = selectedAnswers[index] === q.correctAnswer;
                  const timeSpent = questionTimes[index] || 0;

                  return (
                    <div
                      key={index}
                      className={`p-6 rounded-2xl border-2 ${
                        isCorrect
                          ? 'border-green-200 dark:border-green-900/30 bg-green-50/50 dark:bg-green-900/10'
                          : 'border-red-200 dark:border-red-900/30 bg-red-50/50 dark:bg-red-900/10'
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div className="mt-1">
                          {isCorrect
                            ? <CheckCircle2 className="text-green-500" />
                            : <XCircle className="text-red-500" />}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                            <h4 className="font-bold text-lg">{index + 1}. {q.question}</h4>
                            {/* ⏱ Per-question time badge */}
                            <span className="flex items-center gap-1 text-xs font-mono font-semibold bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 px-2.5 py-1 rounded-full whitespace-nowrap">
                              <Timer size={11} />
                              {formatTime(timeSpent)}
                            </span>
                          </div>
                          <div className="space-y-2">
                            {q.options.map((opt, i) => {
                              let cls = 'p-3 rounded-xl border text-sm transition-colors ';
                              if (opt === q.correctAnswer)
                                cls += 'border-green-500 bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-200 font-medium';
                              else if (opt === selectedAnswers[index] && !isCorrect)
                                cls += 'border-red-500 bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-200 line-through opacity-70';
                              else
                                cls += 'border-slate-200 dark:border-slate-700 bg-white/50 dark:bg-slate-900/50 opacity-50';
                              return <div key={i} className={cls}>{opt}</div>;
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-center pt-6">
                <button
                  onClick={() => { stopAllTimers(); setQuiz(null); setTimerMinutes(''); }}
                  className="px-8 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl font-medium transition-colors"
                >
                  Generate Another Quiz
                </button>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
};

export default QuizGenerator;
