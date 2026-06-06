import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase-server';

export async function POST(req: NextRequest) {
  const { playerId, subscription } = await req.json();
  if (!playerId || !subscription) {
    return NextResponse.json({ error: 'playerId and subscription required' }, { status: 400 });
  }
  const db = createServerClient();
  await db.from('players').update({ push_subscription: subscription }).eq('id', playerId);
  return NextResponse.json({ ok: true });
}

export async function GET() {
  return NextResponse.json({ publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY });
}
