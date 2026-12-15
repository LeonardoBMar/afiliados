import { readFile } from "node:fs/promises";

export async function GET() {
  const image = await readFile(
    "src/features/guided-setup/compartilhamento.jpg",
  );
  return new Response(new Uint8Array(image), {
    headers: {
      "Content-Type": "image/jpeg",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
