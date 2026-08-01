import { getHttpFetcher } from "./http";

const MAX_ICON_BYTES = 2 * 1024 * 1024;
const MAX_ICON_SIZE = 128;

export async function readCollectionIcon(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Selecione um arquivo de imagem.");
  }
  if (file.size > MAX_ICON_BYTES) {
    throw new Error("A imagem deve ter no máximo 2 MB.");
  }

  try {
    const source = await createImageBitmap(file);
    const scale = Math.min(1, MAX_ICON_SIZE / Math.max(source.width, source.height));
    const width = Math.max(1, Math.round(source.width * scale));
    const height = Math.max(1, Math.round(source.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      source.close();
      throw new Error("Não foi possível processar a imagem.");
    }
    context.clearRect(0, 0, width, height);
    context.drawImage(source, 0, 0, width, height);
    source.close();
    return canvas.toDataURL("image/png");
  } catch {
    return loadViaImageElement(file, MAX_ICON_SIZE);
  }
}

export async function readCollectionIconFromDrop(dataTransfer: DataTransfer): Promise<string> {
  const file = pickImageFile(dataTransfer.files);
  if (file) return readCollectionIcon(file);

  const url = extractImageUrlFromDataTransfer(dataTransfer);
  if (!url) {
    throw new Error("Nenhuma imagem encontrada no arraste. Arraste um arquivo ou uma imagem da web.");
  }

  return readCollectionIconFromUrl(url);
}

export async function readCollectionIconFromUrl(url: string): Promise<string> {
  if (url.startsWith("data:image/")) {
    const file = await dataUrlToFile(url);
    return readCollectionIcon(file);
  }

  if (!/^https?:\/\//i.test(url)) {
    throw new Error("URL de imagem inválida.");
  }

  let response: Response;
  try {
    const fetcher = await getHttpFetcher();
    response = await fetcher(url, { method: "GET", redirect: "follow" });
  } catch {
    throw new Error("Não foi possível baixar a imagem remota. O servidor pode bloquear o acesso (CORS) ou a URL é inválida.");
  }

  if (!response.ok) {
    throw new Error(`Não foi possível baixar a imagem remota (HTTP ${response.status}).`);
  }

  const blob = await response.blob();
  const contentType = (blob.type || response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (contentType && !contentType.startsWith("image/")) {
    throw new Error("O endereço arrastado não aponta para uma imagem.");
  }
  if (blob.size > MAX_ICON_BYTES) {
    throw new Error("A imagem deve ter no máximo 2 MB.");
  }

  const extension = extensionFromMime(contentType || "image/png");
  const file = new File([blob], `collection-icon.${extension}`, {
    type: contentType || "image/png",
  });
  return readCollectionIcon(file);
}

function pickImageFile(files: FileList | null | undefined): File | null {
  if (!files?.length) return null;
  for (const file of Array.from(files)) {
    if (file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|svg|bmp|ico)$/i.test(file.name)) {
      return file;
    }
  }
  return null;
}

function extractImageUrlFromDataTransfer(dataTransfer: DataTransfer): string | null {
  const downloadUrl = readDownloadUrl(dataTransfer);
  if (downloadUrl) return downloadUrl;

  const uriList = dataTransfer.getData("text/uri-list");
  const fromUriList = firstHttpUrl(uriList);
  if (fromUriList) return fromUriList;

  const html = dataTransfer.getData("text/html");
  const fromHtml = extractUrlFromHtml(html);
  if (fromHtml) return fromHtml;

  const plain = dataTransfer.getData("text/plain");
  const fromPlain = firstHttpUrl(plain) ?? (plain.startsWith("data:image/") ? plain.trim() : null);
  if (fromPlain) return fromPlain;

  return null;
}

function readDownloadUrl(dataTransfer: DataTransfer): string | null {
  const raw = dataTransfer.getData("DownloadURL") || dataTransfer.getData("downloadurl");
  if (!raw) return null;
  // Chrome: "mime:filename:https://..."
  const parts = raw.split(":");
  if (parts.length < 3) return firstHttpUrl(raw);
  const url = parts.slice(2).join(":");
  return firstHttpUrl(url) ?? (/^https?:\/\//i.test(url) ? url.trim() : null);
}

function extractUrlFromHtml(html: string): string | null {
  if (!html) return null;

  const imgSrc = html.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];
  if (imgSrc) {
    const decoded = decodeHtmlEntities(imgSrc);
    if (decoded.startsWith("data:image/") || /^https?:\/\//i.test(decoded)) return decoded;
  }

  const metaContent = html.match(/content=["'](https?:\/\/[^"']+\.(?:png|jpe?g|gif|webp|svg)[^"']*)["']/i)?.[1];
  if (metaContent) return decodeHtmlEntities(metaContent);

  const anyHttp = html.match(/https?:\/\/[^\s"'<>]+/i)?.[0];
  return anyHttp ? decodeHtmlEntities(anyHttp) : null;
}

function firstHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  for (const line of value.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("data:image/")) return trimmed;
  }
  return null;
}

function decodeHtmlEntities(value: string): string {
  const textarea = document.createElement("textarea");
  textarea.innerHTML = value;
  return textarea.value;
}

function extensionFromMime(mime: string): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/gif":
      return "gif";
    case "image/webp":
      return "webp";
    case "image/svg+xml":
      return "svg";
    case "image/bmp":
      return "bmp";
    case "image/x-icon":
    case "image/vnd.microsoft.icon":
      return "ico";
    default:
      return "png";
  }
}

async function dataUrlToFile(dataUrl: string): Promise<File> {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  const mime = blob.type || "image/png";
  return new File([blob], `collection-icon.${extensionFromMime(mime)}`, { type: mime });
}

function loadViaImageElement(file: File, maxSize: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      URL.revokeObjectURL(objectUrl);
      if (!context) {
        reject(new Error("Não foi possível processar a imagem."));
        return;
      }
      context.drawImage(image, 0, 0, width, height);
      resolve(canvas.toDataURL("image/png"));
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Não foi possível ler a imagem."));
    };
    image.src = objectUrl;
  });
}
