import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lock, Globe, ShieldCheck, ShieldAlert, AlertTriangle,
  CheckCircle, XCircle, Eye, EyeOff, Zap, RefreshCw, Copy
} from 'lucide-react';

// ─── Password Strength Helpers ───────────────────────────────────────────────
function analyzePassword(pwd) {
  if (!pwd) return null;

  const checks = {
    length: pwd.length >= 12,
    upper: /[A-Z]/.test(pwd),
    lower: /[a-z]/.test(pwd),
    number: /[0-9]/.test(pwd),
    special: /[^A-Za-z0-9]/.test(pwd),
    noCommon: !['password','123456','qwerty','abc123','letmein','admin','welcome'].includes(pwd.toLowerCase()),
  };

  const score = Object.values(checks).filter(Boolean).length;
  const charsetSize =
    (/[A-Z]/.test(pwd) ? 26 : 0) +
    (/[a-z]/.test(pwd) ? 26 : 0) +
    (/[0-9]/.test(pwd) ? 10 : 0) +
    (/[^A-Za-z0-9]/.test(pwd) ? 32 : 0) || 26;
  const entropy = Math.round(pwd.length * Math.log2(charsetSize));

  let strength, color, crackTime;
  if (score <= 2) { strength = 'Very Weak'; color = '#ff4d4d'; crackTime = 'Instantly'; }
  else if (score === 3) { strength = 'Weak'; color = '#ff944d'; crackTime = 'Minutes'; }
  else if (score === 4) { strength = 'Moderate'; color = '#ffd700'; crackTime = 'Days'; }
  else if (score === 5) { strength = 'Strong'; color = '#00f0ff'; crackTime = 'Years'; }
  else { strength = 'Very Strong'; color = '#00ff88'; crackTime = 'Centuries'; }

  const suggestions = [];
  if (!checks.length) suggestions.push('Use at least 12 characters');
  if (!checks.upper) suggestions.push('Add uppercase letters (A-Z)');
  if (!checks.lower) suggestions.push('Add lowercase letters (a-z)');
  if (!checks.number) suggestions.push('Add numbers (0-9)');
  if (!checks.special) suggestions.push('Add special characters (!@#$%)');
  if (!checks.noCommon) suggestions.push('Avoid common passwords');

  return { score, entropy, strength, color, crackTime, checks, suggestions, percent: Math.round((score / 6) * 100) };
}

function generatePassword() {
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const nums = '0123456789';
  const special = '!@#$%^&*()_+-=[]{}|;:,.<>?';
  const all = upper + lower + nums + special;
  let pwd = [
    upper[Math.floor(Math.random() * upper.length)],
    lower[Math.floor(Math.random() * lower.length)],
    nums[Math.floor(Math.random() * nums.length)],
    special[Math.floor(Math.random() * special.length)],
  ];
  for (let i = 4; i < 16; i++) pwd.push(all[Math.floor(Math.random() * all.length)]);
  return pwd.sort(() => Math.random() - 0.5).join('');
}

// ─── URL/IP Threat Helpers ────────────────────────────────────────────────────
const SUSPICIOUS_TLDS = ['.tk','.ml','.ga','.cf','.gq','.xyz','.top','.club','.work','.click'];
const PHISHING_KEYWORDS = ['login','verify','account','update','secure','banking','paypal','amazon','apple','microsoft','confirm','password','credential'];
const MALWARE_PATTERNS = ['bit.ly','tinyurl','exe','download','free-','hack','crack','keygen','nulled','warez'];
const KNOWN_SAFE = ['google.com','github.com','microsoft.com','apple.com','amazon.com','wikipedia.org','youtube.com','linkedin.com'];

