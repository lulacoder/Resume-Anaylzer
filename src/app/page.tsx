import Link from 'next/link';
import { ArrowRight, Check, FileText, MessageCircle, Sparkles } from 'lucide-react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

const steps = [
  { number: '01', title: 'Upload your resume', description: 'Add a PDF and the role you are applying for.' },
  { number: '02', title: 'Understand the match', description: 'See your strengths, missing skills, and specific ways to improve.' },
  { number: '03', title: 'Make your next edit', description: 'Rewrite sections and talk through your feedback with the AI coach.' },
];

export default async function LandingPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect('/dashboard');

  return (
    <div className="landing-editorial">
      <section className="landing-hero">
        <div className="landing-hero-copy">
          <p className="landing-kicker"><span /> A clearer way forward</p>
          <h1>Make your next application <em>your best one.</em></h1>
          <p className="landing-intro">Get thoughtful feedback on your resume, tailored to the job you want. Know what works, what is missing, and where to start.</p>
          <div className="landing-actions">
            <Link href="/auth/signup" className="landing-button">Analyze your resume <ArrowRight size={18} /></Link>
            <a href="#how-it-works" className="landing-text-link">See how it works <span aria-hidden="true">↓</span></a>
          </div>
          <div className="landing-note"><FileText size={17} /> Upload a PDF and compare it with a job description</div>
        </div>
        <div className="landing-preview" aria-label="Example resume analysis preview">
          <div className="preview-topline"><span>THE RESUME REVIEW</span><span>EXAMPLE REPORT / 01</span></div>
          <div className="preview-heading"><div><span className="preview-overline">YOUR ANALYSIS</span><h2>Product Designer</h2><p>Resume review for your next opportunity</p></div><div className="preview-score"><strong>78<span>%</span></strong><small>MATCH</small></div></div>
          <div className="preview-rule" />
          <div className="preview-columns"><div><h3>Your strengths</h3><p><span className="preview-check"><Check size={13} /></span><span><b>Relevant experience</b><br />Your work aligns with the role.</span></p><p><span className="preview-check"><Check size={13} /></span><span><b>Strong design skills</b><br />Key skills are represented.</span></p></div><div><h3>Room to grow</h3><p><span className="preview-number">1</span><span><b>Show your impact</b><br />Add measurable outcomes.</span></p><p><span className="preview-number">2</span><span><b>Tailor your summary</b><br />Connect it to the role.</span></p></div></div>
          <div className="preview-footer"><span><Sparkles size={15} /> Thoughtful feedback, made actionable</span><span>01 / 03</span></div>
        </div>
      </section>
      <section className="landing-steps" id="how-it-works">
        <div className="landing-steps-heading"><p className="landing-kicker">A simple process</p><h2>Good work deserves<br /><em>to be seen.</em></h2><p>From first draft to a stronger application, take it one step at a time.</p></div>
        <div className="landing-step-list">{steps.map(step => <article key={step.number}><span>{step.number}</span><div><h3>{step.title}</h3><p>{step.description}</p></div><ArrowRight size={18} aria-hidden="true" /></article>)}</div>
      </section>
      <section className="landing-end"><div><p className="landing-kicker">Ready when you are</p><h2>A little clarity goes a long way.</h2><p>Start with the resume you have. We will help you find the next step.</p></div><Link href="/auth/signup" className="landing-button landing-button-light">Get started <ArrowRight size={18} /></Link></section>
      <footer className="landing-footer"><span>Resume Analyzer</span><span>Feedback for your next opportunity.</span><Link href="/terms">Terms</Link><Link href="/auth/login"><MessageCircle size={15} /> Sign in</Link></footer>
    </div>
  );
}
