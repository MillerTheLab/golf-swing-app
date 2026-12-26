/**
 * The only file that knows where the app is running. Published on claude.ai it offers Claude (text + images)
 * and private storage. Anywhere else these resolve to null and the app uses its built-in coach and localStorage.
 * To self-host with your own backend, return an equivalent `sample` from here.
 */
export interface SampleOpts { onText?: (u: { text: string }) => void; signal?: AbortSignal; images?: Blob[]; cache?: boolean }
export interface Sample {
  (input: string | { role: 'user' | 'assistant'; content: string }[], o?: SampleOpts): Promise<{ text: string; truncated: boolean }>;
  json<T>(input: string, o?: SampleOpts): Promise<T>;
  limits(): Promise<{ images?: { maxCount: number } }>;
}
const use = async (n: string): Promise<any> => { try { return (await (window as any).claude?.use?.(n)) ?? null; } catch { return null; } };
let s: Promise<Sample | null> | undefined;
export const getSample = (): Promise<Sample | null> => (s ??= use('sample'));
export interface Doc { get(): Promise<any>; set(v: unknown): Promise<void> }
export async function getPrivateDoc(): Promise<Doc | null> {
  const [db, user] = await Promise.all([use('db'), use('user')]);
  try { const id = db && user ? await user.id() : null; return id ? db.doc(`data/users/${id}/memory`) : null; } catch { return null; }
}
export function errorCopy(code?: string) {
  switch (code) {
    case 'not_granted': case 'sampling_disabled': case 'not_declared': case 'capability_disabled': return 'Claude isn’t allowed for this page, so the built-in coach is answering.';
    case 'rate_limited': return 'Claude is at its usage limit right now. The built-in coach is answering; try again later.';
    case 'session_expired': return 'Your Claude session expired. Sign in again to use the full instructor.';
    case 'refused': return 'Claude declined that one. Try asking it another way.';
    default: return 'Claude couldn’t be reached. The built-in coach is answering.';
  }
}
