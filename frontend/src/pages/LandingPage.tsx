import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView, AnimatePresence } from 'framer-motion';
import {
  Bot, Zap, BookOpen, Activity, FileText, Shield,
  ChevronDown, ChevronRight, Check, Star,
  Github, Twitter, Linkedin, ArrowRight, Sparkles,
  Database, BarChart3, Play, Brain, Code2, MessageSquare,
  Menu, X,
} from 'lucide-react';

/* ─── Animation helpers ─── */
const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
};
const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};

function Section({ id, children, className = '' }: { id?: string; children: React.ReactNode; className?: string }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });
  return (
    <motion.section
      id={id}
      ref={ref}
      initial="hidden"
      animate={inView ? 'visible' : 'hidden'}
      variants={stagger}
      className={className}
    >
      {children}
    </motion.section>
  );
}

/* ─── Navbar ─── */
function Navbar() {
  const [open, setOpen] = useState(false);
  const links = [
    { label: 'Features', href: '#features' },
    { label: 'How It Works', href: '#workflow' },
    { label: 'Pricing', href: '#pricing' },
    { label: 'FAQ', href: '#faq' },
  ];
  const scrollTo = (id: string) => {
    document.querySelector(id)?.scrollIntoView({ behavior: 'smooth' });
    setOpen(false);
  };
  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-slate-950/80 backdrop-blur-xl border-b border-slate-800/60">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/25">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-slate-50 text-lg tracking-tight">ADS Team</span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-1">
          {links.map(l => (
            <button
              key={l.label}
              onClick={() => scrollTo(l.href)}
              className="px-4 py-2 text-sm text-slate-400 hover:text-slate-50 rounded-lg hover:bg-slate-800/60 transition-all"
            >
              {l.label}
            </button>
          ))}
        </nav>

        {/* CTA */}
        <div className="hidden md:flex items-center gap-3">
          <Link to="/login" className="text-sm text-slate-400 hover:text-slate-50 transition-colors px-3 py-2">
            Sign In
          </Link>
          <Link
            to="/register"
            className="px-4 py-2 text-sm font-medium text-white rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 transition-all shadow-lg shadow-violet-500/20"
          >
            Get Started Free
          </Link>
        </div>

        {/* Mobile hamburger */}
        <button onClick={() => setOpen(!open)} className="md:hidden p-2 text-slate-400 hover:text-slate-50">
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="md:hidden border-t border-slate-800 bg-slate-950"
          >
            <div className="px-6 py-4 space-y-1">
              {links.map(l => (
                <button
                  key={l.label}
                  onClick={() => scrollTo(l.href)}
                  className="block w-full text-left px-3 py-2 text-slate-300 hover:text-slate-50 hover:bg-slate-800/50 rounded-lg text-sm transition-colors"
                >
                  {l.label}
                </button>
              ))}
              <div className="pt-3 border-t border-slate-800 flex flex-col gap-2 mt-2">
                <Link to="/login" className="px-3 py-2 text-sm text-slate-400 hover:text-slate-50">Sign In</Link>
                <Link to="/register" className="px-4 py-2 text-sm font-medium text-white rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 text-center">
                  Get Started Free
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

/* ─── Hero ─── */
function Hero() {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-16">
      {/* Grid background */}
      <div className="absolute inset-0 bg-slate-950">
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `linear-gradient(rgba(139,92,246,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(139,92,246,0.5) 1px, transparent 1px)`,
            backgroundSize: '60px 60px',
          }}
        />
      </div>

      {/* Gradient orbs */}
      <motion.div
        className="absolute w-[600px] h-[600px] rounded-full opacity-10 blur-3xl"
        style={{ background: 'radial-gradient(circle, #7c3aed, transparent)', top: '10%', left: '-10%' }}
        animate={{ x: [0, 40, 0], y: [0, -30, 0] }}
        transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute w-[500px] h-[500px] rounded-full opacity-10 blur-3xl"
        style={{ background: 'radial-gradient(circle, #4f46e5, transparent)', bottom: '5%', right: '-5%' }}
        animate={{ x: [0, -40, 0], y: [0, 40, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute w-[300px] h-[300px] rounded-full opacity-8 blur-3xl"
        style={{ background: 'radial-gradient(circle, #0ea5e9, transparent)', top: '50%', right: '20%' }}
        animate={{ x: [0, 30, 0], y: [0, -20, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div className="relative z-10 max-w-5xl mx-auto px-6 text-center">
        {/* Badge */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-violet-500/30 bg-violet-500/10 text-violet-300 text-sm font-medium mb-8"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Powered by LangGraph + Groq AI
          <ChevronRight className="w-3.5 h-3.5" />
        </motion.div>

        {/* Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.7 }}
          className="text-5xl sm:text-6xl md:text-7xl font-bold text-slate-50 leading-[1.1] tracking-tight mb-6"
        >
          Your{' '}
          <span className="bg-gradient-to-r from-violet-400 via-purple-400 to-indigo-400 bg-clip-text text-transparent">
            AI-Powered
          </span>
          <br />
          Data Science Team
        </motion.h1>

        {/* Subheadline */}
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="text-lg sm:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed mb-10"
        >
          Six specialized AI agents that collaborate to analyze your data, build ML models,
          conduct research, validate results, and generate comprehensive reports — fully autonomously.
        </motion.p>

        {/* CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16"
        >
          <Link
            to="/register"
            className="group inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 transition-all shadow-2xl shadow-violet-500/25 hover:shadow-violet-500/40 hover:-translate-y-0.5"
          >
            Get Started Free
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </Link>
          <button className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl font-semibold text-slate-300 border border-slate-700 hover:border-slate-600 hover:text-slate-50 hover:bg-slate-800/50 transition-all">
            <Play className="w-4 h-4 fill-current" />
            Watch Demo
          </button>
        </motion.div>

        {/* Keyboard hint */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
          className="text-xs text-slate-600 mb-12"
        >
          Press{' '}
          <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-700 rounded text-slate-400 font-mono text-xs">⌘K</kbd>
          {' '}to search anything
        </motion.p>

        {/* Dashboard preview */}
        <motion.div
          initial={{ opacity: 0, y: 60, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.6, duration: 0.8, ease: 'easeOut' }}
          className="relative"
        >
          <div className="absolute inset-0 -m-4 bg-gradient-to-r from-violet-500/10 via-purple-500/5 to-indigo-500/10 rounded-2xl blur-xl" />
          <div className="relative rounded-2xl border border-slate-700/60 bg-slate-900 overflow-hidden shadow-2xl shadow-black/50">
            {/* Mock window bar */}
            <div className="flex items-center gap-2 px-4 py-3 bg-slate-800/60 border-b border-slate-700/60">
              <div className="w-3 h-3 rounded-full bg-red-500/60" />
              <div className="w-3 h-3 rounded-full bg-yellow-500/60" />
              <div className="w-3 h-3 rounded-full bg-green-500/60" />
              <div className="flex-1 flex justify-center">
                <div className="px-20 py-1 bg-slate-700/50 rounded text-xs text-slate-500 font-mono">
                  app.adsteam.ai/dashboard
                </div>
              </div>
            </div>
            {/* Mock dashboard content */}
            <div className="p-5 space-y-4">
              {/* Stats row */}
              <div className="grid grid-cols-4 gap-3">
                {[
                  { label: 'Total Projects', value: '24', color: 'from-violet-500/20 to-violet-500/5', text: 'text-violet-400' },
                  { label: 'Agent Runs', value: '142', color: 'from-blue-500/20 to-blue-500/5', text: 'text-blue-400' },
                  { label: 'Reports', value: '18', color: 'from-green-500/20 to-green-500/5', text: 'text-green-400' },
                  { label: 'Accuracy', value: '94.2%', color: 'from-amber-500/20 to-amber-500/5', text: 'text-amber-400' },
                ].map(s => (
                  <div key={s.label} className={`rounded-lg p-3 bg-gradient-to-br ${s.color} border border-slate-700/50`}>
                    <p className="text-xs text-slate-500 mb-1">{s.label}</p>
                    <p className={`text-xl font-bold ${s.text}`}>{s.value}</p>
                  </div>
                ))}
              </div>
              {/* Agent status row */}
              <div className="rounded-lg border border-slate-700/50 bg-slate-800/40 p-3">
                <p className="text-xs font-medium text-slate-400 mb-3">Agent Activity</p>
                <div className="space-y-2">
                  {[
                    { name: 'Planner Agent', status: 'Planning execution strategy...', active: true },
                    { name: 'Analyst Agent', status: 'EDA complete — 12 features detected', active: false },
                    { name: 'ML Engineer', status: 'XGBoost model training (87%)...', active: true },
                    { name: 'Reviewer', status: 'Waiting for model results', active: false },
                  ].map(a => (
                    <div key={a.name} className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${a.active ? 'bg-green-400 animate-pulse' : 'bg-slate-600'}`} />
                      <span className="text-xs text-slate-300 w-28 flex-shrink-0">{a.name}</span>
                      <span className="text-xs text-slate-500 truncate">{a.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          {/* Bottom fade */}
          <div className="absolute bottom-0 inset-x-0 h-20 bg-gradient-to-t from-slate-950 to-transparent" />
        </motion.div>
      </div>
    </section>
  );
}

/* ─── Trusted By ─── */
function TrustedBy() {
  const companies = ['TechCorp', 'DataFlow Inc', 'NeuralAI', 'CloudScale', 'QuantumLabs', 'DataMinds'];
  return (
    <Section className="py-16 border-y border-slate-800/60">
      <div className="max-w-5xl mx-auto px-6">
        <motion.p variants={fadeUp} className="text-center text-xs font-semibold text-slate-600 uppercase tracking-widest mb-8">
          Trusted by data teams at
        </motion.p>
        <motion.div variants={stagger} className="flex flex-wrap justify-center gap-x-12 gap-y-4">
          {companies.map(c => (
            <motion.span key={c} variants={fadeUp} className="text-slate-600 font-semibold text-sm tracking-wide hover:text-slate-400 transition-colors cursor-default">
              {c}
            </motion.span>
          ))}
        </motion.div>
      </div>
    </Section>
  );
}

/* ─── Features ─── */
function Features() {
  const features = [
    { icon: Bot, title: 'AI Agent Collaboration', desc: 'Six specialized agents work together: Planner, Analyst, ML Engineer, Researcher, Reviewer, and Report Writer — orchestrated by LangGraph.', color: 'from-violet-500/20 to-violet-500/5', iconColor: 'text-violet-400' },
    { icon: Zap, title: 'Automated ML Pipeline', desc: 'From EDA to model training to hyperparameter tuning — fully automated with XGBoost, scikit-learn, and more. Zero manual intervention.', color: 'from-blue-500/20 to-blue-500/5', iconColor: 'text-blue-400' },
    { icon: BookOpen, title: 'RAG-Powered Research', desc: 'Upload documents and let the Research Agent extract insights using FAISS vector search and Sentence Transformers. Your data stays private.', color: 'from-indigo-500/20 to-indigo-500/5', iconColor: 'text-indigo-400' },
    { icon: Activity, title: 'Real-time Monitoring', desc: 'Watch your AI team work in real-time with a live activity feed, agent status dashboard, and human-in-the-loop approval flows.', color: 'from-green-500/20 to-green-500/5', iconColor: 'text-green-400' },
    { icon: FileText, title: 'Smart Reports', desc: 'Auto-generated reports with interactive charts, statistical citations, and actionable recommendations. Export to Markdown, HTML, or PDF.', color: 'from-amber-500/20 to-amber-500/5', iconColor: 'text-amber-400' },
    { icon: Shield, title: 'Enterprise Security', desc: 'JWT authentication, role-based access control, workspace isolation, full audit logs, and SOC 2 compliant infrastructure.', color: 'from-red-500/20 to-red-500/5', iconColor: 'text-red-400' },
  ];

  return (
    <Section id="features" className="py-24">
      <div className="max-w-6xl mx-auto px-6">
        <div className="text-center mb-16">
          <motion.div variants={fadeUp} className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-300 text-xs font-medium mb-4">
            <Sparkles className="w-3 h-3" /> Platform Features
          </motion.div>
          <motion.h2 variants={fadeUp} className="text-4xl md:text-5xl font-bold text-slate-50 mb-4">
            Everything you need to{' '}
            <span className="bg-gradient-to-r from-violet-400 to-indigo-400 bg-clip-text text-transparent">automate</span>
            <br />your data science workflow
          </motion.h2>
          <motion.p variants={fadeUp} className="text-slate-400 text-lg max-w-2xl mx-auto">
            One platform for your entire ML lifecycle — from raw data to production-ready insights.
          </motion.p>
        </div>

        <motion.div variants={stagger} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map(f => {
            const Icon = f.icon;
            return (
              <motion.div
                key={f.title}
                variants={fadeUp}
                whileHover={{ y: -4, transition: { duration: 0.2 } }}
                className={`group relative rounded-xl border border-slate-700/60 bg-gradient-to-br ${f.color} p-6 hover:border-slate-600 transition-all cursor-default`}
              >
                <div className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity" style={{ boxShadow: 'inset 0 0 30px rgba(139,92,246,0.05)' }} />
                <div className={`w-10 h-10 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-center mb-4 ${f.iconColor}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-slate-50 mb-2">{f.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{f.desc}</p>
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </Section>
  );
}

/* ─── Workflow ─── */
function Workflow() {
  const steps = [
    { icon: Database, title: 'Upload Your Data', desc: 'Drop your CSV, XLSX, or connect to a database. Our platform handles cleaning, validation, and schema detection automatically.', color: 'bg-violet-500' },
    { icon: Brain, title: 'AI Planner Creates Strategy', desc: 'The Planner agent analyzes your data and business context, then creates a step-by-step execution plan tailored to your goals.', color: 'bg-blue-500' },
    { icon: Bot, title: 'Agents Collaborate', desc: 'The Analyst, ML Engineer, and Researcher agents work in parallel — each specializing in their domain with shared context.', color: 'bg-indigo-500' },
    { icon: Code2, title: 'Reviewer Validates', desc: 'Statistical validation, bias detection, feature importance analysis, and model explainability checks before finalizing.', color: 'bg-purple-500' },
    { icon: FileText, title: 'Report Generated', desc: 'A comprehensive, beautiful report with charts, findings, model metrics, and actionable recommendations is generated instantly.', color: 'bg-green-500' },
  ];

  return (
    <Section id="workflow" className="py-24 bg-slate-900/30">
      <div className="max-w-4xl mx-auto px-6">
        <div className="text-center mb-16">
          <motion.div variants={fadeUp} className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs font-medium mb-4">
            <Activity className="w-3 h-3" /> How It Works
          </motion.div>
          <motion.h2 variants={fadeUp} className="text-4xl font-bold text-slate-50 mb-4">
            From raw data to insights in{' '}
            <span className="bg-gradient-to-r from-blue-400 to-violet-400 bg-clip-text text-transparent">minutes</span>
          </motion.h2>
          <motion.p variants={fadeUp} className="text-slate-400 text-lg">
            No more weeks of manual work. Let the AI team handle it.
          </motion.p>
        </div>

        <div className="relative">
          {/* Vertical line */}
          <div className="absolute left-6 top-0 bottom-0 w-px bg-gradient-to-b from-violet-500/50 via-blue-500/30 to-transparent" />

          <motion.div variants={stagger} className="space-y-8">
            {steps.map((s, i) => {
              const Icon = s.icon;
              return (
                <motion.div key={s.title} variants={fadeUp} className="flex gap-6 group">
                  <div className="relative flex-shrink-0">
                    <div className={`w-12 h-12 rounded-xl ${s.color} flex items-center justify-center shadow-lg z-10 relative`}>
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                  </div>
                  <div className="flex-1 pb-8">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-xs font-bold text-slate-600 uppercase tracking-widest">Step {i + 1}</span>
                    </div>
                    <h3 className="text-lg font-semibold text-slate-50 mb-2">{s.title}</h3>
                    <p className="text-slate-400 leading-relaxed">{s.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </div>
    </Section>
  );
}

/* ─── Testimonials ─── */
function Testimonials() {
  const items = [
    { quote: 'This platform reduced our data analysis time from weeks to hours. The AI agents are remarkably intelligent and the collaboration between them feels almost human.', name: 'Dr. Sarah Chen', role: 'Head of Data Science', company: 'TechCorp', initials: 'SC', color: 'from-violet-500 to-purple-500' },
    { quote: 'The automated ML pipeline is a game-changer. We went from raw customer data to a production-ready churn model in under 2 hours. Unbelievable.', name: 'Marcus Johnson', role: 'ML Engineer', company: 'DataFlow Inc', initials: 'MJ', color: 'from-blue-500 to-indigo-500' },
    { quote: 'The RAG-powered research agent found correlations in our documents that our team had completely missed for months. The ROI is immediate.', name: 'Priya Patel', role: 'Research Director', company: 'NeuralAI', initials: 'PP', color: 'from-green-500 to-teal-500' },
  ];

  return (
    <Section className="py-24">
      <div className="max-w-6xl mx-auto px-6">
        <div className="text-center mb-16">
          <motion.h2 variants={fadeUp} className="text-4xl font-bold text-slate-50 mb-4">
            Loved by data teams worldwide
          </motion.h2>
          <motion.p variants={fadeUp} className="text-slate-400 text-lg">
            Don't take our word for it — hear from people who use it daily.
          </motion.p>
        </div>
        <motion.div variants={stagger} className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {items.map(t => (
            <motion.div
              key={t.name}
              variants={fadeUp}
              whileHover={{ y: -4 }}
              className="relative p-6 rounded-xl border border-slate-700/60 bg-slate-900/60 hover:border-slate-600 transition-all"
            >
              {/* Quote mark */}
              <div className="text-5xl text-slate-700 font-serif leading-none mb-4">"</div>
              <p className="text-slate-300 leading-relaxed mb-6 text-sm">{t.quote}</p>
              {/* Stars */}
              <div className="flex gap-1 mb-4">
                {[...Array(5)].map((_, i) => <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />)}
              </div>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${t.color} flex items-center justify-center text-xs font-bold text-white`}>
                  {t.initials}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-50">{t.name}</p>
                  <p className="text-xs text-slate-500">{t.role} · {t.company}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </Section>
  );
}

/* ─── Pricing ─── */
function Pricing() {
  const tiers = [
    {
      name: 'Starter',
      price: 'Free',
      sub: 'Perfect for individuals',
      features: ['1 workspace', '3 projects', '100 agent runs / month', '5 GB storage', 'Community support', 'Basic reports'],
      cta: 'Get Started',
      popular: false,
      highlight: 'border-slate-700/60',
    },
    {
      name: 'Pro',
      price: '$49',
      sub: 'per month',
      features: ['5 workspaces', 'Unlimited projects', '1,000 agent runs / month', '50 GB storage', 'Priority support', 'Advanced reports', 'Custom integrations', 'API access'],
      cta: 'Start Free Trial',
      popular: true,
      highlight: 'border-violet-500/50',
    },
    {
      name: 'Enterprise',
      price: 'Custom',
      sub: 'contact us',
      features: ['Unlimited workspaces', 'Unlimited everything', 'Unlimited agent runs', 'Dedicated support', 'SSO / SAML', 'On-premise deployment', 'SLA guarantee', 'Custom AI models'],
      cta: 'Contact Sales',
      popular: false,
      highlight: 'border-slate-700/60',
    },
  ];

  return (
    <Section id="pricing" className="py-24 bg-slate-900/30">
      <div className="max-w-5xl mx-auto px-6">
        <div className="text-center mb-16">
          <motion.div variants={fadeUp} className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-green-500/10 border border-green-500/20 text-green-300 text-xs font-medium mb-4">
            <Check className="w-3 h-3" /> Transparent Pricing
          </motion.div>
          <motion.h2 variants={fadeUp} className="text-4xl font-bold text-slate-50 mb-4">
            Simple, honest pricing
          </motion.h2>
          <motion.p variants={fadeUp} className="text-slate-400 text-lg">
            Start free. Scale when you need to.
          </motion.p>
        </div>

        <motion.div variants={stagger} className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {tiers.map(t => (
            <motion.div
              key={t.name}
              variants={fadeUp}
              className={`relative rounded-xl border ${t.highlight} bg-slate-900 p-6 flex flex-col ${t.popular ? 'ring-1 ring-violet-500/30 shadow-2xl shadow-violet-500/10' : ''}`}
            >
              {t.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="px-3 py-1 text-xs font-bold bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-full">
                    MOST POPULAR
                  </span>
                </div>
              )}
              <div className="mb-6">
                <p className="font-semibold text-slate-50 mb-1">{t.name}</p>
                <div className="flex items-end gap-1">
                  <span className="text-3xl font-bold text-slate-50">{t.price}</span>
                  {t.sub && <span className="text-slate-500 text-sm mb-1">/{t.sub}</span>}
                </div>
              </div>
              <ul className="space-y-3 flex-1 mb-8">
                {t.features.map(f => (
                  <li key={f} className="flex items-center gap-2.5 text-sm text-slate-300">
                    <Check className="w-4 h-4 text-violet-400 flex-shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                to="/register"
                className={`block text-center py-2.5 rounded-lg font-medium text-sm transition-all ${
                  t.popular
                    ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white hover:from-violet-500 hover:to-indigo-500 shadow-lg shadow-violet-500/20'
                    : 'border border-slate-600 text-slate-300 hover:bg-slate-800 hover:text-slate-50'
                }`}
              >
                {t.cta}
              </Link>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </Section>
  );
}

/* ─── FAQ ─── */
function FAQ() {
  const [open, setOpen] = useState<number | null>(null);
  const items = [
    { q: 'What AI models power the platform?', a: 'We use Groq API for ultra-fast LLM inference (Llama 3, Mixtral), combined with specialized ML libraries like scikit-learn and XGBoost for model training. All inference happens server-side — your data never leaves your workspace.' },
    { q: 'Is my data secure and private?', a: 'Absolutely. All data is encrypted at rest and in transit (AES-256, TLS 1.3). Workspaces are fully isolated. We never train on your data or share it with third parties. SOC 2 Type II compliance in progress.' },
    { q: 'Can I use my own ML models?', a: 'Yes! Enterprise plans support custom model integration, BYOM (Bring Your Own Model), and fine-tuning workflows. You can also override any agent\'s default model through the project configuration.' },
    { q: 'How does the agent collaboration work?', a: 'Our platform uses LangGraph to orchestrate AI agents as a directed acyclic graph. Each agent has a specialized system prompt and toolset. They communicate through a shared state object, with the Planner directing the overall workflow and the Reviewer acting as a quality gate before report generation.' },
    { q: 'What file formats are supported?', a: 'For datasets: CSV, XLSX, Parquet, JSON, and SQL connections. For documents: PDF, DOCX, TXT, MD, and HTML. More formats including database connectors (PostgreSQL, BigQuery, Snowflake) are coming in Q3 2025.' },
  ];

  return (
    <Section id="faq" className="py-24">
      <div className="max-w-3xl mx-auto px-6">
        <div className="text-center mb-12">
          <motion.h2 variants={fadeUp} className="text-4xl font-bold text-slate-50 mb-4">
            Frequently asked questions
          </motion.h2>
          <motion.p variants={fadeUp} className="text-slate-400">
            Got questions? We've got answers. Reach out to support if you need more.
          </motion.p>
        </div>
        <motion.div variants={stagger} className="space-y-3">
          {items.map((item, i) => (
            <motion.div key={i} variants={fadeUp} className="border border-slate-700/60 rounded-xl overflow-hidden">
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-slate-800/30 transition-colors"
              >
                <span className="font-medium text-slate-50 text-sm">{item.q}</span>
                <motion.div animate={{ rotate: open === i ? 180 : 0 }} transition={{ duration: 0.2 }}>
                  <ChevronDown className="w-4 h-4 text-slate-500 flex-shrink-0" />
                </motion.div>
              </button>
              <AnimatePresence>
                {open === i && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: 'auto' }}
                    exit={{ height: 0 }}
                    className="overflow-hidden"
                  >
                    <p className="px-6 pb-5 text-sm text-slate-400 leading-relaxed border-t border-slate-800 pt-4">
                      {item.a}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </Section>
  );
}

/* ─── CTA ─── */
function CTA() {
  return (
    <Section className="py-24">
      <div className="max-w-4xl mx-auto px-6 text-center">
        <motion.div
          variants={fadeUp}
          className="relative rounded-2xl border border-violet-500/20 bg-gradient-to-br from-violet-500/10 via-slate-900 to-indigo-500/10 p-12 overflow-hidden"
        >
          {/* Background orb */}
          <div className="absolute inset-0 bg-gradient-to-r from-violet-600/5 to-indigo-600/5" />
          <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-violet-500/10 blur-3xl" />
          <div className="relative z-10">
            <motion.div variants={fadeUp} className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-violet-500/30">
              <Sparkles className="w-7 h-7 text-white" />
            </motion.div>
            <motion.h2 variants={fadeUp} className="text-4xl font-bold text-slate-50 mb-4">
              Ready to automate your<br />
              <span className="bg-gradient-to-r from-violet-400 to-indigo-400 bg-clip-text text-transparent">data science workflow?</span>
            </motion.h2>
            <motion.p variants={fadeUp} className="text-slate-400 text-lg mb-8 max-w-xl mx-auto">
              Join thousands of data teams that use AI to go from raw data to insights 10x faster.
            </motion.p>
            <motion.div variants={fadeUp} className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/register"
                className="group inline-flex items-center gap-2 px-8 py-3.5 rounded-xl font-semibold text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 transition-all shadow-2xl shadow-violet-500/25 hover:shadow-violet-500/40"
              >
                Start Free Trial
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </motion.div>
            <motion.p variants={fadeUp} className="text-xs text-slate-600 mt-4">
              No credit card required · Free forever on Starter plan
            </motion.p>
          </div>
        </motion.div>
      </div>
    </Section>
  );
}

/* ─── Footer ─── */
function Footer() {
  const cols = [
    { title: 'Product', links: ['Features', 'Pricing', 'Integrations', 'Changelog', 'Roadmap'] },
    { title: 'Resources', links: ['Documentation', 'API Reference', 'Blog', 'Community', 'Status'] },
    { title: 'Company', links: ['About', 'Careers', 'Contact', 'Press', 'Partners'] },
    { title: 'Legal', links: ['Privacy Policy', 'Terms of Service', 'Security', 'Cookie Policy'] },
  ];
  return (
    <footer className="border-t border-slate-800/60 bg-slate-950">
      <div className="max-w-6xl mx-auto px-6 py-16">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-12">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center">
                <Zap className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="font-bold text-slate-50">ADS Team</span>
            </div>
            <p className="text-sm text-slate-500 leading-relaxed mb-4">
              The AI-powered data science platform for modern teams.
            </p>
            <div className="flex gap-3">
              {[Github, Twitter, Linkedin].map((Icon, i) => (
                <button key={i} className="w-8 h-8 rounded-lg border border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-300 hover:border-slate-600 transition-colors">
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>
          {/* Link columns */}
          {cols.map(col => (
            <div key={col.title}>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-4">{col.title}</p>
              <ul className="space-y-3">
                {col.links.map(l => (
                  <li key={l}>
                    <a href="#" className="text-sm text-slate-500 hover:text-slate-300 transition-colors">{l}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-slate-800/60 pt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-slate-600">© 2025 Autonomous Data Science Team. All rights reserved.</p>
          <p className="text-xs text-slate-600">Built with ❤️ using LangGraph, Groq, and FastAPI</p>
        </div>
      </div>
    </footer>
  );
}

/* ─── Main export ─── */
export function LandingPage() {
  return (
    <div className="bg-slate-950 min-h-screen">
      <Navbar />
      <Hero />
      <TrustedBy />
      <Features />
      <Workflow />
      <Testimonials />
      <Pricing />
      <FAQ />
      <CTA />
      <Footer />
    </div>
  );
}

export default LandingPage;
