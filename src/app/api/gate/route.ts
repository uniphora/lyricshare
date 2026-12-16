import { NextResponse } from "next/server";
import {
  createSiteAccessCookie,
  verifySitePassword,
} from "@/lib/admin/auth";

export async function POST(request: Request) {
  const body = (await request.json()) as { password?: string };
  const password = body.password?.trim() ?? "";

  if (!verifySitePassword(password)) {
    return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  }

  const session = createSiteAccessCookie();
  const response = NextResponse.json({ ok: true });
  response.cookies.set(session.name, session.value, session.options);
  return response;
}
