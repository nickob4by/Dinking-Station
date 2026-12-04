import { NextResponse } from 'next/server';

export function isAdminRequest(request: Request): boolean {
  const cookieHeader = request.headers.get('cookie') || '';
  return cookieHeader
    .split(';')
    .some((part) => part.trim() === 'ds_admin_auth=authenticated');
}

export function requireAdminAuth(request: Request): NextResponse | null {
  if (!isAdminRequest(request)) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: admin login required.' },
      { status: 401 }
    );
  }
  return null;
}
