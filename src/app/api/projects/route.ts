import { NextRequest, NextResponse } from "next/server";
import { createProject, listProjects } from "@/lib/projects";
import { adminGuard, userGuard } from "@/lib/currentUser";

export async function GET() {
  const denied = await userGuard();
  if (denied) return denied;
  const projects = await listProjects();
  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const denied = await adminGuard();
  if (denied) return denied;
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name : "";
  const project = await createProject(name);
  return NextResponse.json({ project });
}
