import { NextResponse } from "next/server";
import { composeCover } from "@/lib/cover/compose";
import { loadImageBuffer } from "@/lib/cover/image";
import { CoverComposeError } from "@/lib/cover/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function parseBody(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const imageEntry = form.get("image");
    const imageFile = imageEntry instanceof File ? imageEntry : null;
    const imageUrl =
      typeof form.get("imageUrl") === "string" ? String(form.get("imageUrl")) : null;

    const extraFiles = form
      .getAll("images")
      .filter((item): item is File => item instanceof File);
    const extraUrls = form
      .getAll("imageUrls")
      .filter((item): item is string => typeof item === "string");

    return {
      title: String(form.get("title") ?? ""),
      subtitle: String(form.get("subtitle") ?? ""),
      points: form.getAll("points").filter((item): item is string => typeof item === "string"),
      foodCentred: form.get("foodCentred") === "1",
      noPraise: form.get("noPraise") === "1",
      templateId: String(form.get("templateId") ?? ""),
      format: String(form.get("format") ?? "png"),
      imageFile,
      imageUrl,
      extraFiles,
      extraUrls,
    };
  }

  const json = (await request.json()) as Record<string, unknown>;
  const extraUrls = Array.isArray(json.images)
    ? json.images.filter((item): item is string => typeof item === "string")
    : [];
  return {
    title: String(json.title ?? ""),
    subtitle: String(json.subtitle ?? ""),
    points: Array.isArray(json.points) ? json.points.map(String) : [],
    foodCentred: json.foodCentred === true,
    noPraise: json.noPraise === true,
    templateId: String(json.templateId ?? ""),
    format: String(json.format ?? "png"),
    imageFile: null as File | null,
    imageUrl: typeof json.image === "string" ? json.image : null,
    extraFiles: [] as File[],
    extraUrls,
  };
}

export async function POST(request: Request) {
  try {
    const body = await parseBody(request);
    const format = body.format === "jpeg" || body.format === "jpg" ? "jpeg" : "png";

    if (!body.templateId) {
      return NextResponse.json({ error: "templateId is required" }, { status: 400 });
    }
    if (!body.title.trim()) {
      return NextResponse.json({ error: "title is required" }, { status: 400 });
    }

    const extraUrls = body.extraUrls.filter((url) => url.trim()).slice(0, 4);
    const [image, extraLoaded] = await Promise.all([
      loadImageBuffer({
        file: body.imageFile,
        url: body.imageUrl,
      }),
      Promise.all(
        [
          ...body.extraFiles.slice(0, 4).map((file) => loadImageBuffer({ file })),
          ...extraUrls.map((url) => loadImageBuffer({ url })),
        ].map((task) =>
          task.catch((error) => {
            console.warn("Skipping extra cover image", error);
            return null;
          }),
        ),
      ),
    ]);
    const extraImages = extraLoaded
      .filter((item): item is Buffer => Boolean(item))
      .slice(0, 4);

    const result = await composeCover({
      image,
      images: extraImages,
      templateId: body.templateId,
      title: body.title,
      subtitle: body.subtitle.trim() || undefined,
      points: body.points.slice(0, 2),
      foodCentred: body.foodCentred,
      noPraise: body.noPraise,
      format,
    });

    const raw = new URL(request.url).searchParams.get("raw");
    if (raw === "1" || raw === "true") {
      return new NextResponse(new Uint8Array(result.buffer), {
        status: 200,
        headers: {
          "Content-Type": result.contentType,
          "X-Template-Id": result.templateId,
          "X-Used-Font": result.usedFont.id,
          "Cache-Control": "no-store",
        },
      });
    }

    const imageUrl = `data:${result.contentType};base64,${result.buffer.toString("base64")}`;
    return NextResponse.json({
      imageUrl,
      templateId: result.templateId,
      usedFont: result.usedFont,
      width: result.width,
      height: result.height,
    });
  } catch (error) {
    if (error instanceof CoverComposeError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return NextResponse.json({ error: "failed to compose cover" }, { status: 500 });
  }
}
