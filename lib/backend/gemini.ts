import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { generateObject, generateText, streamObject } from 'ai';
import { ApplicationPackageSchema, EnhancedAnalysisSchema, RewriteSectionSchema } from './schemas';
import { BackendError } from '../../backend/execute.mjs';

export type Publish = (event: Record<string, unknown>) => void;

export async function generate(kind: string, prompt: string, abortSignal: AbortSignal, publish: Publish) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey) throw new BackendError(503, 'The AI service is not configured.');
  const model = createGoogleGenerativeAI({ apiKey })('gemini-2.5-flash');
  const options = { model, prompt, abortSignal, maxRetries: 1 };
  switch (kind) {
    case 'chat':
      return (await generateText({ ...options, temperature: 0.45 })).text;
    case 'package':
      return (await generateObject({ ...options, schema: ApplicationPackageSchema, temperature: 0.35 })).object;
    case 'rewrite':
      return (await generateObject({ ...options, schema: RewriteSectionSchema, temperature: 0.25 })).object;
    case 'analyze': {
      publish({ type: 'stage', stage: 'analyzing' });
      const stream = streamObject({ ...options, schema: EnhancedAnalysisSchema, temperature: 0.1 });
      for await (const data of stream.partialObjectStream) {
        publish({ type: 'partial', data });
      }
      return await stream.object;
    }
    default:
      throw new Error('Unknown model command');
  }
}
