import { Link, useNavigate } from 'react-router-dom';
import { Shield, Lock, Cpu, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';

export default function LandingPage() {
  const navigate = useNavigate();
  const isLoggedIn = !!localStorage.getItem('tl_token');

  const handleLaunch = () => {
    navigate(isLoggedIn ? '/dashboard' : '/login');
  };

  return (
    <div className="min-h-screen bg-cyber-dark relative overflow-hidden flex flex-col">
      {/* Background FX */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-cyber-blue/20 blur-[120px] rounded-full"></div>
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-cyber-purple/20 blur-[120px] rounded-full"></div>
      
      <nav className="p-6 relative z-10 flex justify-between items-center max-w-7xl mx-auto w-full">
        <div className="flex items-center gap-3">
          <Shield className="w-8 h-8 text-cyber-blue" />
          <h1 className="text-2xl font-bold font-mono text-glow">ThreatLens<span className="text-cyber-blue">AI</span></h1>
        </div>
        <button
          onClick={handleLaunch}
          className="px-6 py-2 rounded-md bg-cyber-blue/10 border border-cyber-blue/50 text-cyber-blue hover:bg-cyber-blue hover:text-cyber-dark transition-all duration-300 font-semibold shadow-[0_0_15px_rgba(0,240,255,0.3)] hover:shadow-[0_0_25px_rgba(0,240,255,0.6)]"
        >
          {isLoggedIn ? 'Launch Platform' : 'Sign In'}
        </button>
      </nav>

      <main className="flex-1 flex flex-col justify-center items-center relative z-10 px-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-center max-w-4xl"
        >
          <div className="inline-block mb-4 px-4 py-1 rounded-full bg-cyber-blue/10 border border-cyber-blue/30 text-cyber-blue text-sm font-mono">
            Next-Gen RAG Architecture
          </div>
          <h2 className="text-5xl md:text-7xl font-bold mb-6 tracking-tight">
            Intelligent <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyber-blue to-cyber-purple">Cyber Defense</span>
          </h2>
          <p className="text-gray-400 text-lg md:text-xl mb-10 max-w-2xl mx-auto">
            Harness the power of AI to analyze threats, query your security knowledge base in natural language, and automate incident response with our advanced RAG pipeline.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={handleLaunch}
              className="flex items-center gap-2 px-8 py-4 rounded-md bg-cyber-blue text-cyber-dark font-bold hover:bg-white transition-colors duration-300 w-full sm:w-auto justify-center"
            >
              {isLoggedIn ? 'Access SOC Dashboard' : 'Get Started'} <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5, duration: 1 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-20 max-w-5xl mx-auto w-full"
        >
          {[
            { icon: Lock, title: 'RAG Knowledge Base', desc: 'Query OWASP, CVEs, and local docs in real-time.' },
            { icon: Cpu, title: 'AI Log Analysis', desc: 'Detect anomalies and classify threats automatically.' },
            { icon: Shield, title: 'Proactive Mitigation', desc: 'Get beginner-friendly explanations and fixes.' }
          ].map((feature, i) => (
            <div key={i} className="glass-card p-6 rounded-xl hover:-translate-y-2 transition-transform duration-300">
              <feature.icon className="w-10 h-10 text-cyber-blue mb-4" />
              <h3 className="text-xl font-bold mb-2">{feature.title}</h3>
              <p className="text-gray-400">{feature.desc}</p>
            </div>
          ))}
        </motion.div>
      </main>
    </div>
  );
}
