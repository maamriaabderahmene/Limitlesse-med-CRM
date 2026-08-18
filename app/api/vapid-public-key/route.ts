import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  if (!publicKey) {
    return NextResponse.json({ publicKey: null }, { status: 200 });
  }
  return NextResponse.json({ publicKey }, { status: 200 });
}
