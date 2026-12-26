import { respond } from '@/lib/backend';

export function GET(request: Request) {
  return respond('health', {}, request);
}
