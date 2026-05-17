const express = require('express');
const router = express.Router();
const multer = require('multer');
const fs = require('fs').promises;
const path = require('path');
const os = require('os');
const { db, admin } = require('../config/firebase');
const { 
  uploadFileToGemini, 
  generateSummary, 
  generateQuiz, 
  generateFlashcards, 
  chatWithBot,
  analyzeQuizPerformance
} = require('../services/gemini.service');

// Configure Multer for disk storage (temporary before uploading to Gemini)
const upload = multer({ dest: os.tmpdir() });

// Middleware to verify Firebase ID Token
const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: No token provided' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await admin.auth().verifyIdToken(token);
    req.user = decodedToken;
    next();
  } catch (error) {
    console.error('Auth error:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

// Route: Generate Summary (Accepts PDF file + contextText)
router.post('/ai/summarize', verifyToken, upload.single('file'), async (req, res) => {
  try {
    const { contextText, filename } = req.body;
    let fileUri = null;
    let mimeType = null;

    if (!req.file) {
      return res.status(400).json({ error: 'File is required for summarization' });
    }

    // Upload to Gemini
    mimeType = req.file.mimetype;
    fileUri = await uploadFileToGemini(req.file.path, mimeType);

    // Generate Summary
    const summary = await generateSummary(fileUri, mimeType, contextText);

    // Save summary to Firestore
    const summaryRef = await db.collection('summaries').add({
      userId: req.user.uid,
      filename: filename || req.file.originalname || 'Untitled Notes',
      summary: summary,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    // Cleanup temp file
    await fs.unlink(req.file.path).catch(console.error);

    res.json({ id: summaryRef.id, summary });
  } catch (error) {
    console.error('Summarize error:', error);
    res.status(500).json({ error: 'Failed to generate summary' });
  }
});

// Route: Generate Quiz (Accepts PDF file + contextText OR just text + contextText)
router.post('/ai/quiz', verifyToken, upload.single('file'), async (req, res) => {
  try {
    const { text, contextText, title } = req.body;
    let fileUri = null;
    let mimeType = null;

    if (req.file) {
      mimeType = req.file.mimetype;
      fileUri = await uploadFileToGemini(req.file.path, mimeType);
      // Cleanup temp file immediately after upload to Gemini
      await fs.unlink(req.file.path).catch(console.error);
    } else if (!text) {
      return res.status(400).json({ error: 'Either file or text is required' });
    }

    const quiz = await generateQuiz(text, fileUri, mimeType, contextText);

    // Save quiz to Firestore
    const quizRef = await db.collection('quizzes').add({
      userId: req.user.uid,
      title: title || (req.file ? req.file.originalname : 'Generated Quiz'),
      questions: quiz,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({ id: quizRef.id, quiz });
  } catch (error) {
    console.error('Quiz error:', error);
    res.status(500).json({ error: 'Failed to generate quiz' });
  }
});

// Route: Generate Flashcards (text based for now, could be upgraded like Quiz)
router.post('/ai/flashcards', verifyToken, async (req, res) => {
  try {
    const { text, title } = req.body;
    if (!text) return res.status(400).json({ error: 'Text is required' });

    const flashcards = await generateFlashcards(text);

    const flashcardsRef = await db.collection('flashcards').add({
      userId: req.user.uid,
      title: title || 'Generated Flashcards',
      cards: flashcards,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    res.json({ id: flashcardsRef.id, flashcards });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate flashcards' });
  }
});

// Route: Chatbot
router.post('/ai/chat', verifyToken, async (req, res) => {
  try {
    const { message, history, contextText } = req.body;
    if (!message) return res.status(400).json({ error: 'Message is required' });

    const response = await chatWithBot(history, message, contextText);

    res.json({ response });
  } catch (error) {
    res.status(500).json({ error: 'Failed to chat with AI' });
  }
});

// Route: Analyze Quiz
router.post('/ai/quiz-analysis', verifyToken, async (req, res) => {
  try {
    const { quiz, selectedAnswers } = req.body;
    if (!quiz || !selectedAnswers) return res.status(400).json({ error: 'Quiz data and answers required' });

    const analysis = await analyzeQuizPerformance(quiz, selectedAnswers);

    res.json({ analysis });
  } catch (error) {
    res.status(500).json({ error: 'Failed to analyze quiz' });
  }
});

// Route: Dashboard Stats + Recent Activity
router.get('/dashboard/stats', verifyToken, async (req, res) => {
  try {
    const userId = req.user.uid;

    const [summariesSnapshot, quizzesSnapshot, flashcardsSnapshot] = await Promise.all([
      db.collection('summaries').where('userId', '==', userId).orderBy('createdAt', 'desc').limit(5).get(),
      db.collection('quizzes').where('userId', '==', userId).orderBy('createdAt', 'desc').limit(5).get(),
      db.collection('flashcards').where('userId', '==', userId).orderBy('createdAt', 'desc').limit(5).get()
    ]);

    // Merge all activities into a unified list
    const activities = [];

    summariesSnapshot.forEach(doc => {
      const d = doc.data();
      activities.push({
        id: doc.id,
        type: 'note',
        title: d.filename || 'Untitled Notes',
        createdAt: d.createdAt ? d.createdAt.toMillis() : 0
      });
    });

    quizzesSnapshot.forEach(doc => {
      const d = doc.data();
      activities.push({
        id: doc.id,
        type: 'quiz',
        title: d.title || 'Generated Quiz',
        createdAt: d.createdAt ? d.createdAt.toMillis() : 0
      });
    });

    flashcardsSnapshot.forEach(doc => {
      const d = doc.data();
      activities.push({
        id: doc.id,
        type: 'flashcard',
        title: d.title || 'Generated Flashcards',
        createdAt: d.createdAt ? d.createdAt.toMillis() : 0
      });
    });

    // Sort by most recent first, take top 6
    activities.sort((a, b) => b.createdAt - a.createdAt);
    const recentActivity = activities.slice(0, 6);

    // Get total counts (without limit) separately
    const [totalNotes, totalQuizzes, totalFlashcards] = await Promise.all([
      db.collection('summaries').where('userId', '==', userId).count().get(),
      db.collection('quizzes').where('userId', '==', userId).count().get(),
      db.collection('flashcards').where('userId', '==', userId).count().get()
    ]);

    res.json({
      notes: totalNotes.data().count,
      quizzes: totalQuizzes.data().count,
      flashcards: totalFlashcards.data().count,
      recentActivity
    });
  } catch (error) {
    console.error('Stats error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
});

module.exports = router;
