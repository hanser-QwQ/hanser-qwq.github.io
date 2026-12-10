import path from "node:path";
import type { ImageMetadata } from "astro";
import { url } from "./url-utils";

const images = import.meta.glob<ImageMetadata>("../**", { import: "default" });

export async function resolveImageSource(
	src: string,
	basePath = "/",
): Promise<ImageMetadata | string> {
	if (/^(?:https?:|data:|\/\/)/i.test(src)) return src;
	if (src.startsWith("/")) return url(src);

	const imagePath = path.posix.join("..", basePath.replaceAll("\\", "/"), src);
	const loadImage = images[imagePath];
	if (!loadImage) throw new Error(`Image file not found: ${imagePath}`);
	return loadImage();
}
