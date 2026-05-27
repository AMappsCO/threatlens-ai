import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ShieldAlert, AlertTriangle, Activity, CheckCircle } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

export default function Dashboard() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('tl_token');
    fetch('http://localhost:8000/api/dashboard/stats', {
      headers: { 'Authorization': `Bearer ${token}` },
    })
      .then(res => {
        if (!res.ok) throw new Error('Failed to fetch stats');
        return res.json();
      })
      .then(setStats)
      .catch(() => {
        // Fallback to zeros if backend is unreachable
        setStats({
          cards: { total_threats: 0, active_incidents: 0, high_risk: 0, recent_alerts: 0 },
          trends: [
            { name: "Mon", threats: 0 }, { name: "Tue", threats: 0 },
            { name: "Wed", threats: 0 }, { name: "Thu", threats: 0 },
            { name: "Fri", threats: 0 }, { name: "Sat", threats: 0 },
            { name: "Sun", threats: 0 }
          ],
          categories: [{ name: "No Data", value: 0 }]
        });
      });
  }, []);

  const COLORS = ['#ff003c', '#fcee0a', '#00f0ff'];

  if (!stats) return <div className="text-cyber-blue font-mono animate-pulse">Loading dashboard...</div>;

  return (
    <div className="space-y-6">
      <header className="mb-8">
        <h1 className="text-3xl font-bold font-mono text-glow">SOC Dashboard</h1>
        <p className="text-gray-400">Real-time threat intelligence overview.</p>
      </header>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { title: "Total Threats", value: stats.cards.total_threats, icon: ShieldAlert, color: "text-cyber-blue", bg: "bg-cyber-blue/10" },
          { title: "Active Incidents", value: stats.cards.active_incidents, icon: Activity, color: "text-cyber-red", bg: "bg-cyber-red/10" },
          { title: "High Risk", value: stats.cards.high_risk, icon: AlertTriangle, color: "text-cyber-yellow", bg: "bg-cyber-yellow/10" },
          { title: "Recent Alerts", value: stats.cards.recent_alerts, icon: CheckCircle, color: "text-cyber-green", bg: "bg-cyber-green/10" },
        ].map((card, i) => (
          <motion.div 
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="glass-card p-6 rounded-xl flex items-center justify-between"
          >
            <div>
              <p className="text-gray-400 text-sm font-medium">{card.title}</p>
              <h3 className="text-3xl font-bold mt-1">{card.value}</h3>
            </div>
            <div className={`p-3 rounded-lg ${card.bg}`}>
              <card.icon className={`w-6 h-6 ${card.color}`} />
            </div>
          </motion.div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8">
        <motion.div 
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
          className="glass-card p-6 rounded-xl lg:col-span-2"
        >
          <h3 className="text-lg font-bold mb-4 font-mono text-cyber-blue">Threat Trends</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                <XAxis dataKey="name" stroke="#a1a1aa" />
                <YAxis stroke="#a1a1aa" />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#13131f', border: '1px solid rgba(0,240,255,0.2)' }}
                  itemStyle={{ color: '#00f0ff' }}
                />
                <Line type="monotone" dataKey="threats" stroke="#00f0ff" strokeWidth={2} dot={{ fill: '#00f0ff' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}
          className="glass-card p-6 rounded-xl"
        >
          <h3 className="text-lg font-bold mb-4 font-mono text-cyber-blue">Attack Categories</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.categories}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {stats.categories.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#13131f', border: '1px solid rgba(0,240,255,0.2)' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center gap-4 mt-2 text-sm text-gray-400">
            {stats.categories.map((cat, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i] }}></div>
                {cat.name}
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
