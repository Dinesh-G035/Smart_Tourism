import React from 'react';
import { 
  Compass, 
  ShieldAlert, 
  Cpu, 
  Users, 
  Layers, 
  CheckCircle2, 
  AlertTriangle, 
  Sparkles,
  Radio,
  FileText
} from 'lucide-react';

const About = () => {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      {/* Title & Vision */}
      <div className="text-center space-y-4 max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Final Year Project Overview</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight">
          AI-Based Smart Tourism Management System
        </h1>
        <p className="text-lg text-slate-600 font-medium">
          For Crowd Prediction and Tourist Safety
        </p>
      </div>

      {/* Problem Statement Card */}
      <div className="bg-rose-50/70 border border-rose-200 rounded-3xl p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-rose-500 text-white">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">The Core Tourism Problem</h2>
            <p className="text-xs text-rose-700 font-medium">Overcrowding, Bottlenecks & Lack of Tourist Safety Information</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm text-slate-700">
          <div className="p-4 rounded-xl bg-white/80 border border-rose-100 space-y-2">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              <span>Severe Overcrowding</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Unmanaged visitor surges during festivals and weekends cause stampede hazards, lengthy temple queues, and severe traffic congestion in Tamil Nadu.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white/80 border border-rose-100 space-y-2">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              <span>Lack of Real-Time Data</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Tourists currently lack advance visibility into real-time crowd density, causing frustrating delays and inefficient travel itineraries.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white/80 border border-rose-100 space-y-2">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              <span>Safety Response Gaps</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Remote waterfalls, coastal stretches, and trekking trails lack automated SOS distress dispatch and geo-hazard warnings.
            </p>
          </div>
        </div>
      </div>

      {/* Proposed Solution & Objectives */}
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-slate-900">Proposed Solution & Key Objectives</h2>
        <p className="text-slate-600 leading-relaxed">
          The proposed system delivers an intelligent digital ecosystem combining MERN web technologies with AI crowd prediction, ESP32 IoT visitor telemetry, and emergency safety workflows.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              1
            </div>
            <h3 className="text-lg font-bold text-slate-900">MERN Web Platform (Review 0 - 30%)</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Complete destination discovery portal, administrative CRUD operations, tourist favorites bookmarking, secure JWT authentication, and responsive dashboards.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              2
            </div>
            <h3 className="text-lg font-bold text-slate-900">AI Crowd Forecasting (Review 1)</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Python machine learning engine analyzing temporal events, historical tourism volume, and seasonal patterns to predict crowd density levels.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
              3
            </div>
            <h3 className="text-lg font-bold text-slate-900">IoT Gate Counter Subsystem (Review 2)</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              ESP32 microcontrollers with bidirectional IR beam-break sensors installed at entrance/exit gates for live visitor headcount streaming.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
              4
            </div>
            <h3 className="text-lg font-bold text-slate-900">Tourist Safety & Smart Recommendations (Review 3-4)</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Automated SOS emergency alert system, surge detection notifications, and alternative less-crowded destination recommendations.
            </p>
          </div>
        </div>
      </div>

      {/* Target Users */}
      <div className="bg-slate-900 text-white rounded-3xl p-8 sm:p-10 space-y-6">
        <h2 className="text-2xl font-bold">Target User Stakeholders</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
          <div className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-2">
            <Users className="w-6 h-6 text-brand-400" />
            <h4 className="font-bold text-white text-base">Tourists & Travelers</h4>
            <p className="text-slate-300 text-xs">
              Explore cultural and scenic destinations, track favorites, and receive crowd insights to plan safer and smoother visits.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-2">
            <ShieldAlert className="w-6 h-6 text-amber-400" />
            <h4 className="font-bold text-white text-base">Tourism Administrators</h4>
            <p className="text-slate-300 text-xs">
              Manage destination listings, oversee visitor statistics, and maintain platform security and user records.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-slate-800/80 border border-slate-700 space-y-2">
            <Radio className="w-6 h-6 text-cyan-400" />
            <h4 className="font-bold text-white text-base">Safety & Crowd Managers</h4>
            <p className="text-slate-300 text-xs">
              Monitor real-time sensor streams and receive automated surge warning triggers during major events and festivals.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default About;
