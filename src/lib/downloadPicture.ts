import { loadHtmlToImage } from "@/lib/laterParts";

/**
 * Downloads an element as a PNG at twice its size: the build card and the year in review.
 * The element is a hidden copy at the picture's real size, rendered just before.
 */
export async function downloadPicture(node: HTMLElement | null, fileName: string): Promise<void> {
  if (!node) throw new Error("The card copy didn't render.");
  // It's off-screen, so lazy images wouldn't load on their own.
  await Promise.all(
    Array.from(node.querySelectorAll("img")).map((img) => {
      img.loading = "eager";
      return img.decode().catch(() => undefined);
    })
  );
  const { toPng } = await loadHtmlToImage();
  const url = await toPng(node, {
    pixelRatio: 2,
    // html-to-image paints this on the card itself, so it's the card's own fill.
    backgroundColor: getComputedStyle(node).backgroundColor,
    // Every resized picture is /_next/image?url=…, so without the query they'd all share one cached picture.
    includeQueryParams: true,
    // Without the browser's usual Accept header, Next.js sends the see-through portraits as JPEGs on black.
    fetchRequestInit: { headers: { Accept: "image/avif,image/webp,image/png,image/*,*/*;q=0.8" } },
  });
  const link = document.createElement("a");
  link.download = fileName;
  link.href = url;
  link.click();
}