function analyzeUrl(input) {
  if (!input.trim()) return null;
  const raw = input.trim().toLowerCase();

  let domain = raw.replace(/^https?:\/\//,'').split('/')[0].split('?')[0];
  const isIP = /^\d{1,3}(\.\d{1,3}){3}$/.test(domain);
  const isPrivateIP = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(domain);

  const findings = [];
  let riskScore = 0;

  const isSafe = KNOWN_SAFE.some(s => domain.includes(s));
  if (isSafe) {
    return { domain, riskScore: 0, level: 'Safe', color: '#00ff88', findings: [{ type: 'info', msg: 'Domain is in known-safe whitelist.' }], isIP };
  }

  if (isIP) {
    riskScore += 20;
    findings.push({ type: 'warn', msg: 'URL uses a raw IP address — legitimate sites rarely do this.' });
    if (isPrivateIP) { riskScore += 10; findings.push({ type: 'warn', msg: 'Private/internal IP address detected.' }); }
  }

  const suspTLD = SUSPICIOUS_TLDS.find(t => domain.endsWith(t));
  if (suspTLD) { riskScore += 30; findings.push({ type: 'danger', msg: `Suspicious TLD detected: "${suspTLD}" — commonly used in phishing.` }); }

  const phishHits = PHISHING_KEYWORDS.filter(k => raw.includes(k));
  if (phishHits.length) {
    riskScore += phishHits.length * 10;
    findings.push({ type: 'danger', msg: `Phishing keywords found: ${phishHits.join(', ')}` });
  }

  const malHits = MALWARE_PATTERNS.filter(k => raw.includes(k));
  if (malHits.length) {
    riskScore += malHits.length * 15;
    findings.push({ type: 'danger', msg: `Malware/suspicious patterns found: ${malHits.join(', ')}` });
  }

  const subdomainCount = domain.split('.').length - 2;
  if (subdomainCount > 2) { riskScore += 15; findings.push({ type: 'warn', msg: `Excessive subdomains (${subdomainCount}) — possible domain spoofing.` }); }

  if (raw.length > 100) { riskScore += 10; findings.push({ type: 'warn', msg: 'Unusually long URL — may be obfuscating destination.' }); }

  if (!input.trim().startsWith('https')) { riskScore += 10; findings.push({ type: 'warn', msg: 'No HTTPS — data may not be encrypted in transit.' }); }

  if (findings.length === 0) findings.push({ type: 'info', msg: 'No obvious threat patterns detected.' });

  riskScore = Math.min(riskScore, 100);
  let level, color;
  if (riskScore >= 60) { level = 'High Risk'; color = '#ff4d4d'; }
  else if (riskScore >= 30) { level = 'Moderate Risk'; color = '#ffd700'; }
  else { level = 'Low Risk'; color = '#00ff88'; }

  return { domain, riskScore, level, color, findings, isIP };
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function GaugeArc({ percent, color }) {
  const r = 54, cx = 64, cy = 64;
  const circ = Math.PI * r;
  const dash = (percent / 100) * circ;
  return (
    <svg width="128" height="80" viewBox="0 0 128 80">
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" strokeLinecap="round" />
      <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round"
        strokeDasharray={`${dash} ${circ}`} style={{ transition: 'stroke-dasharray 0.8s ease, stroke 0.4s' }} />
    </svg>
  );
}

function CheckRow({ label, passed }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      {passed
        ? <CheckCircle className="w-4 h-4 text-cyber-green flex-shrink-0" />
        : <XCircle className="w-4 h-4 text-cyber-red flex-shrink-0" />}
      <span className={passed ? 'text-gray-300' : 'text-gray-500'}>{label}</span>
    </div>
  );
}

function FindingRow({ type, msg }) {
  const colors = {
    danger: 'text-cyber-red border-cyber-red/30 bg-cyber-red/5',
    warn: 'text-cyber-yellow border-cyber-yellow/30 bg-cyber-yellow/5',
    info: 'text-cyber-green border-cyber-green/30 bg-cyber-green/5'
  };
  const icons = {
    danger: <ShieldAlert className="w-4 h-4 flex-shrink-0" />,
    warn: <AlertTriangle className="w-4 h-4 flex-shrink-0" />,
    info: <CheckCircle className="w-4 h-4 flex-shrink-0" />
  };
  return (
    <div className={`flex items-start gap-2 text-sm border rounded-lg px-3 py-2 ${colors[type]}`}>
      {icons[type]}<span>{msg}</span>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function ThreatScanner() {
  const [tab, setTab] = useState('password');
  const [pwd, setPwd] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [copied, setCopied] = useState(false);
  const pwdResult = analyzePassword(pwd);

  const [urlInput, setUrlInput] = useState('');
  const [urlResult, setUrlResult] = useState(null);
  const [scanning, setScanning] = useState(false);

  const handleGenerate = () => setPwd(generatePassword());

  const handleCopy = () => {
    navigator.clipboard.writeText(pwd);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleScan = () => {
    if (!urlInput.trim()) return;
    setScanning(true);
    setUrlResult(null);
    setTimeout(() => {
      setUrlResult(analyzeUrl(urlInput));
      setScanning(false);
    }, 1400);
  };

  return (
    <div className="max-w-4xl mx-auto">
      <header className="mb-8">
        <h1 className="text-3xl font-bold font-mono text-glow">Threat Scanner</h1>
        <p className="text-gray-400 mt-1">Analyze password strength and scan URLs/IPs for phishing, malware &amp; spoofing threats.</p>
      </header>

      {/* Tab Switcher */}
      <div className="flex gap-2 mb-8 glass-card p-1 rounded-xl w-fit">
        {[
          { id: 'password', label: 'Password Analyzer', icon: Lock },
          { id: 'url', label: 'URL / IP Scanner', icon: Globe },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium text-sm transition-all ${
              tab === id
                ? 'bg-cyber-blue text-cyber-dark shadow-[0_0_12px_rgba(0,240,255,0.4)]'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4" />{label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* PASSWORD TAB */}
        {tab === 'password' && (
          <motion.div key="pwd" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}>
            <div className="glass-card p-7 rounded-xl mb-6">
              <label className="block text-sm font-mono text-gray-400 mb-2 uppercase tracking-wider">Enter Password to Analyze</label>
              <div className="relative flex gap-3">
                <div className="relative flex-1">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    value={pwd}
                    onChange={e => setPwd(e.target.value)}
                    placeholder="Type or generate a password…"
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 pr-12 text-white placeholder-gray-600 font-mono focus:outline-none focus:border-cyber-blue transition-colors"
                  />
                  <button onClick={() => setShowPwd(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white transition-colors">
                    {showPwd ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                <button onClick={handleGenerate}
                  className="px-4 py-3 rounded-lg bg-cyber-blue/10 border border-cyber-blue/30 text-cyber-blue hover:bg-cyber-blue/20 transition-colors flex items-center gap-2 text-sm font-medium">
                  <RefreshCw className="w-4 h-4" /> Generate
                </button>
                {pwd && (
                  <button onClick={handleCopy}
                    className="px-4 py-3 rounded-lg bg-white/5 border border-white/10 text-gray-400 hover:text-white transition-colors flex items-center gap-2 text-sm">
                    <Copy className="w-4 h-4" />{copied ? 'Copied!' : 'Copy'}
                  </button>
                )}
              </div>
            </div>

            <AnimatePresence>
              {pwdResult && (
                <motion.div key="pwdresult" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-6">

                  <div className="glass-card p-6 rounded-xl flex flex-col items-center">
                    <h3 className="text-sm font-mono text-gray-400 uppercase tracking-wider mb-3">Strength Meter</h3>
                    <div className="relative">
                      <GaugeArc percent={pwdResult.percent} color={pwdResult.color} />
                      <div className="absolute bottom-0 left-0 right-0 text-center">
                        <span className="text-xl font-bold font-mono" style={{ color: pwdResult.color }}>{pwdResult.strength}</span>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 w-full text-center">
                      <div className="bg-black/30 rounded-lg p-3">
                        <p className="text-xs text-gray-500 font-mono mb-1">ENTROPY</p>
                        <p className="text-lg font-bold" style={{ color: pwdResult.color }}>{pwdResult.entropy} <span className="text-xs text-gray-500">bits</span></p>
                      </div>
                      <div className="bg-black/30 rounded-lg p-3">
                        <p className="text-xs text-gray-500 font-mono mb-1">CRACK TIME</p>
                        <p className="text-lg font-bold" style={{ color: pwdResult.color }}>{pwdResult.crackTime}</p>
                      </div>
                    </div>
                    <div className="w-full mt-4">
                      <div className="h-2 bg-black/40 rounded-full overflow-hidden">
                        <motion.div className="h-full rounded-full" style={{ backgroundColor: pwdResult.color }}
                          initial={{ width: 0 }} animate={{ width: `${pwdResult.percent}%` }} transition={{ duration: 0.7 }} />
                      </div>
                      <div className="flex justify-between text-xs text-gray-600 mt-1">
                        <span>Weak</span><span>Strong</span>
                      </div>
                    </div>
                  </div>

                  <div className="glass-card p-6 rounded-xl">
                    <h3 className="text-sm font-mono text-gray-400 uppercase tracking-wider mb-4">Security Checklist</h3>
                    <div className="space-y-2.5 mb-5">
                      <CheckRow label="At least 12 characters" passed={pwdResult.checks.length} />
                      <CheckRow label="Uppercase letters (A-Z)" passed={pwdResult.checks.upper} />
                      <CheckRow label="Lowercase letters (a-z)" passed={pwdResult.checks.lower} />
                      <CheckRow label="Numbers (0-9)" passed={pwdResult.checks.number} />
                      <CheckRow label="Special characters (!@#$%)" passed={pwdResult.checks.special} />
                      <CheckRow label="Not a common password" passed={pwdResult.checks.noCommon} />
                    </div>
                    {pwdResult.suggestions.length > 0 && (
                      <div className="border-t border-white/5 pt-4">
                        <p className="text-xs font-mono text-cyber-yellow uppercase tracking-wider mb-2 flex items-center gap-1">
                          <Zap className="w-3 h-3" /> Recommendations
                        </p>
                        <ul className="space-y-1">
                          {pwdResult.suggestions.map((s, i) => (
                            <li key={i} className="text-xs text-gray-400 flex items-center gap-2">
                              <span className="w-1 h-1 rounded-full bg-cyber-yellow flex-shrink-0" />{s}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* URL TAB */}
        {tab === 'url' && (
          <motion.div key="url" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }}>
            <div className="glass-card p-7 rounded-xl mb-6">
              <label className="block text-sm font-mono text-gray-400 mb-2 uppercase tracking-wider">Enter URL or IP Address</label>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={urlInput}
                  onChange={e => { setUrlInput(e.target.value); setUrlResult(null); }}
                  onKeyDown={e => e.key === 'Enter' && handleScan()}
                  placeholder="e.g. http://suspicious-login.tk/verify or 192.168.1.1"
                  className="flex-1 bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white placeholder-gray-600 font-mono text-sm focus:outline-none focus:border-cyber-blue transition-colors"
                />
                <button onClick={handleScan} disabled={!urlInput.trim() || scanning}
                  className="px-6 py-3 rounded-lg bg-cyber-blue text-cyber-dark font-bold hover:bg-white transition-colors disabled:opacity-50 flex items-center gap-2 shadow-[0_0_15px_rgba(0,240,255,0.3)] text-sm">
                  {scanning
                    ? <><div className="w-4 h-4 border-2 border-cyber-dark border-t-transparent rounded-full animate-spin" />Scanning…</>
                    : <><ShieldCheck className="w-4 h-4" />Scan Threat</>}
                </button>
              </div>
              <p className="text-xs text-gray-600 mt-2">* Analysis is heuristic-based and does not make live DNS/WHOIS calls.</p>
            </div>

            <AnimatePresence>
              {urlResult && (
                <motion.div key="urlresult" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-6">

                  <div className="glass-card p-6 rounded-xl flex flex-col items-center">
                    <h3 className="text-sm font-mono text-gray-400 uppercase tracking-wider mb-3">Risk Score</h3>
                    <div className="relative">
                      <GaugeArc percent={urlResult.riskScore} color={urlResult.color} />
                      <div className="absolute bottom-0 left-0 right-0 text-center">
                        <span className="text-2xl font-bold font-mono" style={{ color: urlResult.color }}>{urlResult.riskScore}</span>
                      </div>
                    </div>
                    <span className="mt-3 px-4 py-1.5 rounded-full border text-sm font-bold font-mono"
                      style={{ color: urlResult.color, borderColor: urlResult.color + '55', backgroundColor: urlResult.color + '11' }}>
                      {urlResult.level}
                    </span>
                    <div className="mt-4 w-full bg-black/30 rounded-lg p-3 text-center">
                      <p className="text-xs text-gray-500 font-mono mb-1">TARGET DOMAIN</p>
                      <p className="text-sm font-mono text-white break-all">{urlResult.domain}</p>
                      {urlResult.isIP && <span className="text-xs text-cyber-yellow mt-1 inline-block">Raw IP Address</span>}
                    </div>
                    <div className="w-full mt-4">
                      <div className="h-2 bg-black/40 rounded-full overflow-hidden">
                        <motion.div className="h-full rounded-full" style={{ backgroundColor: urlResult.color }}
                          initial={{ width: 0 }} animate={{ width: `${urlResult.riskScore}%` }} transition={{ duration: 0.8 }} />
                      </div>
                      <div className="flex justify-between text-xs text-gray-600 mt-1">
                        <span>Safe (0)</span><span>Danger (100)</span>
                      </div>
                    </div>
                  </div>

                  <div className="glass-card p-6 rounded-xl">
                    <h3 className="text-sm font-mono text-gray-400 uppercase tracking-wider mb-4">Threat Intelligence Report</h3>
                    <div className="space-y-3">
                      {urlResult.findings.map((f, i) => (
                        <motion.div key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.08 }}>
                          <FindingRow type={f.type} msg={f.msg} />
                        </motion.div>
                      ))}
                    </div>
                    <div className="mt-5 border-t border-white/5 pt-4">
                      <p className="text-xs font-mono text-gray-500 uppercase tracking-wider mb-2">Quick Tips</p>
                      <ul className="space-y-1 text-xs text-gray-500">
                        <li>• Always verify HTTPS before entering credentials</li>
                        <li>• Avoid URLs with excessive subdomains or IP addresses</li>
                        <li>• Check for lookalike domains (paypa1.com vs paypal.com)</li>
                      </ul>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
