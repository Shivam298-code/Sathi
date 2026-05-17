import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { motion } from 'framer-motion';
import { UploadCloud, FileText, Loader2, Copy, Download } from 'lucide-react';

const NotesManager = () => {
  const { currentUser } = useAuth();
  const [file, setFile] = useState(null);
  const [contextText, setContextText] = useState('');
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState('');

  const handleFileChange = (e) => {
    if (e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleUploadAndSummarize = async () => {
    if (!file) return toast.error('Please select a PDF file first');
    
    setLoading(true);
    try {
      const token = await currentUser.getIdToken();
      const formData = new FormData();
      formData.append('file', file);
      if (contextText) formData.append('contextText', contextText);

      toast.loading('AI is reading your document and generating a summary...', { id: 'upload' });
      
      const summaryRes = await axios.post('http://localhost:5000/api/ai/summarize', formData, {
        headers: { 
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${token}` 
        }
      });

      setSummary(summaryRes.data.summary);
      toast.success('Summary generated successfully!', { id: 'upload' });
      
    } catch (error) {
      console.error(error);
      toast.error('Failed to process file', { id: 'upload' });
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(summary);
    toast.success('Copied to clipboard');
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Notes Manager</h1>
        <p className="text-slate-500 mt-2">Upload your PDF notes and let AI summarize them for you. It can even read images and handwriting!</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Upload Section */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass rounded-3xl p-8"
        >
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
            <UploadCloud className="text-indigo-500" />
            Upload Document
          </h2>
          
          <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-8 text-center hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors mb-6">
            <input 
              type="file" 
              id="file-upload" 
              accept=".pdf" 
              className="hidden" 
              onChange={handleFileChange}
            />
            <label htmlFor="file-upload" className="cursor-pointer flex flex-col items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-500 mb-4">
                <FileText size={32} />
              </div>
              <p className="font-medium text-lg mb-1">{file ? file.name : 'Click to upload PDF'}</p>
              <p className="text-sm text-slate-500">Max file size 20MB</p>
            </label>
          </div>

          <div className="mb-6">
            <label className="block text-sm font-medium mb-2">Additional Instructions (Optional)</label>
            <textarea
              className="w-full h-24 px-4 py-3 rounded-xl bg-white/50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
              placeholder="e.g., Only summarize Chapter 2, focus on definitions, make it extremely short..."
              value={contextText}
              onChange={(e) => setContextText(e.target.value)}
            ></textarea>
          </div>

          <button
            onClick={handleUploadAndSummarize}
            disabled={!file || loading}
            className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/30"
          >
            {loading ? <Loader2 className="animate-spin" /> : <UploadCloud />}
            {loading ? 'Processing...' : 'Summarize Notes'}
          </button>
        </motion.div>

        {/* Summary Output Section */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="glass rounded-3xl p-8 flex flex-col"
        >
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold">AI Summary</h2>
            {summary && (
              <div className="flex gap-2">
                <button onClick={copyToClipboard} className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors" title="Copy text">
                  <Copy size={18} />
                </button>
                <button className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors" title="Download as text">
                  <Download size={18} />
                </button>
              </div>
            )}
          </div>
          
          <div className="flex-1 bg-white/50 dark:bg-slate-900/50 rounded-2xl p-6 overflow-y-auto border border-slate-200 dark:border-slate-800 min-h-[300px]">
            {summary ? (
              <div className="prose dark:prose-invert max-w-none">
                {summary.split('\n').map((line, i) => (
                  <p key={i} className="mb-2">{line}</p>
                ))}
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-400">
                <FileText size={48} className="mb-4 opacity-50" />
                <p>Your generated summary will appear here</p>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default NotesManager;
