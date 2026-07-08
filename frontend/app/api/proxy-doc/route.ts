import { NextRequest, NextResponse } from "next/server";

const ALLOWED_HOSTS = ["supabase.co"];

function isAllowedUrl(raw: string) {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" && ALLOWED_HOSTS.some((host) => parsed.hostname.endsWith(host));
  } catch {
    return false;
  }
}

function pdfContentType(fileName: string, upstreamType: string | null) {
  if (fileName.toLowerCase().endsWith(".pdf")) return "application/pdf";
  if (upstreamType?.includes("pdf")) return "application/pdf";
  return upstreamType ?? "application/octet-stream";
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url");

  if (!url || !isAllowedUrl(url)) {
    return NextResponse.json({ error: "Invalid or missing document URL." }, { status: 400 });
  }

  try {
    const upstream = await fetch(url);

    if (!upstream.ok) {
      return NextResponse.json({ error: "Failed to fetch document." }, { status: upstream.status });
    }

    const buffer = await upstream.arrayBuffer();
    const fileName = decodeURIComponent(url.split("/").pop()?.split("?")[0] ?? "document.pdf");
    const contentType = pdfContentType(fileName, upstream.headers.get("content-type"));

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${fileName.replace(/"/g, "")}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=3600"
      }
    });
  } catch {
    return NextResponse.json({ error: "Document proxy failed." }, { status: 500 });
  }
}
