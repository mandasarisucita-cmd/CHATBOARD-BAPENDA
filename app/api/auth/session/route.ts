import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/access-control/auth';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({
      authenticated: false,
      user: null,
    });
  }

  return NextResponse.json({
    authenticated: true,
    user: {
      userId: session.userId,
      username: session.username,
      displayName: session.displayName,
      role: session.role,
      unitKerja: session.unitKerja,
    },
  });
}
