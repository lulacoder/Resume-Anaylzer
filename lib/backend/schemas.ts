import { z } from 'zod';

// Enhanced analysis result schema with detailed structure
export const EnhancedAnalysisSchema = z.object({
  // Overall assessment
  overall_score: z.number().min(0).max(100),
  summary: z.string(),

  // Detailed scoring breakdown
  detailed_scores: z.object({
    skills_match: z.number().min(0).max(100),
    experience_relevance: z.number().min(0).max(100),
    education_fit: z.number().min(0).max(100),
    keyword_optimization: z.number().min(0).max(100),
  }),

  // Skills analysis
  present_skills: z.array(z.object({
    name: z.string(),
    category: z.enum(['technical', 'soft', 'industry', 'language', 'certification']).catch('technical'),
    proficiency: z.enum(['beginner', 'intermediate', 'advanced', 'expert']).optional(),
    importance: z.number().min(1).max(10),
    evidence: z.string().optional(),
  })),

  missing_skills: z.array(z.object({
    name: z.string(),
    category: z.enum(['technical', 'soft', 'industry', 'language', 'certification']).catch('technical'),
    importance: z.number().min(1).max(10),
    priority: z.enum(['high', 'medium', 'low']).catch('medium'),
    learning_resources: z.string().optional(),
  })),

  // Experience analysis
  experience_analysis: z.object({
    total_years: z.number().optional(),
    relevant_years: z.number().optional(),
    career_progression: z.enum(['excellent', 'good', 'average', 'needs_improvement']).catch('average'),
    role_alignment: z.number().min(0).max(100),
    achievements: z.array(z.string()),
    gaps: z.array(z.string()),
  }),

  // Detailed feedback
  strengths: z.array(z.object({
    category: z.enum(['skills', 'experience', 'education', 'achievements', 'format']).catch('skills'),
    title: z.string(),
    description: z.string(),
    impact: z.enum(['high', 'medium', 'low']).catch('medium'),
    examples: z.array(z.string()).optional(),
  })),

  improvements: z.array(z.object({
    category: z.enum(['skills', 'experience', 'education', 'achievements', 'format']).catch('skills'),
    title: z.string(),
    description: z.string(),
    priority: z.number().min(1).max(10),
    impact: z.enum(['high', 'medium', 'low']).catch('medium'),
    difficulty: z.enum(['easy', 'medium', 'hard']).catch('medium'),
    specific_actions: z.array(z.string()),
  })),

  // Industry insights
  industry_insights: z.object({
    market_trends: z.array(z.string()),
    salary_expectations: z.string().optional(),
    growth_opportunities: z.array(z.string()),
    competitive_analysis: z.string(),
  }),

  // Actionable recommendations
  priority_actions: z.array(z.object({
    title: z.string(),
    description: z.string(),
    priority: z.number().min(1).max(10),
    estimated_impact: z.number().min(1).max(10),
    time_investment: z.enum(['low', 'medium', 'high']).catch('medium'),
    category: z.enum(['immediate', 'short_term', 'long_term']).catch('short_term'),
  })),

  // Metadata
  analysis_metadata: z.object({
    confidence_score: z.number().min(0).max(100),
    processing_notes: z.array(z.string()).optional(),
    industry_detected: z.string().optional(),
    job_level_detected: z.enum(['entry', 'mid', 'senior', 'executive']).catch('mid').optional(),
  }),
});

export type EnhancedAnalysisResult = z.infer<typeof EnhancedAnalysisSchema>;

const CoachProfileSchema = z.object({
  targetRole: z.string().trim().max(160).optional(),
  targetSeniority: z.string().trim().max(120).optional(),
  tone: z.string().trim().max(120).optional(),
  focusArea: z.string().trim().max(180).optional(),
  targetCompanies: z.array(z.string().trim().min(1).max(120)).max(10).optional(),
  mustKeep: z.array(z.string().trim().min(1).max(180)).max(10).optional(),
  topAchievements: z.array(z.string().trim().min(1).max(240)).max(12).optional(),
  careerStory: z.string().trim().max(3000).optional(),
  constraints: z.string().trim().max(3000).optional(),
  jobSearchPriorities: z.array(z.string().trim().min(1).max(180)).max(10).optional(),
  missingDetails: z.array(z.string().trim().min(1).max(180)).max(12).optional(),
  intakeStatus: z.enum(['draft', 'ready']).optional(),
});

export const ChatSchema = z.object({
  analysisId: z.string().uuid('A valid analysisId is required.'),
  message: z.string().trim().min(1, 'Message is required.').max(5000).optional(),
  action: z.enum(['chat', 'regenerate', 'save_profile', 'generate_package']).default('chat'),
  preferences: z.object({
    tone: z.string().trim().min(1).max(120).optional(),
    focusArea: z.string().trim().min(1).max(180).optional(),
    seniority: z.string().trim().min(1).max(120).optional(),
  }).optional(),
  profile: CoachProfileSchema.optional(),
});

export const RewriteSectionSchema = z.object({
  sections: z.array(z.object({
    title: z.string(),
    original: z.string(),
    improved: z.string(),
  })).min(1),
});

export const ApplicationPackageSchema = z.object({
  package_name: z.string(),
  positioning_summary: z.string(),
  recruiter_pitch: z.string(),
  cover_letter: z.string(),
  linkedin_headline: z.string(),
  linkedin_about: z.string(),
  interview_story: z.string(),
  ats_keywords: z.array(z.string()),
  truth_guardrails: z.array(z.string()),
  follow_up_questions: z.array(z.string()),
  evidence_map: z.array(z.object({
    claim: z.string(),
    source: z.enum(['resume', 'analysis', 'chat', 'intake']),
  })),
});
