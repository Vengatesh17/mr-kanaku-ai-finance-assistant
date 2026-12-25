import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export default function IntroScreen() {
  const navigate = useNavigate();
  const [activeStep, setActiveStep] = useState(0);

  const steps = [
    {
      titlePart1: "Welcome to",
      titlePart2: "MR Kanaku",
      subtitle: "Manage your money smarter",
      description: "Track your income, expenses and build a better future."
    },
    {
      titlePart1: "Intelligent",
      titlePart2: "Wealth Insights",
      subtitle: "AI-driven market analytics",
      description: "Real-time portfolio intelligence tailored to your goals."
    },
    {
      titlePart1: "Encrypted &",
      titlePart2: "Secure Vault",
      subtitle: "Bank-grade telemetry",
      description: "Automated safeguards keeping your capital safe."
    }
  ];

  const handleNext = () => {
    if (activeStep < steps.length - 1) {
      setActiveStep(prev => prev + 1);
    } else {
      navigate('/login');
    }
  };

  const handleSkip = () => {
    navigate('/login');
  };

  const current = steps[activeStep];

  return (
    <div style={{
      minHeight: '100vh',
      width: '100%',
      backgroundColor: 'transparent',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      padding: '24px 16px',
      position: 'relative',
      boxSizing: 'border-box',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
    }}>
      {/* Mobile-Frame Centered Card */}
      <div style={{
        width: '100%',
        maxWidth: '390px',
        minHeight: '660px',
        backgroundColor: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: '40px',
        padding: '34px 26px 36px',
        position: 'relative',
        boxShadow: '0 25px 60px rgba(0, 0, 0, 0.95), 0 0 35px rgba(223, 167, 82, 0.05)',
        boxSizing: 'border-box',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between'
      }}>
        
        {/* Top Graphic: Multi-Arrow Financial Growth Illustration */}
        <div style={{
          width: '100%',
          height: '290px',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: '6px'
        }}>
          {/* Ambient Gold Glow */}
          <div style={{
            position: 'absolute',
            width: '240px',
            height: '240px',
            background: 'radial-gradient(circle, rgba(223, 167, 82, 0.16) 0%, transparent 70%)',
            filter: 'blur(28px)',
            pointerEvents: 'none'
          }} />

          {/* SVG Artwork: Upward Golden Arrows & Stepped Blocks */}
          <svg viewBox="0 0 320 300" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
            <defs>
              {/* Arrow body metallic gradient */}
              <linearGradient id="goldArrowBodyIntro" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F5D285" />
                <stop offset="40%" stopColor="#DFA752" />
                <stop offset="100%" stopColor="#8A601B" />
              </linearGradient>

              {/* Arrow Head gradient */}
              <linearGradient id="goldArrowHeadIntro" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FBE4A8" />
                <stop offset="50%" stopColor="#E2AC59" />
                <stop offset="100%" stopColor="#966B22" />
              </linearGradient>

              {/* Background Ribbon Gradient */}
              <linearGradient id="goldCurveGradIntro" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#DFA752" stopOpacity="0.05" />
                <stop offset="60%" stopColor="#DFA752" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#F5D285" stopOpacity="0.8" />
              </linearGradient>
            </defs>

            {/* Background Decorative Gold Arc Ribbons */}
            <path
              d="M -30 180 C 40 160, 110 90, 180 30"
              fill="none"
              stroke="url(#goldCurveGradIntro)"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M -40 230 C 50 200, 140 140, 220 70"
              fill="none"
              stroke="url(#goldCurveGradIntro)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              strokeOpacity="0.5"
            />
            <path
              d="M -50 140 C 20 120, 80 60, 140 20"
              fill="none"
              stroke="rgba(223, 167, 82, 0.2)"
              strokeWidth="2"
            />

            {/* Stepped Pedestal Base */}
            <path
              d="M 50 270 L 100 270 L 100 230 L 140 230 L 140 180 L 190 180 L 190 270 L 290 270"
              fill="none"
              stroke="#3D3019"
              strokeWidth="3"
            />

            {/* Arrow 1: Far Left (Small) */}
            <g transform="translate(75, 175)">
              <rect x="-10" y="24" width="20" height="70" rx="3" fill="url(#goldArrowBodyIntro)" />
              <polygon points="0,0 -22,26 22,26" fill="url(#goldArrowHeadIntro)" />
            </g>

            {/* Arrow 2: Middle-Left (Medium High) */}
            <g transform="translate(125, 110)">
              <rect x="-12" y="26" width="24" height="135" rx="4" fill="url(#goldArrowBodyIntro)" />
              <polygon points="0,0 -26,28 26,28" fill="url(#goldArrowHeadIntro)" />
            </g>

            {/* Arrow 3: Center Dominant (Taller with curved trajectory) */}
            <g transform="translate(175, 45)">
              <rect x="-14" y="28" width="28" height="200" rx="4" fill="url(#goldArrowBodyIntro)" />
              <polygon points="0,0 -30,30 30,30" fill="url(#goldArrowHeadIntro)" />
            </g>

            {/* Arrow 4: Right (Tallest Leading Arrow) */}
            <g transform="translate(235, 10)">
              <rect x="-15" y="30" width="30" height="235" rx="4" fill="url(#goldArrowBodyIntro)" />
              <polygon points="0,0 -32,32 32,32" fill="url(#goldArrowHeadIntro)" />
            </g>

            {/* Arrow 5: Far Right (Supportive) */}
            <g transform="translate(285, 130)">
              <rect x="-11" y="24" width="22" height="115" rx="3" fill="url(#goldArrowBodyIntro)" />
              <polygon points="0,0 -24,26 24,26" fill="url(#goldArrowHeadIntro)" />
            </g>
          </svg>
        </div>

        {/* Text Section */}
        <div style={{ marginTop: '14px', textAlign: 'left' }}>
          <h1 style={{
            fontSize: '30px',
            lineHeight: '1.2',
            fontWeight: '800',
            letterSpacing: '-0.02em',
            margin: '0 0 10px 0'
          }}>
            <span style={{ color: 'var(--text-primary)', display: 'block' }}>{current.titlePart1}</span>
            <span style={{ color: 'var(--gold-text)', display: 'block' }}>{current.titlePart2}</span>
          </h1>

          <h2 style={{
            fontSize: '15px',
            fontWeight: '600',
            color: '#E5E5EB',
            margin: '0 0 6px 0',
            fontFamily: 'inherit'
          }}>
            {current.subtitle}
          </h2>

          <p style={{
            fontSize: '13.5px',
            color: 'var(--text-secondary)',
            lineHeight: '1.5',
            margin: 0,
            maxWidth: '310px'
          }}>
            {current.description}
          </p>
        </div>

        {/* Bottom Bar: Skip, Dot Indicator & Next Button */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: '32px',
          paddingTop: '8px'
        }}>
          {/* Skip Button */}
          <button
            type="button"
            onClick={handleSkip}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary)',
              fontSize: '14px',
              fontWeight: '500',
              cursor: 'pointer',
              padding: '6px 4px',
              transition: 'color 0.2s'
            }}
            onMouseOver={(e) => e.currentTarget.style.color = 'var(--text-primary)'}
            onMouseOut={(e) => e.currentTarget.style.color = '#8E8E98'}
          >
            Skip
          </button>

          {/* Dots Indicator: 1 Gold Pill + 2 Dots */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {steps.map((_, idx) => (
              idx === activeStep ? (
                <div key={idx} style={{
                  width: '24px',
                  height: '6px',
                  borderRadius: '4px',
                  background: '#DFA752',
                  transition: 'all 0.3s ease'
                }} />
              ) : (
                <div 
                  key={idx} 
                  onClick={() => setActiveStep(idx)}
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: '#333340',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease'
                  }}
                />
              )
            ))}
          </div>

          {/* Next Button */}
          <button
            type="button"
            onClick={handleNext}
            style={{
              background: '#DFA752',
              color: 'var(--gold-btn-text)',
              border: 'none',
              borderRadius: '14px',
              height: '46px',
              padding: '0 22px',
              fontSize: '14px',
              fontWeight: '700',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              cursor: 'pointer',
              boxShadow: '0 4px 15px rgba(223, 167, 82, 0.35)',
              transition: 'background-color 0.2s, transform 0.15s'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.backgroundColor = '#EBB663';
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.backgroundColor = '#DFA752';
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            <span>Next</span>
            <ArrowRight size={17} strokeWidth={2.6} />
          </button>
        </div>

      </div>
    </div>
  );
}
