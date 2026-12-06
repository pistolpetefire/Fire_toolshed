/**
 * Class app metadata — imported by the Study Buddy hub catalog.
 */
export const classAppMeta = {
  id: 'osu-fpst-1213',
  slug: 'osu-fpst-1213',
  title: 'FPST 1213 Fire Protection Hub',
  shortTitle: 'FPST 1213',
  courseCodes: ['FPST 1213'],
  school: 'Oklahoma State University',
  subject: 'Fundamentals of Fire Protection and Safety (Fall 2026)',
  description:
    'Final exam (Mon Dec 7): new questions by reading assignment, 66-question practice final, Top 50 essay prep.',
  status: 'live' as const,
  path: '/classes/osu-fpst-1213',
  color: 'red',
  version: '0.4.0',
  tags: ['fire protection', 'FPST', 'OSU', 'FPHB', 'codes', 'WUI', 'NFPA', 'Final Exam'],
};

export type ClassAppMeta = typeof classAppMeta;
