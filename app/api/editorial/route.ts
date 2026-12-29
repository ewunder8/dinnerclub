import { getEditorialArticles } from "@/lib/editorial";
import { newsCity } from "@/lib/news";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const city = newsCity(req.nextUrl.searchParams.get("city"));

  if (!city) {
    return NextResponse.json({ articles: [] });
  }

  try {
    const articles = await getEditorialArticles(city);
    return NextResponse.json(
      { articles },
      { headers: { "Cache-Control": "s-maxage=3600, stale-while-revalidate=600" } }
    );
  } catch {
    return NextResponse.json(
      { articles: [], error: "Failed to fetch editorial" },
      { status: 500 }
    );
  }
}
