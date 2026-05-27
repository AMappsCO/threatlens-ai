import { useState, useRef } from 'react';
import { Upload, FileText, AlertTriangle, CheckCircle, ShieldAlert, X } from 'lucide-react';
import { motion } from 'framer-motion';

export default function LogAnalyzer() {
  const [file, setFile] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [results, setResults] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setResults(null);
    }
  };

  const handleAnalyze = async () => {
    if (!file) return;
    setIsAnalyzing(true);
    setResults(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const token = localStorage.getItem('tl_token');
      const response = await fetch('http://localhost:8000/api/upload_log', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.detail || 'Analysis failed');
      }

      const data = await response.json();
      setResults(data);
    } catch (error) {
      console.error('Log analysis error:', error);
      setResults([{
        threat_type: 'Analysis Error',
        severity: 'Yellow',
        description: `Failed to analyze log: ${error.message}`,
        mitigation: 'Ensure you are logged in and the backend server is running.'
      }]);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getSeverityColor = (severity) => {
    switch(severity) {
      case 'Red': return 'text-cyber-red border-cyber-red bg-cyber-red/10';
      case 'Yellow': return 'text-cyber-yellow border-cyber-yellow bg-cyber-yellow/10';
      default: return 'text-cyber-green border-cyber-green bg-cyber-green/10';
    }
  };

  const getSeverityIcon = (severity) => {
    switch(severity) {
      case 'Red': return <ShieldAlert className="w-5 h-5" />;
      case 'Yellow': return <AlertTriangle className="w-5 h-5" />;
      default: return <CheckCircle className="w-5 h-5" />;
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <header className="mb-8">
        <h1 className="text-3xl font-bold font-mono text-glow">Log Analyzer Engine</h1>
        <p className="text-gray-400">Upload server logs or incident reports for AI-powered threat detection.</p>
      </header>

      <div className="glass-card p-8 rounded-xl mb-8">
        <div 
          className="border-2 border-dashed border-white/20 rounded-xl p-10 text-center hover:border-cyber-blue/50 transition-colors cursor-pointer bg-black/20"
          onClick={() => fileInputRef.current?.click()}
        >
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            className="hidden" 
            accept=".txt,.csv,.json,.log"
          />
          
          {!file ? (
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 rounded-full bg-cyber-blue/10 flex items-center justify-center mb-4">
                <Upload className="w-8 h-8 text-cyber-blue" />
              </div>
              <h3 className="text-xl font-bold mb-2">Upload Log File</h3>
              <p className="text-gray-400 text-sm">Drag and drop or click to browse (.txt, .csv, .json)</p>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <FileText className="w-12 h-12 text-cyber-blue mb-4" />
              <h3 className="text-lg font-bold text-cyber-blue">{file.name}</h3>
              <p className="text-gray-400 text-sm mb-4">{(file.size / 1024).toFixed(2)} KB</p>
              <button 
                onClick={(e) => { e.stopPropagation(); setFile(null); setResults(null); }}
                className="flex items-center gap-1 text-xs text-cyber-red hover:underline"
              >
                <X className="w-3 h-3" /> Remove File
              </button>
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end">
          <button 
            onClick={handleAnalyze}
            disabled={!file || isAnalyzing}
            className="px-6 py-3 rounded-lg bg-cyber-blue text-cyber-dark font-bold hover:bg-white transition-colors disabled:opacity-50 flex items-center gap-2 shadow-[0_0_15px_rgba(0,240,255,0.3)]"
          >
            {isAnalyzing ? (
              <>
                <div className="w-4 h-4 rounded-full border-2 border-cyber-dark border-t-transparent animate-spin"></div>
                Analyzing Vectors...
              </>
            ) : (
              'Run AI Analysis'
            )}
          </button>
        </div>
      </div>

      {results && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          <h3 className="text-xl font-bold font-mono border-b border-white/10 pb-2 mb-4">Analysis Report</h3>
          
          {results.map((alert, idx) => (
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.1 }}
              key={idx} 
              className={`border p-5 rounded-xl ${getSeverityColor(alert.severity)}`}
            >
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                  {getSeverityIcon(alert.severity)}
                  <h4 className="font-bold text-lg">{alert.threat_type}</h4>
                </div>
                <span className="px-3 py-1 rounded-full bg-black/30 text-xs font-mono uppercase tracking-wider">
                  {alert.severity} Risk
                </span>
              </div>
              
              <div className="mt-4 space-y-3 bg-black/20 p-4 rounded-lg">
                <div>
                  <span className="text-xs uppercase tracking-wider opacity-70 font-mono">Description</span>
                  <p className="text-sm mt-1">{alert.description}</p>
                </div>
                <div>
                  <span className="text-xs uppercase tracking-wider opacity-70 font-mono">AI Mitigation Plan</span>
                  <p className="text-sm mt-1 font-medium">{alert.mitigation}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}
